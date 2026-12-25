import { expect, test } from '@playwright/test';

import { rejectCookies } from './fixtures';

/** La misma dirección que fija `playwright.config.ts` al construir la web. */
const APP_URL = 'https://app.changehouse.test/';

test('Scenario: Llegar a la app desde la portada - se abre en la misma pestaña', async ({
  page,
}) => {
  await page.route(`${APP_URL}**`, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<h1>Bienvenida de la app</h1>' }),
  );
  await page.goto('/');
  await page.getByRole('link', { name: 'Entrar o crear cuenta' }).click();

  await expect(page).toHaveURL(APP_URL);
  await expect(page.getByRole('heading', { name: 'Bienvenida de la app' })).toBeVisible();
});

for (const path of ['/guias', '/privacidad']) {
  test(`Scenario: Acceso en las demás páginas - ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('link', { name: 'Entrar o crear cuenta' })).toHaveAttribute(
      'href',
      APP_URL,
    );
  });
}

for (const width of [320, 375, 480]) {
  test(`Scenario: Acceso en el móvil - cabecera de una línea a ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 812 });
    await page.goto('/');
    await rejectCookies(page);

    const access = page.locator('.site-header .app-access');
    await expect(access).toHaveText(/^\s*Entrar\s/);
    await expect(access.locator('.wide')).toBeHidden();
    const box = (await access.boundingBox())!;
    const brand = (await page.locator('.site-header .brand').boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(43.5);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    // Misma línea que la marca
    expect(Math.abs(box.y + box.height / 2 - (brand.y + brand.height / 2))).toBeLessThan(2);
  });
}
