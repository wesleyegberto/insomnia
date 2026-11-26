import { expect } from '@playwright/test';

import { test } from '../../playwright/test';

test('can open scratchpad', async ({ page }) => {
  await page.getByRole('button', { name: 'Personal Organizations' }).click();
  await page.getByRole('option', { name: 'Scratch Pad' }).click();
  await expect.soft(page.getByText('Scratch Pad').first()).toBeVisible();
});
