import { describe, it, expect } from 'vitest';
import { sanitizeSvgMarkup } from '../sanitizeSvg';

describe('sanitizeSvgMarkup', () => {
  it('returns empty for null/empty input', () => {
    expect(sanitizeSvgMarkup(null)).toBe('');
    expect(sanitizeSvgMarkup(undefined)).toBe('');
    expect(sanitizeSvgMarkup('')).toBe('');
  });

  it('preserves safe app-generated SVG drawing markup', () => {
    const svg = '<svg viewBox="0 0 10 10"><rect x="1" y="1" width="8" height="8" fill="#0D7377"/></svg>';
    const out = sanitizeSvgMarkup(svg);
    expect(out).toContain('<rect');
    expect(out).toContain('fill="#0D7377"');
  });

  it('decodes a data:image/svg+xml;utf8 URI and keeps the markup', () => {
    const uri = 'data:image/svg+xml;utf8,<svg><circle cx="5" cy="5" r="4"/></svg>';
    expect(sanitizeSvgMarkup(uri)).toContain('<circle');
  });

  it('strips <script> blocks', () => {
    const malicious = '<svg><script>alert(1)</script><rect/></svg>';
    const out = sanitizeSvgMarkup(malicious);
    expect(out).not.toMatch(/<script/i);
    expect(out).not.toContain('alert(1)');
    expect(out).toContain('<rect');
  });

  it('strips inline event handlers', () => {
    const malicious = '<svg onload="steal()"><rect onclick="x()"/></svg>';
    const out = sanitizeSvgMarkup(malicious);
    expect(out).not.toMatch(/onload/i);
    expect(out).not.toMatch(/onclick/i);
  });

  it('neutralizes javascript: hrefs', () => {
    const malicious = '<svg><a xlink:href="javascript:alert(1)"><rect/></a></svg>';
    const out = sanitizeSvgMarkup(malicious);
    expect(out).not.toMatch(/javascript:/i);
  });

  it('removes foreignObject (can host arbitrary HTML)', () => {
    const malicious = '<svg><foreignObject><body><img src=x onerror=alert(1)></body></foreignObject></svg>';
    const out = sanitizeSvgMarkup(malicious);
    expect(out).not.toMatch(/foreignObject/i);
    expect(out).not.toMatch(/onerror/i);
  });
});
