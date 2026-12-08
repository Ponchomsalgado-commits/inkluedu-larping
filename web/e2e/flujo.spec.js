import { expect, test } from '@playwright/test';

// E2E: login -> crear actividad -> publicar.
// Requiere un backend (o el mock `npm run mock`) accesible por el proxy de Vite.
// Si no hay backend, la prueba se omite.
const EMAIL = process.env.E2E_EMAIL || 'profe@demo.test';
const PASSWORD = process.env.E2E_PASSWORD || 'Demo12345';

test.beforeAll(async ({ request }) => {
  let ok = false;
  try {
    const r = await request.get('/api/v1/health', { timeout: 3000 });
    ok = r.ok() || r.status() < 500;
  } catch {
    ok = false;
  }
  test.skip(!ok, 'No hay backend accesible en /api/v1 (inicia el backend o `npm run mock`).');
});

test.fixme('login -> crear actividad -> publicar (PENDIENTE: reescribir para la barra lateral y /actividades)', async ({ page }) => {
  const titulo = `Actividad E2E ${Date.now()}`;

  await page.goto('/login');
  await page.getByLabel('Correo electrónico').fill(EMAIL);
  await page.getByLabel('Contraseña').fill(PASSWORD);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/galeria/);

  await page.getByRole('link', { name: 'Editor' }).click();
  await page.getByRole('link', { name: 'Usar plantilla' }).first().click();
  await page.getByLabel('Título de la actividad').fill(titulo);
  for (let i = 1; i <= 3; i++) {
    await page.getByLabel(`Enunciado de la pregunta ${i}`).fill(`Pregunta ${i}`);
    await page.getByLabel(`Texto de la opción 1 de la pregunta ${i}`).fill('Sí');
    await page.getByLabel(`Texto de la opción 2 de la pregunta ${i}`).fill('No');
  }
  await expect(page.getByRole('heading', { name: /1\. Pregunta 1/ })).toBeVisible(); // lienzo en vivo
  await page.getByRole('button', { name: 'Guardar actividad' }).click();
  await expect(page).toHaveURL(/\/editor/);
  await expect(page.getByRole('heading', { name: titulo })).toBeVisible();

  await page.getByRole('link', { name: 'Grupos' }).click();
  await page.getByRole('link', { name: 'Abrir' }).first().click();
  await page.getByRole('tab', { name: 'Crear actividad' }).click();
  await page.getByRole('combobox', { name: 'Actividad' }).selectOption({ label: titulo });
  await page.getByLabel('Fecha límite').fill('2030-01-15T10:00');
  await page.getByRole('button', { name: 'Publicar en este salón' }).click();
  await expect(page.getByText(/Publicada/)).toBeVisible();

  await page.getByRole('tab', { name: 'Actividad / calificación' }).click();
  await expect(page.getByRole('columnheader', { name: new RegExp(titulo) })).toBeVisible();
});
