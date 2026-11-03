import React, { Suspense, lazy, useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import './index.css';

/**
 * Route-level code splitting: the heavy clinical workstation (/app) and each
 * public page load as separate chunks, so first paint of the marketing site
 * does not ship the entire operatory bundle. Lazy boundaries are per route.
 */
const SellHomePage = lazy(() =>
  import('./pages/SellHomePage').then((m) => ({ default: m.SellHomePage }))
);
const FeaturesPage = lazy(() =>
  import('./pages/FeaturesPage').then((m) => ({ default: m.FeaturesPage }))
);
const PricingPage = lazy(() =>
  import('./pages/PricingPage').then((m) => ({ default: m.PricingPage }))
);
const FaqPage = lazy(() => import('./pages/FaqPage').then((m) => ({ default: m.FaqPage })));
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const SignupPage = lazy(() =>
  import('./pages/SignupPage').then((m) => ({ default: m.SignupPage }))
);
const OnboardingPage = lazy(() =>
  import('./pages/OnboardingPage').then((m) => ({ default: m.OnboardingPage }))
);
const FunnelAdminPage = lazy(() =>
  import('./pages/FunnelAdminPage').then((m) => ({ default: m.FunnelAdminPage }))
);
const WorkstationApp = lazy(() =>
  import('./App').then((m) => ({ default: m.WorkstationApp }))
);

/** A recoverable route fallback for slow or failed chunk loading. */
const RouteFallback: React.FC = () => {
  const [takingLonger, setTakingLonger] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setTakingLonger(true), 8000);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-screen flex items-center justify-center bg-[var(--color-canvas)] p-6"
    >
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <span className="sr-only">Loading the workspace</span>
        <div
          className="mx-auto h-8 w-8 rounded-full border-2 border-slate-200 border-t-[var(--color-brand)] animate-spin motion-reduce:animate-none"
          aria-hidden="true"
        />
        <p className="mt-4 text-sm font-semibold text-slate-900">
          {takingLonger ? 'The workspace is taking longer than expected' : 'Loading workspace'}
        </p>
        {takingLonger && (
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Check the connection, then refresh this page if it does not open shortly.
          </p>
        )}
      </div>
    </div>
  );
};

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <BrowserRouter>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<SellHomePage />} />
          <Route path="/features" element={<FeaturesPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/faq" element={<FaqPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/onboarding" element={<OnboardingPage />} />
          <Route path="/admin/funnel" element={<FunnelAdminPage />} />
          <Route path="/app/*" element={<WorkstationApp />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  </React.StrictMode>
);
