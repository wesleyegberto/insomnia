import { copyFixtureDatabase } from '../../playwright/paths';
import { test } from '../../playwright/test';

const testWithLegacyDatabase = test.extend({
  dataPath: async ({ dataPath }, use) => {
    await copyFixtureDatabase('insomnia-legacy-db', dataPath);

    await use(dataPath);
  },
});

// Offline-only: legacy projects are migrated into the local organization without signing in
testWithLegacyDatabase('Run data migration to version 8', async ({ page }) => {
  // Migration takes a while, adding this to avoid test timeout before it ends
  test.slow();

  // Open migrated Project (Local before migration)
  await page.getByRole('row', { name: 'Insomnia' }).click();

  // Open migrated local migrated collection that should have Git Sync
  await page.getByLabel('Local Collection').click();
  await page.getByLabel('Select an API Collection Environment').click();
  await page
    .getByRole('listbox', { name: 'Select an API Collection Environment' })
    .getByRole('option', { name: 'Mars' })
    .press('Enter');
  await page.locator('body').click();
  // The collection is moved to a local project
  await page.getByLabel('Git Sync').isVisible();
  await page.getByText('Get list of rockets').click();
  await page.getByTestId('workspace-breadcrumb-level-0').click();

  // @TODO Re-enable this test
  // // Open migrated local migrated collection that should have Git Sync - TODO - Fix this
  // await page.getByLabel('Local Project (GIT)').click();
  // await page.getByLabel('OpenAPI').click();
  // await page.getByTestId('workspace-debug').click();

  // await page.getByText('Delete user').click({ force: true });
  // await page.getByLabel('Git Sync').isVisible();
  // await page.getByTestId('project').click();

  // await page.getByLabel('Personal Workspace', { exact: true }).click();

  // // Open Team that is migrated to Organization
  // await page.getByRole('link', { name: '🦄' }).click();

  // // Open remote migrated collection that should have Insomnia Sync
  // await page.getByLabel('Personal Workspace', { exact: true }).click();
  // await page.getByLabel('Remote Design Document', { exact: true }).click();
  // await page.getByText('Updated user').click();
  // await page.getByLabel('Insomnia Sync').isVisible();
  // await page.getByTestId('project').click();

  // // Open remote migrated collection that should have GIT Sync
  // await page.getByLabel('(GIT) Remote Design Document').click();
  // await page.getByText('Updated user').click();
  // await page.getByLabel('Git Sync').isVisible();
  // await page.getByTestId('project').click();

  // // Open remote migrated collection that should have Insomnia Sync
  // await page.getByLabel('Remote Collection', { exact: true }).click();
  // await page.getByText('New Request').click();
  // await page.getByLabel('Insomnia Sync').isVisible();
  // await page.getByTestId('project').click();

  // // Open remote migrated collection that should have Insomnia Sync
  // await page.getByLabel('Remote Collection', { exact: true }).click();
  // await page.getByLabel('Insomnia Sync').isVisible();
});
