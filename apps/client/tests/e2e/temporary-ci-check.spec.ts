import { expect, test } from '@playwright/test';

// Temporary: shows what the CI does with an unstable and a failing test, reverted right after.
test.describe.configure({ mode: 'default' });

test('only passes on the retry', async ({ page }, testInfo) => {
  await page.goto('/');
  expect(testInfo.retry).toBe(1);
});

test('always fails', async ({ page }) => {
  await page.goto('/');
  expect(page.url()).toBe('https://example.com/never');
});
