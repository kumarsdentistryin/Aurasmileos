import { expect, Page, test } from '@playwright/test';

async function openDemo(page: Page) {
  await page.goto('/app?demo=1');
  await expect(page.getByTestId('workspace-shell')).toBeVisible({ timeout: 15_000 });
}

/**
 * Primary nav tabs live inside the main or mobile workspace navigation.
 * Their labels collide with the brand button and with per-patient action
 * buttons on the dashboard, so scope to the nav landmark and match exactly.
 */
function navTab(page: Page, name: string) {
  // Scope to a nav landmark that actually contains this tab (desktop or mobile).
  return page
    .getByRole('navigation')
    .filter({ has: page.getByRole('button', { name, exact: true }) })
    .getByRole('button', { name, exact: true })
    .first();
}

async function openTreat(page: Page) {
  // On narrow (tablet/mobile) widths the primary tabs live behind the toggle.
  const toggle = page.getByRole('button', { name: /Open workspace navigation/i });
  if (await toggle.isVisible().catch(() => false)) {
    await toggle.click();
  }
  await navTab(page, 'Treat').click();
  await expect(
    page.getByRole('button', { name: /Treat step 1: Case Sheet/i })
  ).toBeVisible();
}

test.describe('AuraSmile golden path', () => {
  test('demo shell exposes role-scoped workspaces and labels demo data', async ({ page }) => {
    await openDemo(page);
    // Nav tabs are reachable (directly on desktop, via toggle on tablet).
    const toggle = page.getByRole('button', { name: /Open workspace navigation/i });
    if (await toggle.isVisible().catch(() => false)) {
      await toggle.click();
    }
    await expect(navTab(page, 'Today')).toBeVisible();
    await expect(navTab(page, 'Patients')).toBeVisible();
    await expect(navTab(page, 'Treat')).toBeVisible();
    // Demo mode must be labelled somewhere in the shell (badge is responsive, so
    // just assert at least one "Demo" marker exists in the DOM — not demo-as-real).
    await expect(page.getByTestId('demo-environment-badge')).toBeAttached();
  });

  test('case sheet: chip suggestion is appended and the field stays editable (no overwrite, no read-only)', async ({
    page,
  }) => {
    await openDemo(page);
    await openTreat(page);

    const complaint = page.locator('#complaint textarea');
    await expect(complaint).toBeVisible();
    await expect(complaint).toBeEditable();

    // Doctor types their own narrative first.
    await complaint.fill('Patient reports throbbing pain since last night.');

    // Tap the first pain chip — it should APPEND a suggestion, never erase the typed text.
    await page.getByRole('button', { name: 'Severe Night Pain' }).first().click();

    const afterChip = await complaint.inputValue();
    expect(afterChip).toContain('Patient reports throbbing pain since last night.');
    expect(afterChip.length).toBeGreaterThan('Patient reports throbbing pain since last night.'.length);

    // Field must remain editable after a chip tap (never forced read-only).
    await expect(complaint).toBeEditable();
    await complaint.fill('Doctor final edit wins.');
    await expect(complaint).toHaveValue('Doctor final edit wins.');
  });

  test('case sheet: saving shows the animated saved confirmation and retains narrative', async ({
    page,
  }) => {
    await openDemo(page);
    await openTreat(page);

    const complaint = page.locator('#complaint textarea');
    await complaint.fill('E2E retained clinical complaint');

    await page.getByRole('button', { name: /SAVE CASE SHEET/i }).click();

    // The animated SAVED confirmation from the quality pass.
    await expect(page.getByText(/Case sheet saved · narrative retained/i)).toBeVisible();

    // Navigate away to Rx and back — the narrative must survive.
    await page.getByRole('button', { name: /Treat step 5: Rx/i }).click();
    await expect(page.getByRole('button', { name: /Treat step 1: Case Sheet/i })).toBeVisible();
    await page.getByRole('button', { name: /Treat step 1: Case Sheet/i }).click();
    await expect(page.locator('#complaint textarea')).toHaveValue('E2E retained clinical complaint');
  });

  test('no horizontal page overflow at the current viewport (tablet + desktop)', async ({ page }) => {
    await openDemo(page);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
    );
    expect(overflow).toBeFalsy();
  });

  test('treat sub-tab actions are all reachable (no hidden scroll trap)', async ({ page }) => {
    await openDemo(page);
    await openTreat(page);
    // All 8 operatory steps must be present in the DOM and clickable.
    for (let step = 1; step <= 8; step++) {
      const tab = page.getByRole('button', { name: new RegExp(`Treat step ${step}:`, 'i') });
      await expect(tab).toBeVisible();
      await tab.scrollIntoViewIfNeeded();
      await tab.click();
    }
  });
});
