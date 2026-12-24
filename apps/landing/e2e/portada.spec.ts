import { expect, type Locator, type Page, test } from '@playwright/test';

import { expectNoAxeViolations, rejectCookies } from './fixtures';

const TITLES = [
  'Cambia de casa sin vender primero',
  'Esta es tu casa',
  'Sal un momento al jardín',
  'Aquí vive alguien que busca una casa como la tuya',
  '¿No coincidís? Se suma una tercera casa',
  '¿Quién vive en tu próxima casa?',
] as const;
const VIEWPORTS = [
  { width: 390, height: 844 },
  { width: 1280, height: 760 },
  { width: 1440, height: 900 },
];

const cover = (page: Page) => page.locator('#inicio');
const stop = (page: Page, index: number) => page.locator('#inicio .stop').nth(index);
const control = (page: Page, name: string) => cover(page).getByRole('button', { name });

async function open(page: Page, mode = 'stills'): Promise<void> {
  // Las fotos fijas no pueden depender de si el equipo de las pruebas tiene tarjeta gráfica
  if (mode === 'stills') await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await rejectCookies(page);
  await expect(cover(page)).toHaveAttribute('data-journey', mode);
}
/**
 * Las pruebas de la animación permiten el dibujo por software, que un visitante no llega a sufrir:
 * el navegador de las pruebas no suele tener tarjeta gráfica.
 */
async function openAnimated(page: Page): Promise<void> {
  await page.addInitScript(() => {
    // Menos píxeles que dibujar: las pruebas miran el estado de la página, no el detalle
    Object.defineProperty(window, 'devicePixelRatio', { value: 0.25 });
    const context = WebGL2RenderingContext.prototype;
    context.getExtension = new Proxy(
      Reflect.get(context, 'getExtension') as (name: string) => null,
      {
        apply: (original, gl, [name]: [string]) =>
          name === 'WEBGL_debug_renderer_info' ? null : Reflect.apply(original, gl, [name]),
      },
    );
  });
  await open(page, 'relief');
}
/** Espera a que el texto de una parada se vea del todo. */
const arriveAt = (page: Page, index: number) =>
  expect(stop(page, index)).toHaveCSS('opacity', '1', { timeout: 15_000 });

const photoRequests = (page: Page): string[] => {
  const requested: string[] = [];
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith('/media/viaje/')) requested.push(pathname);
  });
  return requested;
};
const contained = async (inner: Locator, outer: Locator) => {
  const [a, b] = [await inner.boundingBox(), await outer.boundingBox()];
  expect(a).not.toBeNull();
  expect(b).not.toBeNull();
  expect(a!.x).toBeGreaterThanOrEqual(b!.x - 1);
  expect(a!.y).toBeGreaterThanOrEqual(b!.y - 1);
  expect(a!.x + a!.width).toBeLessThanOrEqual(b!.x + b!.width + 1);
  expect(a!.y + a!.height).toBeLessThanOrEqual(b!.y + b!.height + 1);
};

/** Luminancia del píxel más claro de un elemento tal como se ve. */
async function brightestPixel(page: Page, target: Locator): Promise<number> {
  const png = (await target.screenshot({ animations: 'disabled' })).toString('base64');
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const linear = (value: number) =>
      value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4;
    let brightest = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      const [r, g, b] = [pixels[i]!, pixels[i + 1]!, pixels[i + 2]!].map(linear);
      brightest = Math.max(brightest, 0.2126 * r! + 0.7152 * g! + 0.0722 * b!);
    }
    return brightest;
  }, png);
}

/**
 * Peor contraste del texto blanco en la zona de un elemento si la foto fuera blanca del todo: se
 * quitan foto y textos, y se miden los píxeles que quedan debajo.
 */
async function worstContrast(page: Page, target: Locator): Promise<number> {
  const style = await page.addStyleTag({
    content: `#inicio .stage { background: white !important }
      #inicio :is(.photo, canvas) { display: none !important }
      #inicio *, .site-header * { color: transparent !important; border-color: transparent !important;
        background-image: none !important; fill: transparent !important; stroke: transparent !important }
      #inicio .button { background: transparent !important }`,
  });
  const brightest = await brightestPixel(page, target);
  await style.evaluate((node: Element) => node.remove());
  return 1.05 / (brightest + 0.05);
}

test.describe('Presentación de la propuesta de valor', () => {
  for (const viewport of VIEWPORTS) {
    test(`Scenario: Primera pantalla - titular, frase y botón sobre la foto sin desplazar (${viewport.width} px)`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await open(page);
      for (const locator of [
        page.getByRole('heading', { level: 1, name: TITLES[0] }),
        cover(page).locator('.subtitle'),
        stop(page, 0).getByRole('link', { name: 'Apúntate a la lista de espera' }),
      ]) {
        const box = await locator.boundingBox();
        expect(box).not.toBeNull();
        expect(box!.y).toBeGreaterThan(0);
        expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height);
      }
    });

    for (const scheme of ['light', 'dark'] as const) {
      test(`Scenario: Texto legible sobre el fondo - cada texto descansa entero sobre el velo pleno (${viewport.width} px, ${scheme})`, async ({
        page,
      }) => {
        // Mide todos los textos de las seis paradas: con el equipo cargado roza los 30 s
        test.slow();
        await page.setViewportSize(viewport);
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
        await open(page, 'stills');
        const VEIL = 'rgba(12, 16, 28, 0.58)';
        const background = (locator: Locator) =>
          locator.evaluate((element) => getComputedStyle(element).backgroundColor);

        // La cabecera se va con la primera parada: se mide antes de empezar
        expect(await background(page.locator('.site-header'))).toBe(VEIL);
        await contained(page.locator('.site-header .bar'), page.locator('.site-header'));

        for (const [index] of TITLES.entries()) {
          await arriveAt(page, index);
          const veil = stop(page, index).locator('.veil');
          expect(await background(veil)).toBe(VEIL);
          for (const text of await stop(page, index).locator('h1, h2, p, a, .eyebrow').all()) {
            await contained(text, veil);
            expect(await text.evaluate((node) => getComputedStyle(node).color)).toMatch(
              /rgb\((255, 255, 255|18, 24, 38)\)/,
            );
          }
          // Los controles no tapan el texto
          const bar = await cover(page).locator('.controls').boundingBox();
          const box = await stop(page, index).boundingBox();
          expect(box!.y + box!.height).toBeLessThanOrEqual(bar!.y + 1);
          expect(
            await cover(page)
              .locator('.controls')
              .evaluate((element) => getComputedStyle(element, '::before').backgroundColor),
          ).toBe(VEIL);
          await contained(cover(page).locator('.note'), cover(page).locator('.controls'));
          if (index < TITLES.length - 1) await control(page, 'Acercar').click();
        }
      });
    }
  }
});

test.describe('Texto legible sobre una foto completamente blanca', () => {
  for (const [mode, viewport] of [
    ['stills', { width: 390, height: 844 }],
    ['stills', { width: 1280, height: 760 }],
    ['single', { width: 390, height: 420 }],
    ['single', { width: 1280, height: 460 }],
  ] as const) {
    test(`Scenario: Texto legible sobre el fondo - al menos 4,5:1 medido en píxeles (${mode}, ${viewport.width} px)`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await open(page, mode);
      const first = stop(page, 0);
      for (const target of [
        page.locator('.site-header .bar'),
        first.getByRole('heading'),
        first.locator('.subtitle'),
        first.locator('.eyebrow'),
        first.getByRole('link', { name: 'Cómo funciona' }),
        cover(page).locator('.note'),
      ]) {
        if (!(await target.isVisible())) continue;
        expect(await worstContrast(page, target), String(target)).toBeGreaterThanOrEqual(4.5);
      }
    });
  }

  test('ningún velo apaga el texto blanco que tiene al lado', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 664 });
    await open(page);
    // Sobre negro, lo más claro que se ve es el propio texto
    await page.addStyleTag({
      content: '#inicio .stage { background: black } #inicio .photo { display: none }',
    });
    for (const [index] of TITLES.entries()) {
      await arriveAt(page, index);
      for (const text of [
        stop(page, index).getByRole('heading'),
        stop(page, index).locator('p'),
        cover(page).locator('.skip'),
        cover(page).locator('.note'),
      ]) {
        expect(await brightestPixel(page, text), `${index}: ${String(text)}`).toBeGreaterThan(0.93);
      }
      if (index < TITLES.length - 1) await control(page, 'Acercar').click();
    }
    // La última línea es la que queda junto a los controles
    await control(page, 'Alejar').click();
    await arriveAt(page, 4);
    const box = (await stop(page, 4).locator('p').boundingBox())!;
    const strip = page.locator('body');
    await strip.evaluate((body, { x, y, width, height }) => {
      const probe = document.createElement('div');
      probe.id = 'ultima-linea';
      probe.style.cssText = `position:fixed;pointer-events:none;left:${x}px;top:${y + height - 20}px;width:${width}px;height:20px`;
      body.append(probe);
    }, box);
    expect(await brightestPixel(page, page.locator('#ultima-linea'))).toBeGreaterThan(0.93);
  });

  test('con el aviso de cookies abierto en el móvil, el titular se lee entero', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 664 });
    await page.goto('/');
    const banner = page.locator('#cookie-banner');
    await expect(banner).toBeVisible();
    const title = (await page.getByRole('heading', { level: 1 }).boundingBox())!;
    expect(title.y + title.height).toBeLessThanOrEqual((await banner.boundingBox())!.y);
  });

  for (const viewport of [
    { width: 390, height: 664 },
    { width: 375, height: 553 },
    { width: 360, height: 560 },
    { width: 1280, height: 600 },
  ]) {
    test(`el recorrido también cabe en ventanas de ${viewport.width} × ${viewport.height}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await open(page);
    });
  }
});

test.describe('Barra del navegador en el móvil', () => {
  test('al plegarse no deja una franja sin foto, y los controles no quedan detrás de ella', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page);
    // El navegador de las pruebas no tiene barra: se declara una de 80 px
    await page.addStyleTag({ content: '#inicio { --browser-bar: 80px }' });
    await control(page, 'Acercar').click();
    await arriveAt(page, 1);
    const bottom = async (selector: string) => {
      const box = (await cover(page).locator(selector).first().boundingBox())!;
      return box.y + box.height;
    };
    expect(await bottom('.photo[data-shown]')).toBeGreaterThanOrEqual(844);
    expect(await bottom('.controls')).toBeCloseTo(844 - 80, 0);
  });
});

test.describe('Recorrido fotográfico de la portada', () => {
  test('Scenario: Avanzar con el desplazamiento - seis paradas en orden y después «Cómo funciona»', async ({
    page,
  }) => {
    await open(page);
    const range = await cover(page).evaluate(
      (section: HTMLElement) => section.offsetHeight - window.innerHeight,
    );
    for (const [index, progress] of [0, 0.2, 0.42, 0.62, 0.83, 1].entries()) {
      await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), progress * range);
      await arriveAt(page, index);
      await expect(stop(page, index).getByRole('heading')).toHaveText(TITLES[index]!);
      await expect(stop(page, index)).toBeInViewport();
    }
    await page.mouse.wheel(0, 500);
    await expect(page.locator('#como-funciona h2')).toBeInViewport();
  });

  test('Scenario: Retroceder - del jardín al ventanal', async ({ page }) => {
    await open(page);
    await control(page, 'Acercar').click();
    await control(page, 'Acercar').click();
    await arriveAt(page, 2);
    await page.mouse.move(600, 300);
    await page.mouse.wheel(0, -1330);
    await arriveAt(page, 1);
  });

  test('Scenario: Final en la lista de espera - la última parada lleva al formulario', async ({
    page,
  }) => {
    await open(page);
    await stop(page, 5).getByRole('link').focus();
    await arriveAt(page, 5);
    await stop(page, 5).getByRole('link', { name: 'Apúntate a la lista de espera' }).click();
    await expect(page).toHaveURL(/#lista-de-espera$/);
    await expect(page.locator('#waitlist-form')).toBeInViewport();
  });

  test('abrir la página en la lista de espera lleva a ella, no al recorrido', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/#lista-de-espera');
    await expect(cover(page)).toHaveAttribute('data-journey', /stills|single/);
    await page.waitForLoadState('load');
    await rejectCookies(page);
    await expect(cover(page)).toHaveAttribute('data-journey', 'stills');
    await expect(page.locator('#lista-de-espera')).toBeInViewport();
    await expect(cover(page)).not.toBeInViewport();
  });
});

test.describe('Navegación accesible del recorrido', () => {
  test('Scenario: Ir de parada en parada - con ratón, y los extremos quedan deshabilitados', async ({
    page,
  }) => {
    await open(page);
    await expect(control(page, 'Alejar')).toBeDisabled();
    for (let index = 1; index < TITLES.length; index += 1) {
      await control(page, 'Acercar').click();
      await arriveAt(page, index);
    }
    await expect(control(page, 'Acercar')).toBeDisabled();
    await control(page, 'Alejar').click();
    await arriveAt(page, 4);
  });

  test('Scenario: Ir de parada en parada - con teclado', async ({ page }) => {
    await open(page);
    await control(page, 'Acercar').focus();
    await page.keyboard.press('Enter');
    await arriveAt(page, 1);
    await control(page, 'Alejar').focus();
    await page.keyboard.press('Space');
    await arriveAt(page, 0);
    await expect(control(page, 'Alejar')).toBeDisabled();
    await expect(control(page, 'Alejar')).toBeFocused();
  });

  test.describe('con pantalla táctil', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

    test('Scenario: Ir de parada en parada - con el dedo', async ({ page }) => {
      await open(page);
      await control(page, 'Acercar').tap();
      await arriveAt(page, 1);
    });
  });

  test('Scenario: Saltar el recorrido - desde cualquier parada llega a «Cómo funciona»', async ({
    page,
  }) => {
    await open(page);
    await control(page, 'Acercar').click();
    await arriveAt(page, 1);
    await cover(page).getByRole('link', { name: 'Saltar el recorrido' }).click();
    await expect(page).toHaveURL(/#como-funciona$/);
    await expect(page.locator('#como-funciona h2')).toBeInViewport();
    // Solo queda a la vista el margen que la página deja sobre cada sección
    const section = await page.locator('#como-funciona').boundingBox();
    expect(section!.y).toBeLessThanOrEqual(40);
  });

  test('Scenario: Foco visible con teclado - el foco en el botón final lleva a la última parada', async ({
    page,
  }) => {
    await open(page);
    await stop(page, 0).getByRole('link').last().focus();
    await page.keyboard.press('Tab');
    const link = stop(page, 5).getByRole('link');
    await expect(link).toBeFocused();
    await arriveAt(page, 5);
    await expect(link).toBeInViewport({ ratio: 1 });
    expect(await link.evaluate((node) => getComputedStyle(node).outlineStyle)).not.toBe('none');
  });

  test('el foco de la cabecera se dibuja en blanco sobre el velo', async ({ page }) => {
    await open(page);
    for (const link of await page.locator('.site-header a').all()) {
      await link.focus();
      await page.keyboard.press('Shift');
      await expect(link).toHaveCSS('outline-color', 'rgb(255, 255, 255)');
    }
  });

  test('Scenario: Lector de pantalla - un h1 y los seis textos en orden sin desplazarse', async ({
    page,
  }) => {
    await open(page);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(cover(page).getByRole('heading')).toHaveText([...TITLES]);
    await expect(cover(page).getByRole('img')).toHaveCount(0);
  });

  test('los controles miden al menos 44 px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page);
    for (const target of await cover(page).locator('.controls :is(a, button):visible').all()) {
      const box = await target.boundingBox();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(43.5);
    }
  });

  for (const scheme of ['light', 'dark'] as const) {
    for (const [index, title] of TITLES.entries()) {
      test(`la parada «${title}» pasa axe (${scheme})`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
        await open(page);
        for (let visited = 0; visited < index; visited += 1) {
          await control(page, 'Acercar').click();
        }
        await arriveAt(page, index);
        await expectNoAxeViolations(page, '#inicio');
      });
    }
  }
});

test.describe('Control del movimiento y alternativas al recorrido', () => {
  test('Scenario: Sin aceleración gráfica - fotos fijas sin WebGL2', async ({ browser }) => {
    const without = await browser.newPage();
    await without.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null;
    });
    await without.goto('/');
    await rejectCookies(without);
    await expect(cover(without)).toHaveAttribute('data-journey', 'stills');
    await control(without, 'Acercar').click();
    await arriveAt(without, 1);
    await expect(cover(without).locator('.photo[data-shown]')).toHaveAttribute('src', /chimenea/);
    await without.close();
  });

  test('Scenario: Ahorro de datos - una sola foto hasta pulsar «Ver el recorrido»', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'connection', { value: { saveData: true } });
    });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const requested = photoRequests(page);
    await open(page, 'single');
    await page.waitForLoadState('networkidle');
    expect(requested).toHaveLength(1);
    await expect(control(page, 'Acercar')).toBeHidden();

    await control(page, 'Ver el recorrido').click();
    await expect(cover(page)).toHaveAttribute('data-journey', 'stills');
    await expect(control(page, 'Acercar')).toBeFocused();
    await expect.poll(() => requested.length).toBe(5);
  });

  test.describe('sin JavaScript', () => {
    test.use({ javaScriptEnabled: false });

    test('Scenario: Sin JavaScript - primera foto con sus botones y después «Cómo funciona»', async ({
      page,
    }) => {
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();
      await expect(cover(page).locator('.photo')).toBeVisible();
      await expect(cover(page).getByRole('link', { name: 'Cómo funciona' })).toBeVisible();
      await expect(cover(page).getByRole('button')).toHaveCount(0);
      await expect(cover(page).getByRole('heading')).toHaveCount(1);
      await expect(cover(page).getByText('Imágenes de ejemplo')).toBeVisible();
      const [here, next] = [
        await cover(page).boundingBox(),
        await page.locator('#como-funciona').boundingBox(),
      ];
      expect(here!.height).toBeLessThanOrEqual(page.viewportSize()!.height + 1);
      expect(next!.y).toBeCloseTo(here!.y + here!.height, 0);
    });
  });

  test('Scenario: Ventana muy baja - a 320 × 256 px no se corta nada', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 256 });
    await open(page, 'single');
    await expect(cover(page).getByRole('button')).toHaveCount(0);
    const section = (await cover(page).boundingBox())!;
    const header = (await page.locator('.site-header').boundingBox())!;
    for (const item of await cover(page).locator(':is(h1, p, a, .eyebrow):visible').all()) {
      const box = (await item.boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(header.y + header.height - 1);
      expect(box.y + box.height).toBeLessThanOrEqual(section.y + section.height + 1);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(320);
    }
  });

  test('Scenario: Sonido solo a petición - nada suena hasta pulsar «Oír el fuego»', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const Original = window.AudioContext;
      const counter = window as unknown as { audios: number };
      counter.audios = 0;
      window.AudioContext = class extends Original {
        constructor() {
          super();
          counter.audios += 1;
        }
      };
    });
    const audios = () => page.evaluate(() => (window as unknown as { audios: number }).audios);
    await open(page);
    await control(page, 'Acercar').click();
    await arriveAt(page, 1);
    expect(await audios()).toBe(0);
    await control(page, 'Oír el fuego').click();
    await expect(control(page, 'Silenciar el fuego')).toBeVisible();
    expect(await audios()).toBe(1);
    await control(page, 'Silenciar el fuego').click();
    await expect(control(page, 'Oír el fuego')).toBeVisible();
  });

  test('Scenario: Una fotografía no carga - se mantiene la última y su texto', async ({ page }) => {
    await page.route('**/media/viaje/jardin-*', (route) => route.abort());
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, 'stills');
    await control(page, 'Acercar').click();
    await control(page, 'Acercar').click();
    await arriveAt(page, 2);
    await expect(cover(page).locator('.photo[data-shown]')).toHaveAttribute('src', /chimenea/);
    await expect(stop(page, 2).getByRole('heading')).toBeInViewport();
  });
});

// De una en una y en una ventana pequeña: el dibujo por software ocupa todos los procesadores
test.describe('Recorrido animado', () => {
  test.describe.configure({ mode: 'serial', timeout: 90_000 });
  test.use({ viewport: { width: 640, height: 560 } });

  /** Compara dos imágenes de la portada separadas por varios fotogramas. */
  const flickers = async (page: Page) => {
    const first = await page.screenshot();
    await page.evaluate(async () => {
      for (let frame = 0; frame < 20; frame += 1)
        await new Promise((resolve) => requestAnimationFrame(resolve));
    });
    return !first.equals(await page.screenshot());
  };

  test('Scenario: Avanzar con el desplazamiento - con la cámara en marcha', async ({ page }) => {
    await openAnimated(page);
    const range = await cover(page).evaluate(
      (section: HTMLElement) => section.offsetHeight - window.innerHeight,
    );
    for (const [index, progress] of [0, 0.2, 0.42, 0.62, 0.83, 1].entries()) {
      await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), progress * range);
      await arriveAt(page, index);
      await expect(stop(page, index).getByRole('heading')).toHaveText(TITLES[index]!);
      await expect(stop(page, index)).toBeInViewport();
    }
    await page.mouse.wheel(0, 500);
    await expect(page.locator('#como-funciona h2')).toBeInViewport();
  });

  test('Scenario: Detener y reanudar el movimiento - con teclado, y el recorrido sigue', async ({
    page,
  }) => {
    await openAnimated(page);
    await expect.poll(() => flickers(page), { timeout: 20_000 }).toBe(true);
    await control(page, 'Detener el movimiento').focus();
    await page.keyboard.press('Enter');
    await expect(control(page, 'Reanudar el movimiento')).toBeFocused();
    await expect.poll(() => flickers(page), { timeout: 20_000 }).toBe(false);
    await control(page, 'Acercar').click();
    await arriveAt(page, 1);
    await control(page, 'Reanudar el movimiento').click();
    await expect(control(page, 'Detener el movimiento')).toBeVisible();
  });

  test('Scenario: Movimiento reducido - foto fija por parada, y cambia en caliente', async ({
    page,
  }) => {
    await openAnimated(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(cover(page)).toHaveAttribute('data-journey', 'stills');
    await expect(cover(page).locator('canvas')).toBeHidden();
    await expect(control(page, 'Detener el movimiento')).toBeHidden();
    await control(page, 'Acercar').click();
    await arriveAt(page, 1);
    await expect(cover(page).locator('.photo[data-shown]')).toHaveAttribute('src', /chimenea/);
    const running = await page.evaluate(
      () => document.getAnimations().filter(({ playState }) => playState === 'running').length,
    );
    expect(running).toBe(0);
  });

  test('Scenario: Sin aceleración gráfica - si se pierde a mitad de la visita, fotos fijas', async ({
    page,
  }) => {
    await openAnimated(page);
    await cover(page)
      .locator('canvas')
      .evaluate((canvas: HTMLCanvasElement) =>
        canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(),
      );
    await expect(cover(page)).toHaveAttribute('data-journey', 'stills');
  });
});

test.describe('Fotografías del recorrido', () => {
  for (const viewport of VIEWPORTS) {
    test(`Scenario: Aviso de imágenes de ejemplo - a la vista en todas las paradas (${viewport.width} px)`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await open(page, 'stills');
      for (const [index] of TITLES.entries()) {
        await arriveAt(page, index);
        await expect(cover(page).getByText('Imágenes de ejemplo')).toBeInViewport({ ratio: 1 });
        if (index < TITLES.length - 1) await control(page, 'Acercar').click();
      }
    });
  }

  test('Scenario: Carga por orden - las otras cuatro fotos se piden al terminar de cargar', async ({
    page,
  }) => {
    const requested = photoRequests(page);
    let atLoad = -1;
    page.on('load', () => {
      atLoad = requested.length;
    });
    await page.goto('/');
    await expect.poll(() => requested.length).toBe(5);
    expect(requested[0]).toContain('salon-');
    const timing = await page.evaluate(() => {
      const [navigation] = performance.getEntriesByType(
        'navigation',
      ) as PerformanceNavigationTiming[];
      const photos = performance
        .getEntriesByType('resource')
        .filter(({ name }) => name.includes('/media/viaje/'))
        .map(({ startTime }) => startTime);
      return { load: navigation!.loadEventStart, photos };
    });
    expect(atLoad).toBeGreaterThanOrEqual(1);
    expect(timing.photos.slice(1).every((start) => start >= timing.load)).toBe(true);
  });
});

test.describe('Secciones con fotografía', () => {
  test('Scenario: Imágenes que no bloquean la carga - las fotos de abajo no se piden al abrir', async ({
    page,
  }) => {
    const requested: string[] = [];
    page.on('request', (request) => requested.push(new URL(request.url()).pathname));
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    expect(requested).toContain('/media/viaje/salon-1600.webp');
    expect(requested).not.toContain('/media/lista-espera.jpg');

    await page.locator('#lista-de-espera').scrollIntoViewIfNeeded();
    await expect
      .poll(() => requested.includes('/media/lista-espera.jpg'), { timeout: 5000 })
      .toBe(true);
  });

  test('Scenario: Pasos con foto - las tres fotos se cargan al llegar a la sección', async ({
    page,
  }) => {
    await page.goto('/');
    await rejectCookies(page);
    await page.locator('#como-funciona').scrollIntoViewIfNeeded();
    const photos = page.locator('#como-funciona ol > li img');
    await expect(photos).toHaveCount(3);
    for (const photo of await photos.all()) {
      await expect(photo).toHaveJSProperty('complete', true);
      expect(await photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    }
  });
});
