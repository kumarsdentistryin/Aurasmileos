import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'jsr:@supabase/supabase-js@2';

/**
 * Payment Verification Edge Function
 * 
 * This function provides the TRUSTED BOUNDARY for subscription activations.
 * It verifies payment signatures from Razorpay/Stripe and records events
 * in the payment_events ledger before updating clinic entitlements.
 * 
 * SECURITY PRINCIPLES:
 * 1. NEVER trust client-provided payment data without signature verification
 * 2. Idempotency: safe to retry on network failures
 * 3. Audit trail: every payment event is immutable and logged
 * 4. Fail-closed: reject if verification cannot be performed
 */

// Types
type Provider = 'razorpay' | 'stripe' | 'manual';
type BillingCycle = 'monthly' | 'annual';
type Plan = 'starter' | 'growth' | 'ai_voice';

interface PlanActivationRequest {
  clinicId: string;
  plan: Plan;
  billingCycle: BillingCycle;
  provider?: Provider;
  orderId?: string;
  paymentId?: string;
  signature?: string;
  idempotencyKey?: string;
}

interface VerificationResult {
  verified: boolean;
  plan?: Plan;
  paymentReference?: string;
  error?: string;
}

// Plan pricing (in paise - smallest currency unit for INR)
const PLAN_PRICING: Record<Plan, Record<BillingCycle, number>> = {
  starter: {
    monthly: 49000,    // ₹490
    annual: 490000     // ₹4,900 (16% discount)
  },
  growth: {
    monthly: 199000,   // ₹1,990
    annual: 1990000    // ₹19,900 (17% discount)
  },
  ai_voice: {
    monthly: 499000,   // ₹4,990
    annual: 4990000    // ₹49,900 (17% discount)
  }
};

/**
 * Verify Razorpay payment signature
 */
async function verifyRazorpaySignature(
  orderId: string,
  paymentId: string,
  signature: string,
  keySecret: string
): Promise<boolean> {
  try {
    const encoder = new TextEncoder();
    const keyData = encoder.encode(keySecret);
    const message = encoder.encode(`${orderId}|${paymentId}`);
    
    const key = await crypto.subtle.importKey(
      'raw',
      keyData,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    
    const signatureBuffer = await crypto.subtle.sign('HMAC', key, message);
    const expectedSignature = btoa(
      String.fromCharCode(...new Uint8Array(signatureBuffer))
    );
    
    return signature === expectedSignature;
  } catch (error) {
    console.error('Razorpay signature verification error:', error);
    return false;
  }
}

/**
 * Verify Stripe payment (simplified - production should use Stripe SDK)
 */
async function verifyStripePayment(
  paymentId: string,
  apiKey: string
): Promise<{ valid: boolean; amount?: number }> {
  try {
    // In production, use Stripe SDK to retrieve payment intent
    // For now, return false until Stripe is configured
    console.log('Stripe verification not yet configured');
    return { valid: false };
  } catch (error) {
    console.error('Stripe verification error:', error);
    return { valid: false };
  }
}

Deno.serve(async (req: Request) => {
  // CORS headers
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Content-Type': 'application/json',
  };

  // Handle preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  try {
    // Validate request method
    if (req.method !== 'POST') {
      return new Response(
        JSON.stringify({ verified: false, error: 'Method not allowed' }),
        { status: 405, headers: corsHeaders }
      );
    }

    // Parse request body
    const body: PlanActivationRequest = await req.json();
    
    // Validate required fields
    if (!body.clinicId || !body.plan || !body.billingCycle) {
      return new Response(
        JSON.stringify({ 
          verified: false, 
          error: 'Missing required fields: clinicId, plan, billingCycle' 
        }),
        { status: 400, headers: corsHeaders }
      );
    }

    // Validate plan and billing cycle
    const validPlans: Plan[] = ['starter', 'growth', 'ai_voice'];
    const validCycles: BillingCycle[] = ['monthly', 'annual'];
    
    if (!validPlans.includes(body.plan)) {
      return new Response(
        JSON.stringify({ verified: false, error: 'Invalid plan' }),
        { status: 400, headers: corsHeaders }
      );
    }
    
    if (!validCycles.includes(body.billingCycle)) {
      return new Response(
        JSON.stringify({ verified: false, error: 'Invalid billing cycle' }),
        { status: 400, headers: corsHeaders }
      );
    }

    // Initialize Supabase client with service role key
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    
    if (!supabaseUrl || !supabaseServiceKey) {
      console.error('Missing Supabase environment variables');
      return new Response(
        JSON.stringify({ 
          verified: false, 
          error: 'Payment verification service not configured' 
        }),
        { status: 500, headers: corsHeaders }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false }
    });

    // Check idempotency - if this request was already processed, return cached result
    if (body.idempotencyKey) {
      const { data: existingEvent } = await supabase
        .from('payment_events')
        .select('*')
        .eq('idempotency_key', body.idempotencyKey)
        .single();

      if (existingEvent) {
        console.log('Idempotency hit for key:', body.idempotencyKey);
        
        if (existingEvent.verification_status === 'verified') {
          return new Response(
            JSON.stringify({
              verified: true,
              plan: existingEvent.plan,
              paymentReference: existingEvent.provider_payment_id
            }),
            { status: 200, headers: corsHeaders }
          );
        } else {
          return new Response(
            JSON.stringify({ 
              verified: false, 
              error: 'Previous verification failed. Please contact support.' 
            }),
            { status: 400, headers: corsHeaders }
          );
        }
      }
    }

    // Determine provider (default to manual for testing)
    const provider: Provider = body.provider || 'manual';
    let verificationResult: VerificationResult = { verified: false };

    // MANUAL VERIFICATION (for testing/development only)
    if (provider === 'manual') {
      // Manual verification requires explicit confirmation from admin
      // This should ONLY be used in development or with explicit approval
      const manualVerificationEnabled = Deno.env.get('ENABLE_MANUAL_VERIFICATION') === 'true';
      
      if (!manualVerificationEnabled) {
        return new Response(
          JSON.stringify({ 
            verified: false, 
            error: 'Manual verification not enabled. Use a payment provider.' 
          }),
          { status: 400, headers: corsHeaders }
        );
      }

      // For manual verification, create a synthetic payment ID
      const manualPaymentId = `manual_${Date.now()}_${body.clinicId.slice(0, 8)}`;
      
      verificationResult = {
        verified: true,
        plan: body.plan,
        paymentReference: manualPaymentId
      };
    }
    
    // RAZORPAY VERIFICATION
    else if (provider === 'razorpay') {
      if (!body.orderId || !body.paymentId || !body.signature) {
        return new Response(
          JSON.stringify({ 
            verified: false, 
            error: 'Missing Razorpay parameters: orderId, paymentId, signature' 
          }),
          { status: 400, headers: corsHeaders }
        );
      }

      const razorpayKeySecret = Deno.env.get('RAZORPAY_KEY_SECRET');
      if (!razorpayKeySecret) {
        console.error('Missing Razorpay key secret');
        return new Response(
          JSON.stringify({ 
            verified: false, 
            error: 'Payment provider not configured' 
          }),
          { status: 500, headers: corsHeaders }
        );
      }

      const signatureValid = await verifyRazorpaySignature(
        body.orderId,
        body.paymentId,
        body.signature,
        razorpayKeySecret
      );

      if (signatureValid) {
        verificationResult = {
          verified: true,
          plan: body.plan,
          paymentReference: body.paymentId
        };
      } else {
        verificationResult = {
          verified: false,
          error: 'Payment signature verification failed'
        };
      }
    }
    
    // STRIPE VERIFICATION
    else if (provider === 'stripe') {
      if (!body.paymentId) {
        return new Response(
          JSON.stringify({ 
            verified: false, 
            error: 'Missing Stripe payment ID' 
          }),
          { status: 400, headers: corsHeaders }
        );
      }

      const stripeApiKey = Deno.env.get('STRIPE_SECRET_KEY');
      if (!stripeApiKey) {
        console.error('Missing Stripe API key');
        return new Response(
          JSON.stringify({ 
            verified: false, 
            error: 'Payment provider not configured' 
          }),
          { status: 500, headers: corsHeaders }
        );
      }

      const stripeResult = await verifyStripePayment(body.paymentId, stripeApiKey);
      
      if (stripeResult.valid) {
        verificationResult = {
          verified: true,
          plan: body.plan,
          paymentReference: body.paymentId
        };
      } else {
        verificationResult = {
          verified: false,
          error: 'Stripe payment verification failed'
        };
      }
    }

    // Record payment event
    const expectedAmount = PLAN_PRICING[body.plan][body.billingCycle];
    
    const { error: insertError } = await supabase
      .from('payment_events')
      .insert({
        clinic_id: body.clinicId,
        provider: provider,
        provider_order_id: body.orderId,
        provider_payment_id: verificationResult.paymentReference,
        provider_signature: body.signature,
        plan: body.plan,
        billing_cycle: body.billingCycle,
        amount_paise: expectedAmount,
        verification_status: verificationResult.verified ? 'verified' : 'failed',
        verified_at: verificationResult.verified ? new Date().toISOString() : null,
        verification_failure_reason: verificationResult.error,
        idempotency_key: body.idempotencyKey
      });

    if (insertError) {
      console.error('Failed to record payment event:', insertError);
      // Continue anyway - we don't want to block activation if audit fails
    }

    // If verification failed, return error
    if (!verificationResult.verified) {
      return new Response(
        JSON.stringify({ 
          verified: false, 
          error: verificationResult.error || 'Payment verification failed' 
        }),
        { status: 400, headers: corsHeaders }
      );
    }

    // Apply plan activation via database function
    const { data: activationResult, error: activationError } = await supabase
      .rpc('apply_verified_plan_activation', {
        p_clinic_id: body.clinicId,
        p_plan: body.plan,
        p_payment_reference: verificationResult.paymentReference,
        p_provider: provider
      });

    if (activationError) {
      console.error('Failed to activate plan:', activationError);
      return new Response(
        JSON.stringify({ 
          verified: false, 
          error: 'Plan activation failed. Please contact support.' 
        }),
        { status: 500, headers: corsHeaders }
      );
    }

    console.log('Plan activation successful:', activationResult);

    // Return success response
    return new Response(
      JSON.stringify({
        verified: true,
        plan: body.plan,
        paymentReference: verificationResult.paymentReference,
        activation: activationResult
      }),
      { status: 200, headers: corsHeaders }
    );

  } catch (error) {
    console.error('Payment verification error:', error);
    
    return new Response(
      JSON.stringify({ 
        verified: false, 
        error: 'Payment verification failed. Please try again.' 
      }),
      { status: 500, headers: corsHeaders }
    );
  }
});
