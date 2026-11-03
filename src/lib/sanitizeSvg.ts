/**
 * Minimal, dependency-free SVG sanitizer for clinical imaging.
 *
 * AuraSmile renders some radiographs as inline SVG data-URIs via
 * dangerouslySetInnerHTML (ImagingStudio). App-generated SVGs are safe, but any
 * SVG that originates from an upload, a persisted record (clinical_patient_images),
 * or an external/AI source is UNTRUSTED and could carry <script>, inline event
 * handlers, or javascript:/data: URIs — a stored-XSS vector inside a PHI session.
 *
 * This strips the dangerous constructs while preserving the drawing markup so
 * app-generated SVGs still render. It is intentionally conservative: when in
 * doubt it removes. For richer needs, swap in DOMPurify with the SVG profile.
 */

/** Strip the `data:image/svg+xml[;utf8|;base64],` prefix if present and decode. */
function decodeSvgDataUri(input: string): string {
  const trimmed = input.trim();
  const base64Match = trimmed.match(/^data:image\/svg\+xml;base64,(.*)$/i);
  if (base64Match) {
    try {
      return typeof atob === 'function' ? atob(base64Match[1]) : '';
    } catch {
      return '';
    }
  }
  const utf8Match = trimmed.match(/^data:image\/svg\+xml(?:;utf8|;charset=utf-8)?,(.*)$/is);
  if (utf8Match) {
    try {
      return decodeURIComponent(utf8Match[1]);
    } catch {
      // Not percent-encoded — use as-is.
      return utf8Match[1];
    }
  }
  // Already raw markup.
  return trimmed;
}

/**
 * Returns sanitized inline SVG markup safe for dangerouslySetInnerHTML.
 * Accepts either raw `<svg>…` markup or a `data:image/svg+xml…` URI.
 */
export function sanitizeSvgMarkup(input: string | null | undefined): string {
  if (!input) return '';
  let svg = decodeSvgDataUri(input);
  if (!svg) return '';

  // Remove script/foreignObject blocks entirely (can host arbitrary HTML/JS).
  svg = svg.replace(/<\s*(script|foreignObject)\b[\s\S]*?<\s*\/\s*\1\s*>/gi, '');
  // Remove any self-closing or unterminated script/foreignObject tags.
  svg = svg.replace(/<\s*(script|foreignObject)\b[^>]*\/?>/gi, '');

  // Strip inline event handlers: on*="..." / on*='...' / on*=value
  svg = svg.replace(/\son[a-z]+\s*=\s*"(?:[^"]*)"/gi, '');
  svg = svg.replace(/\son[a-z]+\s*=\s*'(?:[^']*)'/gi, '');
  svg = svg.replace(/\son[a-z]+\s*=\s*[^\s>]+/gi, '');

  // Neutralize dangerous URI schemes in href/xlink:href/src and style url().
  svg = svg.replace(
    /((?:xlink:)?href|src)\s*=\s*(?:"|')?\s*(?:javascript|data|vbscript)\s*:[^"'>\s]*(?:"|')?/gi,
    '$1="#"'
  );
  svg = svg.replace(/javascript\s*:/gi, '');
  svg = svg.replace(/vbscript\s*:/gi, '');

  return svg;
}
