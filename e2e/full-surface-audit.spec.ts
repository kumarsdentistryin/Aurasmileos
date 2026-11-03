import { expect, Page, test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

/**
 * Full-surface audit: visits every public page and every workstation screen
 * for doctor and front-desk roles, then records runtime errors, horizontal
 * overflow, and leaked infrastructure terminology. Screenshots are written to
 * test-results/audit for human review.
 */

type Finding = { screen: string; kind: string; detail: string };

const PROVIDER_TERMS = /\b(supabase|razorpay|postgres|postgrest|row level security|rls|localstorage)\b/i;
const OUT_DIR = 'test-results/audit';

function attachCollectors(page: Page, findings: Finding[], screenRef: { name: string }) {
  page.on('pageerror', (err) => {
    findings.push({ screen: screenRef.name, kind: 'pageerror', detail: err.message.slice(0, 300) });
  });
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    // Fonts and dev-server noise are not product defects.
    if (/fonts\.googleapis|favicon|\[vite\]/i.test(text)) return;
    findings.push({ screen: screenRef.name, kind: 'console.error', detail: text.slice(0, 300) });
  });
}

async function inspect(page: Page, name: string, projectName: string, findings: Finding[]) {
  await page.waitForTimeout(400);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  if (overflow > 1) {
    findings.push({ screen: name, kind: 'horizontal-overflow', detail: `${overflow}px` });
  }
  const bodyText = await page.locator('body').innerText();
  const leak = bodyText.match(PROVIDER_TERMS);
  if (leak) {
    const idx = bodyText.toLowerCase().indexOf(leak[0].toLowerCase());
    findings.push({
      screen: name,
      kind: 'provider-term',
      detail: bodyText.slice(Math.max(0, idx - 60), idx + 60).replace(/\s+/g, ' '),
    });
  }
  const unnamedButtons = await page.evaluate(() =>
    Array.from(document.querySelectorAll('button'))
      .filter((b) => {
        const el = b as HTMLElement;
        if (el.offsetParent === null) return false;
        const name = (el.getAttribute('aria-label') || el.innerText || el.title || '').trim();
        return name.length === 0;
      })
      .map((b) => (b as HTMLElement).outerHTML.slice(0, 120))
  );
  for (const html of unnamedButtons.slice(0, 5)) {
    findings.push({ screen: name, kind: 'unnamed-button', detail: html });
  }
  const unlabeledInputs = await page.evaluate(() =>
    Array.from(document.querySelectorAll('input, select, textarea'))
      .filter((node) => {
        const el = node as HTMLInputElement;
        if (el.type === 'hidden' || el.offsetParent === null) return false;
        if (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby')) return false;
        if (el.id && document.querySelector(`label[for="${el.id}"]`)) return false;
        if (el.closest('label')) return false;
        return true;
      })
      .map((node) => (node as HTMLElement).outerHTML.slice(0, 140))
  );
  for (const html of unlabeledInputs.slice(0, 5)) {
    findings.push({ screen: name, kind: 'unlabeled-input', detail: html });
  }
  await page.screenshot({
    path: `${OUT_DIR}/${projectName}-${name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.png`,
    fullPage: true,
  });
}

async function clickSubTab(page: Page, label: string) {
  const button = page
    .locator('header')
    .getByRole('button', { name: label, exact: true })
    .first();
  await button.scrollIntoViewIfNeeded();
  await button.click();
}

test.describe.configure({ mode: 'serial' });

test('full surface audit', async ({ page }, testInfo) => {
  test.setTimeout(240_000);
  mkdirSync(OUT_DIR, { recursive: true });
  const findings: Finding[] = [];
  const screenRef = { name: 'boot' };
  attachCollectors(page, findings, screenRef);
  const project = testInfo.project.name;

  for (const route of ['/', '/features', '/pricing', '/faq', '/login', '/signup', '/onboarding']) {
    screenRef.name = `public${route === '/' ? '-home' : route}`;
    await page.goto(route);
    await expect(page.locator('main, [role="status"]').first()).toBeVisible({ timeout: 20_000 });
    await inspect(page, screenRef.name, project, findings);
  }

  // Doctor role (demo default)
  screenRef.name = 'doctor-today';
  await page.goto('/app?demo=1');
  await expect(page.getByTestId('workspace-shell')).toBeVisible({ timeout: 20_000 });
  await inspect(page, screenRef.name, project, findings);

  await page.locator('header').getByRole('button', { name: 'Treat', exact: true }).first().click();
  const steps = ['Case Sheet', 'Teeth Chart', 'Plan', 'X-Ray', 'Rx', 'Consent', 'Bill', 'History'];
  for (let i = 0; i < steps.length; i += 1) {
    screenRef.name = `doctor-treat-${i + 1}-${steps[i]}`;
    const tab = page.getByRole('button', { name: new RegExp(`Treat step ${i + 1}:`, 'i') });
    await tab.scrollIntoViewIfNeeded();
    await tab.click();
    await inspect(page, screenRef.name, project, findings);
  }

  screenRef.name = 'doctor-patients';
  await page.locator('header').getByRole('button', { name: 'Patients', exact: true }).first().click();
  await inspect(page, screenRef.name, project, findings);

  // Front desk role in the same sample workspace
  await page.evaluate(() => {
    const raw = localStorage.getItem('aurasmile.clinicSession.v1');
    const stored = raw ? JSON.parse(raw) : {};
    stored.doctorId = 'desk-reception';
    stored.doctorSnapshot = {
      id: 'desk-reception',
      displayName: 'Front Desk Reception',
      specialty: 'Patient Coordination',
      registrationLabel: 'Role: Front Desk · No clinical charting',
      role: 'FRONT_DESK',
    };
    localStorage.setItem('aurasmile.clinicSession.v1', JSON.stringify(stored));
    localStorage.setItem('aurasmile.staffLocked.v1', '0');
  });
  screenRef.name = 'desk-today';
  await page.goto('/app');
  await expect(page.getByTestId('workspace-shell')).toBeVisible({ timeout: 20_000 });
  await inspect(page, screenRef.name, project, findings);

  screenRef.name = 'desk-patients';
  await page.locator('header').getByRole('button', { name: 'Patients', exact: true }).first().click();
  await inspect(page, screenRef.name, project, findings);

  await page.locator('header').getByRole('button', { name: 'Clinic', exact: true }).first().click();
  const opsTabs = ['Labs', 'Stock', 'Sterile', 'Specialists', 'Schedule', 'Dues', 'Profit & Reports', 'Branding', 'Staff'];
  for (const label of opsTabs) {
    screenRef.name = `desk-clinic-${label}`;
    await clickSubTab(page, label);
    await inspect(page, screenRef.name, project, findings);
  }

  writeFileSync(`${OUT_DIR}/${project}-findings.json`, JSON.stringify(findings, null, 2));
  testInfo.annotations.push({ type: 'findings', description: String(findings.length) });
});
