import { expect, test } from '@playwright/test';

const PUBLIC_ROUTES = ['/', '/features', '/pricing', '/faq', '/login', '/signup', '/onboarding'];

test.describe('public product surface', () => {
  for (const route of PUBLIC_ROUTES) {
    test(`${route} renders a usable page without provider terminology`, async ({ page }) => {
      await page.goto(route);
      await expect(page.locator('main')).toBeVisible({ timeout: 15_000 });
      await expect(page.locator('body')).not.toContainText(/\bSupabase\b|\bRazorpay\b/i);
    });
  }

  test('demo opens with an explicit sample-data marker', async ({ page }) => {
    await page.goto('/app?demo=1');
    await expect(page.getByTestId('workspace-shell')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('demo-environment-badge')).toBeAttached();
    await expect(page.getByText(/sample records|interactive sandbox/i).first()).toBeAttached();
  });
});
