// Teste UI: verifică în browser funcționalitățile principale ale site-ului.
import { test, expect } from '@playwright/test';

test('homepage shows the two cycles and the main navigation', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Atelierul de Consiliere/);
    await expect(page.locator('h1')).toContainText('Materiale de consiliere');
    await expect(page.locator('.cycle').first()).toBeVisible();
    await expect(page.locator('#nav a')).toHaveCount(10);
});

test('a teacher can go from a cycle to a class and open a material', async ({ page }) => {
    await page.goto('/#gimnaziu');
    await expect(page.locator('.crumbs')).toContainText('Acasă');

    await page.locator('#app .cross a').first().click();
    await expect(page).toHaveURL(/#clasa-/);
    await expect(page.locator('.mod').first()).toContainText('Modulul 1');

    const material = page.locator('#app a.mat').first();
    const titlu = (await material.locator('b').textContent()).trim();
    await material.click();
    await expect(page).toHaveURL(/#m-/);
    await expect(page.locator('h1')).toHaveText(titlu);
    await expect(page.locator('dl.facts')).toContainText('Durata');
});

test('the intervention form validates input before sending it', async ({ page }) => {
    await page.goto('/#interventii');
    await page.locator('#ivGo').click();
    await expect(page.locator('#ivMsg')).toHaveText('Alegeți vârsta sau clasa.');
});

test('the intervention form generates a plan with the chosen number of sessions', async ({ page }) => {
    await page.goto('/#interventii');
    await page.locator('#ivEx').click();
    await expect(page.locator('#iv-tema')).not.toHaveValue('');
    await page.locator('#iv-sedinte').selectOption('3');
    await page.locator('#ivGo').click();

    const plan = page.locator('#ivOut article.plan');
    await expect(plan).toBeVisible();
    await expect(plan.locator('ol.sess > li')).toHaveCount(3);
    await expect(plan.locator('h2')).toContainText('Plan de intervenție');
});

test('the footer shows which build and environment answered', async ({ page }) => {
    await page.goto('/');
    const foot = page.locator('#foot');
    await expect(foot).toContainText('build');
    if (process.env.EXPECTED_BUILD) await expect(foot).toContainText(`build ${process.env.EXPECTED_BUILD}`);
    if (process.env.EXPECTED_ENV) await expect(foot).toContainText(`mediu ${process.env.EXPECTED_ENV}`);
});
