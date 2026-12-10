/**
 * Strips common patient PII (emails, phone numbers, Aadhaar numbers) from
 * free-text prompts before sending context to external LLM providers.
 */
export function stripPatientPII(text: string): string {
  if (!text) return text
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED_EMAIL]')
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED_AADHAAR]')
    .replace(/(?:\+91[\s-]?)?[6-9]\d{9}\b/g, '[REDACTED_PHONE]')
}
