import { expect, test } from '@playwright/test';

import { call, COMPLETE_DETAILS, PLACES, registerPerson } from './support/api';
import { openTab, signInToTabs } from './support/app';
import { seedReadyPhotos } from './support/db';

const next = 'Guardar y continuar';

test.describe('alta de una vivienda con el asistente', () => {
  test('Scenario: el propietario completa el asistente y publica la vivienda', async ({ page }) => {
    const owner = await registerPerson('Olga Propietaria', 'propietaria');
    await signInToTabs(page, owner);
    await openTab(page, 'Mis casas');
    await expect(page.getByText('Aún no has publicado ninguna casa')).toBeVisible();
    await page.getByRole('button', { name: 'Publicar mi casa' }).click();

    // Paso 1: fotos. La subida real a fake-gcs no es viable en local (ver support/db.ts): se
    // continúa sin fotos y se siembran por SQL en cuanto existe el borrador
    await expect(page.getByRole('heading', { name: 'Fotos de tu casa' })).toBeVisible();
    await expect(page.getByText('Paso 1 de 7')).toBeVisible();
    await expect(
      page.getByText('Añade al menos 3 fotos para poder publicar tu casa.'),
    ).toBeVisible();
    await page.getByRole('button', { name: next }).click();

    // Paso 2: tipo y dirección, con las sugerencias de prueba (sin claves de Google)
    await expect(page.getByRole('heading', { name: 'Tipo y dirección' })).toBeVisible();
    await page.getByRole('radio', { name: 'Piso' }).click();
    await page.getByLabel('Dirección').fill('Pez');
    await page.getByRole('button', { name: PLACES.malasana.formatted }).click();
    await page.getByRole('button', { name: next }).click();

    // Paso 3: régimen (libre por defecto). El borrador ya existe: se siembran sus fotos
    await expect(page.getByRole('heading', { name: 'Régimen de protección' })).toBeVisible();
    const [draft] = await call<{ id: string; status: string }[]>(owner, 'GET', '/me/homes');
    expect(draft?.status).toBe('draft');
    await seedReadyPhotos(draft?.id ?? '');
    await page.getByRole('button', { name: next }).click();

    // Paso 4: características
    await expect(page.getByRole('heading', { name: 'Características' })).toBeVisible();
    await page.getByLabel('Superficie útil (m²)').fill('80');
    await page.getByLabel('Superficie construida (m²)').fill('95');
    // «Explorar» sigue montada debajo y su filtro rápido también se llama «Dormitorios»
    await page.getByRole('textbox', { name: 'Dormitorios' }).fill('3');
    await page.getByRole('textbox', { name: 'Baños' }).fill('2');
    await page.getByRole('checkbox', { name: 'Tiene ascensor' }).click();
    await page.getByRole('button', { name: next }).click();

    // Paso 5: valor y cargas
    await expect(page.getByRole('heading', { name: 'Valor y cargas' })).toBeVisible();
    await page.getByLabel('Valor mínimo (€)').fill('200000');
    await page.getByLabel('Valor máximo (€)').fill('220000');
    await page.getByRole('checkbox', { name: 'Es mi vivienda habitual' }).click();
    await page.getByRole('button', { name: next }).click();

    // Paso 6: ubicación visible (solo la zona, por defecto)
    await expect(page.getByRole('heading', { name: 'Ubicación visible' })).toBeVisible();
    await page.getByRole('button', { name: next }).click();

    // Paso 7: revisión y publicación
    await expect(page.getByRole('heading', { name: 'Revisa tu casa' })).toBeVisible();
    await expect(page.getByText('3/20 fotos')).toBeVisible();
    await page.getByRole('button', { name: 'Publicar', exact: true }).click();

    await expect(page.getByText('Tu casa está publicada y puede recibir matches.')).toBeVisible();
    const [published] = await call<{ status: string }[]>(owner, 'GET', '/me/homes');
    expect(published?.status).toBe('published');
  });

  test('Scenario: una vivienda sin fotos suficientes no se puede publicar', async ({ page }) => {
    const owner = await registerPerson('Pablo Sinfotos', 'sinfotos');
    const euros = 20_000_000;
    const home = await call<{ id: string }>(owner, 'POST', '/homes', {
      type: 'piso',
      address: PLACES.chamberi,
      ...COMPLETE_DETAILS,
      valueMinCents: euros,
      valueMaxCents: euros,
    });
    await signInToTabs(page, owner);
    await openTab(page, 'Mis casas');
    await page.getByRole('link', { name: /^Ver el detalle de Piso en Chamberí/ }).click();

    await page.getByRole('button', { name: 'Publicar', exact: true }).click();

    await expect(
      page.getByText('Faltan datos para publicar tu casa: Fotos (mínimo 3).'),
    ).toBeVisible();
    const [stillDraft] = await call<{ id: string; status: string }[]>(owner, 'GET', '/me/homes');
    expect(stillDraft).toMatchObject({ id: home.id, status: 'draft' });
  });
});
