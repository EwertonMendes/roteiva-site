import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const output = path.resolve('performance-reports');
await mkdir(output, { recursive: true });
const tools = process.env.SITE_AUDIT_TOOLS;
assert.ok(tools, 'SITE_AUDIT_TOOLS precisa apontar para as ferramentas de auditoria');
const require = createRequire(path.join(tools, 'package.json'));
const { chromium } = require('playwright');
const chrome = process.env.CHROME_PATH || '/usr/bin/google-chrome';
const cli = path.join(tools, 'node_modules/lighthouse/cli/index.js');
const url = 'http://127.0.0.1:4173/';
const astro = fileURLToPath(new URL('../node_modules/astro/bin/astro.mjs', import.meta.url));
const server = spawn(process.execPath, [astro, 'preview', '--host', '127.0.0.1', '--port', '4173'], { stdio: 'inherit' });

async function lighthouse(target, profile, name) {
  const args = [
    cli, target, '--quiet', '--chrome-flags=--headless --no-sandbox --disable-dev-shm-usage',
    '--only-categories=performance,accessibility,best-practices,seo',
    '--output=json', '--output=html', '--output-path=' + path.join(output, name),
  ];
  if (profile === 'desktop') args.push('--preset=desktop');
  const result = spawnSync(process.execPath, args, {
    stdio: 'inherit', env: { ...process.env, CHROME_PATH: chrome }, timeout: 120_000,
  });
  assert.equal(result.status, 0, 'Lighthouse falhou em ' + name);

  const report = JSON.parse(await readFile(path.join(output, name + '.report.json'), 'utf8'));
  const scores = Object.fromEntries(Object.entries(report.categories).map(([key, value]) => [key, Math.round(value.score * 100)]));
  const metrics = Object.fromEntries([
    'first-contentful-paint', 'largest-contentful-paint', 'total-blocking-time', 'cumulative-layout-shift',
  ].map((key) => [key, report.audits[key].numericValue]));
  const failures = Object.values(report.audits).filter((audit) => audit.score !== null && audit.score < 1)
    .map(({ id, displayValue }) => ({ id, displayValue }));
  console.log(name, JSON.stringify({ scores, metrics, failures }));
  return { scores, metrics };
}

function meetsBudget({ scores, metrics }, minimumPerformance) {
  return scores.performance >= minimumPerformance && scores.accessibility === 100 &&
    scores['best-practices'] === 100 && scores.seo === 100 &&
    metrics['cumulative-layout-shift'] <= 0.02 && metrics['total-blocking-time'] <= 100;
}

async function checkSite(browser, mobile) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile,
  });
  await page.context().route('https://app.roteiva.com/', (route) => route.fulfill({
    contentType: 'text/html', body: '<title>Aplicativo Roteiva</title>',
  }));
  const errors = [];
  const requests = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => { if (response.status() >= 400) errors.push(response.url()); });
  page.on('request', (request) => requests.push(request.url()));
  await page.goto(url);
  await page.getByRole('tab', { name: 'Projetos' }).waitFor();
  const label = mobile ? 'mobile' : 'desktop';
  await page.locator('.preview-image img').scrollIntoViewIfNeeded();
  await page.locator('.preview-image img').evaluate((image) => image.decode());
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.screenshot({ path: path.join(output, label + '.png'), fullPage: true });
  const nav = page.locator('.bar');
  assert.ok((await nav.boundingBox()).width < page.viewportSize().width, 'Barra deve ser flutuante');
  if (mobile) {
    await nav.getByText('Menu').click();
    const link = nav.getByRole('link', { name: 'Plataforma' });
    assert.ok(await link.isVisible());
    await link.press('Escape');
    assert.ok(!(await link.isVisible()));
    await nav.getByText('Menu').click();
    await link.click();
    assert.equal(new URL(page.url()).hash, '#plataforma');
    assert.ok(!(await link.isVisible()));
  }

  const entryUrl = page.url();
  const [popup] = await Promise.all([
    page.waitForEvent('popup'),
    nav.getByRole('link', { name: /Entrar/ }).click(),
  ]);
  await popup.waitForLoadState();
  assert.equal(popup.url(), 'https://app.roteiva.com/');
  assert.equal(await popup.evaluate(() => window.opener), null);
  assert.equal(page.url(), entryUrl);
  await popup.close();

  const gallery = page.getByRole('dialog', { name: 'Galeria de telas da Roteiva' });
  const caption = gallery.locator('[data-gallery-title]');
  const close = gallery.getByRole('button', { name: 'Fechar galeria' });
  const previous = gallery.getByRole('button', { name: 'Imagem anterior' });
  const next = gallery.getByRole('button', { name: 'Próxima imagem' });
  const viewport = gallery.getByRole('region', { name: 'Imagem em destaque' });
  const enlargedCapture = viewport.locator('img');

  const calendarLaptop = page.locator('#preview-calendario .device-hit');
  await calendarLaptop.scrollIntoViewIfNeeded();
  const laptopPoint = await calendarLaptop.evaluate((link) => {
    const box = link.getBoundingClientRect();
    const y = Math.round(box.y + box.height / 2);
    for (let x = Math.max(1, Math.ceil(box.x)); x < box.right; x += 3) {
      if (document.elementFromPoint(x, y) === link) return { x, y };
    }
    return null;
  });
  assert.ok(laptopPoint, 'Notebook lateral deve ter uma área exposta clicável');
  await calendarLaptop.evaluate((link) => {
    link.parentElement.addEventListener('transitionrun', (event) => {
      if (event.propertyName === 'transform') link.dataset.moved = 'true';
    }, { once: true });
  });
  if (mobile) await page.touchscreen.tap(laptopPoint.x, laptopPoint.y);
  else await page.mouse.click(laptopPoint.x, laptopPoint.y);
  assert.equal(await page.locator('#preview-calendario').getAttribute('data-slot'), '1');
  assert.ok(!(await gallery.isVisible()), 'O clique no notebook lateral só deve trocar a posição');
  await page.locator('#preview-calendario .device-hit[data-moved="true"]').waitFor({ state: 'attached' });
  await calendarLaptop.press('Enter');
  await gallery.getByText('Calendário', { exact: true }).waitFor();
  await close.click();
  await enlargedCapture.waitFor({ state: 'detached' });
  assert.ok(await calendarLaptop.evaluate((link) => link === document.activeElement));

  await page.getByRole('button', { name: 'Projetos', exact: true }).click();
  const open = page.getByRole('link', { name: 'Ampliar tela de Projetos' });
  await open.click();
  await gallery.waitFor();
  assert.equal(await caption.textContent(), 'Projetos');
  assert.ok(await close.evaluate((button) => button === document.activeElement));
  const bounds = await gallery.boundingBox();
  const { width, height } = page.viewportSize();
  assert.ok(bounds && bounds.x === 0 && bounds.y === 0 && bounds.width >= width - 1 && bounds.height >= height - 1);
  await enlargedCapture.evaluate((image) => image.decode());
  await page.screenshot({ path: path.join(output, label + '-galeria.png'), animations: 'disabled' });

  assert.equal(await gallery.getByRole('button', { name: /zoom/i }).count(), 0);
  const screen = await viewport.boundingBox();
  const x = Math.round(screen.x + screen.width / 2);
  const y = Math.round(screen.y + screen.height / 2);
  const waitScale = (expanded) => page.waitForFunction((isExpanded) => {
    const image = document.querySelector('.gallery-viewport img');
    const scale = new DOMMatrix(getComputedStyle(image).transform).a;
    return isExpanded ? scale > 1.3 : scale === 1;
  }, expanded);

  if (mobile) {
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const pinch = async (from, to) => {
      const fingers = (gap) => [{ x: x - gap, y, id: 1 }, { x: x + gap, y, id: 2 }];
      await touch('touchStart', fingers(from));
      for (let step = 1; step <= 5; step += 1) {
        await delay(24);
        await touch('touchMove', fingers(from + (to - from) * step / 5));
      }
      await touch('touchEnd', []);
    };
    try {
      await pinch(34, 92);
      await waitScale(true);
      await pinch(92, 30);
      await waitScale(false);
      assert.equal(await caption.textContent(), 'Projetos');
      await touch('touchStart', [{ x: x + 110, y }]);
      await delay(45);
      await touch('touchMove', [{ x, y }]);
      await delay(45);
      await touch('touchMove', [{ x: x - 100, y }]);
      await touch('touchEnd', []);
    } finally {
      await cdp.detach();
    }
  } else {
    const before = await enlargedCapture.boundingBox();
    const focusY = y - 64;
    await page.mouse.move(x, focusY);
    await page.mouse.wheel(0, -280);
    await waitScale(true);
    const after = await enlargedCapture.boundingBox();
    assert.ok(Math.abs((focusY - before.y) / before.height - (focusY - after.y) / after.height) < 0.02);
    await page.mouse.down();
    await page.mouse.move(x, focusY + 75, { steps: 6 });
    await page.mouse.up();
    assert.equal(await caption.textContent(), 'Projetos');
    await page.mouse.wheel(0, 400);
    await waitScale(false);
    await page.mouse.move(x + 110, y);
    await page.mouse.down();
    await page.mouse.move(x - 100, y, { steps: 6 });
    await page.mouse.up();
  }
  await gallery.getByText('Aprovação', { exact: true }).waitFor();
  await previous.click();
  await gallery.getByText('Projetos', { exact: true }).waitFor();
  await next.click();
  await gallery.getByText('Aprovação', { exact: true }).waitFor();
  await page.keyboard.press('ArrowRight');
  await gallery.getByText('Equipe', { exact: true }).waitFor();
  assert.match(await enlargedCapture.getAttribute('src'), /equipe[^/]*\.webp$/);
  await enlargedCapture.evaluate((image) => image.decode());
  await page.keyboard.press('+');
  await page.keyboard.press('+');
  await waitScale(true);

  await page.keyboard.press('Escape');
  await enlargedCapture.waitFor({ state: 'detached' });
  assert.ok(!(await gallery.isVisible()));
  assert.ok(await open.evaluate((link) => link === document.activeElement));
  assert.equal(await page.getByRole('button', { name: 'Projetos', exact: true }).getAttribute('aria-pressed'), 'true');
  for (let repeat = 0; repeat < 5; repeat += 1) {
    await open.click();
    await waitScale(false);
    await close.click();
    await enlargedCapture.waitFor({ state: 'detached' });
  }
  assert.ok(!requests.some((request) => /cinematic|\.(glb|wasm)$/.test(request)));

  await page.getByRole('button', { name: 'Clientes', exact: true }).click();
  await page.getByRole('link', { name: 'Ampliar tela de Clientes' }).click();
  await gallery.getByText('Clientes', { exact: true }).waitFor();
  assert.match(await enlargedCapture.getAttribute('src'), /clientes[^/]*\.webp$/);
  await enlargedCapture.evaluate((image) => image.decode());
  await close.click();
  await enlargedCapture.waitFor({ state: 'detached' });

  await page.getByRole('tab', { name: 'Projetos' }).press('End');
  const teamTab = page.getByRole('tab', { name: 'Equipe', selected: true });
  await teamTab.waitFor();
  const teamPanel = page.getByRole('tabpanel', { name: 'Equipe' });
  assert.equal(await teamPanel.locator('.sheet .meta').textContent(), 'Equipe');
  assert.equal(await teamPanel.locator('.sheet h4').textContent(), 'Estúdio Horizonte');
  await teamTab.focus();
  await page.keyboard.press('ArrowRight');
  await page.getByRole('tab', { name: 'Projetos', selected: true }).waitFor();
  await page.goto(url + '#calendario');
  await page.getByRole('tab', { name: 'Calendário', selected: true }).waitFor();

  const approve = page.getByRole('button', { name: 'Simular aprovação' });
  await page.getByRole('button', { name: 'v01' }).click();
  assert.ok(await approve.isDisabled());
  await page.getByRole('button', { name: 'v02' }).click();
  await approve.click();
  assert.equal(await page.locator('#review-status').textContent(), 'Aprovado');

  const cloudFaq = page.getByText('Posso usar meus arquivos do Google Drive e do Dropbox?', { exact: true });
  await cloudFaq.click();
  await page.getByText(/Acesse seus arquivos do Google Drive ou do Dropbox.*Biblioteca do projeto.*criar uma aprovação e enviar o link/).waitFor();
  const labels = await page.locator('.feature .sheet .meta').allTextContents();
  assert.deepEqual(labels, ['Projeto', 'Sala de aprovação', 'Cliente recorrente', 'Agenda', 'Financeiro do projeto', 'Biblioteca', 'Equipe']);

  const faq = page.locator('.questions summary').last();
  await faq.click();
  assert.ok(await page.getByRole('link', { name: 'página oficial de planos' }).isVisible());

  const plansPage = page.locator('.plans-page');
  const assertPlanArt = async () => {
    const image = plansPage.locator('.plan-card:visible img');
    assert.match(await image.getAttribute('src'), /\.webp$/);
    await image.scrollIntoViewIfNeeded();
    assert.ok(await image.evaluate(async (photo) => {
      await photo.decode();
      return photo.naturalWidth > 0 && photo.currentSrc.endsWith('.avif');
    }));
  };
  if (mobile) await nav.getByText('Menu', { exact: true }).click();
  await nav.getByRole('link', { name: 'Planos', exact: true }).click();
  await plansPage.getByRole('heading', { name: 'Plano mensal' }).waitFor();
  assert.equal(await plansPage.locator('.plan-card:visible img').getAttribute('fetchpriority'), 'high');
  await assertPlanArt();
  assert.match(page.url(), /\/planos\/$/);
  await plansPage.getByText('Trimestral', { exact: true }).click();
  await plansPage.getByRole('heading', { name: 'Plano trimestral' }).waitFor();
  await assertPlanArt();
  await plansPage.getByText('Anual', { exact: true }).click();
  assert.ok(await plansPage.getByText(/Economize R\$\s*78,90 por ano/).isVisible());
  await assertPlanArt();
  await plansPage.getByText('Equipe', { exact: true }).click();
  await plansPage.getByRole('heading', { name: 'Equipe mensal' }).waitFor();
  await assertPlanArt();
  const addSeat = plansPage.getByRole('button', { name: 'Adicionar uma vaga extra' });
  const removeSeat = plansPage.getByRole('button', { name: 'Remover uma vaga extra' });
  assert.ok(await removeSeat.isDisabled());
  await addSeat.click();
  assert.match(await plansPage.locator('[data-team-price]').textContent(), /R\$\s*128,00/);
  await removeSeat.click();
  assert.match(await plansPage.locator('[data-team-price]').textContent(), /R\$\s*99,00/);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), label + ': overflow em Planos');
  assert.equal(await plansPage.getByRole('link', { name: /Ver no aplicativo/ }).getAttribute('href'), 'https://app.roteiva.com/');
  await plansPage.getByText('Individual', { exact: true }).click();
  await plansPage.getByRole('heading', { name: 'Plano anual' }).waitFor();

  await page.getByRole('navigation', { name: 'Rodapé' }).getByRole('link', { name: 'Blog' }).click();
  await page.getByRole('link', { name: 'Ler o guia' }).click();
  assert.match(page.url(), /blog\/briefing-para-o-set\/$/);
  await page.getByRole('navigation', { name: 'Neste artigo' }).getByRole('link').first().click();
  assert.equal(new URL(page.url()).hash, '#parte-1');
  const checkbox = page.getByRole('checkbox').first();
  await checkbox.check();
  assert.ok(await checkbox.isChecked());
  await page.getByText('Próxima leitura').click();
  assert.match(page.url(), /blog\/ordem-do-dia\/$/);
  await page.getByRole('navigation', { name: 'Rodapé' }).getByRole('link', { name: 'Suporte' }).click();
  await page.getByRole('heading', { name: 'Suporte', level: 1 }).waitFor();
  assert.equal(new URL(page.url()).pathname, '/suporte/');
  assert.equal(await page.getByRole('link', { name: 'Enviar e-mail' }).getAttribute('href'), 'mailto:suporte@roteiva.com');
  assert.equal(await page.getByRole('link', { name: /Conversar no WhatsApp/ }).getAttribute('href'), 'https://wa.me/5521965679366');
  const infoNav = page.getByRole('navigation', { name: 'Informações da Roteiva' });
  await infoNav.getByRole('link', { name: 'Privacidade' }).click();
  await page.getByRole('heading', { name: 'Política de privacidade', level: 1 }).waitFor();
  assert.equal(new URL(page.url()).pathname, '/privacidade/');
  await infoNav.getByRole('link', { name: 'Termos' }).click();
  await page.getByRole('heading', { name: 'Termos de uso', level: 1 }).waitFor();
  assert.equal(new URL(page.url()).pathname, '/termos/');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, [], label + ': erro de JavaScript ou HTTP');
  await page.close();
}

async function checkFallbacks(browser) {
  const noScript = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 320, height: 700 } });
  await noScript.goto(url);
  assert.equal(await noScript.getByRole('link', { name: /Entrar/ }).getAttribute('target'), '_blank');
  assert.match(await noScript.getByRole('link', { name: 'Abrir captura de Projetos' }).getAttribute('href'), /projetos-completo/);
  await noScript.getByText('Menu', { exact: true }).click();
  await noScript.locator('.bar').getByRole('link', { name: 'Plataforma' }).click();
  assert.ok(await noScript.getByRole('heading', { name: 'Seu estúdio, num só lugar.' }).isVisible());
  assert.equal(await noScript.locator('.feature:visible').count(), 7);
  await noScript.close();

  const reduced = await browser.newPage({ reducedMotion: 'reduce' });
  await reduced.goto(url);
  const laptop = reduced.locator('#preview-calendario');
  await laptop.getByRole('link', { name: 'Selecionar notebook de Calendário' }).press('Enter');
  assert.equal(await laptop.getAttribute('data-slot'), '1');
  assert.equal(await laptop.evaluate((element) => element.getAnimations().length), 0);
  await reduced.getByRole('tab', { name: 'Financeiro' }).click();
  assert.equal(await reduced.locator('#financeiro .sheet').evaluate((el) => getComputedStyle(el).animationName), 'none');
  await reduced.close();
}

try {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (await fetch(url).then((response) => response.ok, () => false)) break;
    if (attempt === 59) throw new Error('Preview indisponível');
    await delay(500);
  }

  const failures = [];
  for (const profile of ['mobile', 'desktop']) {
    if (process.env.SITE_AUDIT_BASELINE === 'true') {
      try {
        await lighthouse('https://roteiva.com/', profile, 'baseline-' + profile);
      } catch (error) {
        console.warn('Baseline indisponível:', error.message);
      }
    }
    const name = 'candidate-' + profile;
    const minimum = profile === 'mobile' ? 95 : 98;
    let result = await lighthouse(url, profile, name);
    if (!meetsBudget(result, minimum)) result = await lighthouse(url, profile, name + '-retry');
    if (!meetsBudget(result, minimum)) failures.push(profile);
  }
  const blog = await lighthouse(url + 'blog/', 'mobile', 'candidate-blog');
  if (!meetsBudget(blog, 95)) failures.push('blog');
  const browser = await chromium.launch({ executablePath: chrome, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  try {
    await checkSite(browser, false);
    await checkSite(browser, true);
    await checkFallbacks(browser);
  } finally {
    await browser.close();
  }
  assert.deepEqual(failures, [], 'Páginas abaixo do orçamento de performance ou SEO');
} finally {
  server.kill();
}
