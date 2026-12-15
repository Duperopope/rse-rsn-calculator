'use strict';

const fs = require('fs');
const http = require('http');
const { spawn } = require('child_process');
const puppeteer = require('puppeteer-core');
const axe = require('axe-core');

const PORT = 3100;
const BASE = 'http://127.0.0.1:' + PORT;
let server;
let browser;
const watchdog = setTimeout(() => {
  console.error('\nE2E produit: TIMEOUT global apres 120s');
  try { if (server) server.kill('SIGKILL'); } catch (_) {}
  process.exit(2);
}, 120000);

function assert(condition, message) {
  if (!condition) throw new Error(message);
  console.log('✓ ' + message);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRgb(value) {
  const match = String(value || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null;
}

function luminance(rgb) {
  const values = rgb.map((v) => {
    const n = v / 255;
    return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * values[0] + 0.7152 * values[1] + 0.0722 * values[2];
}

function contrastRatio(foreground, background) {
  const fg = parseRgb(foreground);
  const bg = parseRgb(background);
  if (!fg || !bg) return 0;
  const l1 = luminance(fg);
  const l2 = luminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

async function assertNoHorizontalOverflow(page, label) {
  const layout = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    innerWidth: window.innerWidth
  }));
  assert(layout.scrollWidth <= Math.max(layout.clientWidth, layout.innerWidth) + 2, label);
}

async function assertNoSeriousA11yViolations(page, label) {
  await page.evaluate(axe.source);
  const results = await page.evaluate(async () => window.axe.run(document, {
    runOnly: {
      type: 'tag',
      values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
    }
  }));
  const blocking = results.violations.filter((violation) =>
    violation.impact === 'critical' || violation.impact === 'serious'
  );
  if (blocking.length) {
    const summary = blocking.map((violation) =>
      violation.id + ': ' + violation.nodes.slice(0, 3).map((node) => node.target.join(' ')).join(', ')
    ).join(' | ');
    throw new Error(label + ' — violations Axe: ' + summary);
  }
  console.log('✓ ' + label + ' — Axe serious/critical: 0');
}

function request(pathname, options) {
  options = options || {};
  return new Promise((resolve, reject) => {
    const req = http.request({
      hostname: '127.0.0.1',
      port: PORT,
      path: pathname,
      method: options.method || 'GET',
      headers: options.headers || {}
    }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => resolve({
        status: res.statusCode,
        headers: res.headers,
        body: Buffer.concat(chunks)
      }));
    });
    req.on('error', reject);
    if (options.body) req.write(options.body);
    req.end();
  });
}

async function waitServer() {
  for (let i = 0; i < 50; i++) {
    try {
      const r = await request('/api/health');
      if (r.status === 200) return;
    } catch (_) {}
    await sleep(200);
  }
  throw new Error('Serveur E2E non disponible');
}

function findBrowser() {
  const candidates = [
    process.env.PUPPETEER_EXECUTABLE_PATH,
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser'
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p));
}

async function clickByText(page, selector, needle) {
  return page.evaluate((sel, text) => {
    const el = Array.from(document.querySelectorAll(sel))
      .find((node) => (node.textContent || '').toLowerCase().includes(text.toLowerCase()));
    if (!el) return false;
    el.click();
    return true;
  }, selector, needle);
}

async function main() {
  server = spawn(process.execPath, ['server.js'], {
    env: { ...process.env, PORT: String(PORT), NODE_ENV: 'test' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  server.stderr.on('data', (data) => process.stderr.write('[server] ' + data));
  await waitServer();

  const health = await request('/api/health');
  assert(health.status === 200, 'health endpoint repond 200');
  assert(Boolean(health.headers['content-security-policy']), 'CSP presente');
  assert(!health.headers['content-security-policy'].includes('upgrade-insecure-requests'),
    'ouverture du ZIP en HTTP local sans redirection forcée des ressources vers HTTPS');
  assert(!health.headers['x-powered-by'], 'X-Powered-By absent');

  // The app keeps its CSP; Puppeteer bypasses it only so axe-core can be injected by DevTools.

  const badCors = await request('/api/health', { headers: { Origin: 'https://evil.example' } });
  assert(badCors.status === 403, 'origine CORS externe refusee');

  const sameCors = await request('/api/health', { headers: { Origin: BASE } });
  assert(sameCors.status === 200, 'origine same-host autorisee');

  const badPdfBody = JSON.stringify({ resultat: { nope: true } });
  const badPdf = await request('/api/rapport/pdf', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(badPdfBody) },
    body: badPdfBody
  });
  assert(badPdf.status === 400, 'PDF invalide refuse en 400');

  const unknownApi = await request('/api/cette-route-n-existe-pas');
  assert(unknownApi.status === 404, 'endpoint API inconnu refuse en 404');

  const malformedJson = await request('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Content-Length': '1' },
    body: '{'
  });
  assert(malformedJson.status === 400, 'JSON malforme refuse en 400');

  const oversizedPayload = JSON.stringify({ csv: 'x'.repeat(2 * 1024 * 1024 + 4096) });
  const oversized = await request('/api/analyze', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(oversizedPayload)
    },
    body: oversizedPayload
  });
  assert(oversized.status === 413, 'payload JSON au-dela de la limite refuse en 413');

  // Détecter aussi les échecs renvoyés dans une réponse HTTP 200.
  for (const [route, minimum] of [['',56], ['/cas-reels',25], ['/limites',21],
    ['/robustesse',29], ['/avance',18], ['/multi-semaines',18]]) {
    const report = await request('/api/qa' + route);
    const { resume } = JSON.parse(report.body);
    assert(report.status === 200 && resume.total >= minimum && resume.ok === resume.total,
      '/api/qa' + route + ' — ' + resume.ok + '/' + resume.total);
  }
  async function analyse(body) {
    const data = JSON.stringify(body);
    const response = await request('/api/analyze', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: data
    });
    return { status: response.status, data: JSON.parse(response.body) };
  }
  const csv = '2026-03-10;04:00;09:00;T\n2026-03-10;09:00;10:30;P\n2026-03-10;10:30;20:00;T';
  for (const [reprise, minutes] of [['04:00',480], ['01:00',300], ['07:00',480]]) {
    const { data, status } = await analyse({ csv: csv + '\n2026-03-11;' + reprise + ';08:00;C' });
    const alerts = data.infractions.filter(i => /Repos journalier insuffisant/.test(i.regle));
    assert(status === 200 && alerts.length === 1 && alerts[0].repos_continu_min === minutes &&
      Number(data.details_jours[0].repos_estime_h) === minutes / 60,
      'une seule alerte et repos continu de ' + minutes + ' min pour une reprise à ' + reprise);
  }
  const duo = await analyse({ csv, equipage: 'double' });
  assert(duo.data.details_jours[0].repos_continu_min === 840, 'fenêtre de 30 h pour le double équipage');
  const night = await analyse({ csv: '2026-03-10;21:00;00:30;C\n2026-03-10;00:30;01:30;P\n2026-03-10;01:30;04:00;C' });
  assert(night.data.details_jours[0].repos_continu_min === 1020, 'repos continu après minuit');
  for (const invalid of ['2026-02-30;06:00;07:00;C', '2026-03-10;25:01;07:00;T',
    '2026-03-10;07:00;07:00;C', 'date;debut;fin;type', csv + '\nligne invalide']) {
    assert((await analyse({ csv: invalid })).status === 400, 'CSV invalide sans score trompeur');
  }
  assert((await analyse({ csv, csv2: 'invalide', equipage: 'double' })).status === 400,
    'second CSV invalide signalé');
  const browserPath = findBrowser();
  assert(Boolean(browserPath), 'navigateur Chrome/Chromium disponible pour E2E');

  browser = await puppeteer.launch({
    executablePath: browserPath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setBypassCSP(true);
  const runtimeErrors = [];
  page.on('pageerror', (err) => runtimeErrors.push('pageerror: ' + err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') runtimeErrors.push('console: ' + msg.text());
  });

  await page.evaluateOnNewDocument(() => {
    try {
      localStorage.setItem('rse_onboarding_done', 'true');
      if (!localStorage.getItem('rse_theme_choice')) {
        localStorage.setItem('rse_theme_choice', 'dark');
      }
    } catch (_) {
      // about:blank and opaque documents may deny storage before navigation.
    }
  });

  await page.setViewport({ width: 375, height: 812, isMobile: true, hasTouch: true });
  await page.goto(BASE, { waitUntil: 'networkidle0', timeout: 30000 });

  assert(await page.$('[data-tour="header"]'), 'header visible sur mobile');
  assert((await page.title()).includes('FIMO Check'), 'titre de page FIMO Check');

  const darkThemeColors = await page.evaluate(() => {
    const style = getComputedStyle(document.body);
    return { color: style.color, background: style.backgroundColor };
  });
  assert(contrastRatio(darkThemeColors.color, darkThemeColors.background) >= 4.5, 'contraste texte principal dark >= 4.5:1');

  const paramsButton = await page.$('button[aria-label="Modifier les paramètres"]');
  assert(Boolean(paramsButton), 'panneau parametres accessible');
  await paramsButton.click();
  await page.waitForSelector('#pays-reglementation');

  const layout = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    countryOptions: document.querySelectorAll('#pays-reglementation option').length,
    hasServiceLabel: Boolean(document.querySelector('label[for="type-service"]')),
    hasCountryLabel: Boolean(document.querySelector('label[for="pays-reglementation"]'))
  }));
  assert(layout.scrollWidth <= layout.innerWidth + 2, 'aucun debordement horizontal mobile initial');
  assert(layout.countryOptions >= 29, '29 pays accessibles dans le selecteur');
  assert(layout.hasServiceLabel && layout.hasCountryLabel, 'selecteurs associes a leurs labels');
  await assertNoSeriousA11yViolations(page, 'accessibilite ecran de saisie mobile');

  const templateClicked = await clickByText(page, 'button', 'Journée type');
  assert(templateClicked, 'template Journée type cliquable');
  await page.waitForFunction(() => {
    const selectedTemplate = Array.from(document.querySelectorAll('[data-tour="templates"] button'))
      .some((button) => button.getAttribute('aria-pressed') === 'true');
    const rows = document.querySelectorAll('[data-activite-index]').length;
    const timeInputs = document.querySelectorAll('input[type="time"]').length;
    return selectedTemplate && (rows >= 2 || timeInputs >= 2);
  }, { timeout: 5000 });
  assert(true, 'template applique et activites chargees');

  const formTargets = await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('[data-activite-index]'));
    const buttons = Array.from(document.querySelectorAll('[data-tour="templates"] button'));
    return {
      rows: rows.length,
      templateHeights: buttons.map((b) => b.getBoundingClientRect().height)
    };
  });
  assert(formTargets.rows >= 2, 'activites du template presentes dans le formulaire');
  assert(formTargets.templateHeights.every((h) => h >= 44), 'cibles tactiles des templates >= 44px');

  const beforeReplacement = await page.evaluate(() => JSON.parse(localStorage.getItem('rse_jours')));
  assert(await clickByText(page, '[data-tour="templates"] button', 'Journée longue'), 'autre modèle applicable aux horaires existants');
  await page.waitForFunction(() => document.querySelector('input[type="time"]').value === '05:00');
  assert(await clickByText(page, '[role="status"] button', 'Annuler'), 'remplacement des horaires annulable');
  await page.waitForFunction(expected => localStorage.getItem('rse_jours') === expected, {}, JSON.stringify(beforeReplacement));
  const restoredTimes = await page.$$eval('input[type="time"]', nodes => nodes.map(node => node.value));
  const originalTimes = beforeReplacement[0].activites.flatMap(activity => [activity.debut, activity.fin]);
  assert(JSON.stringify(restoredTimes) === JSON.stringify(originalTimes), 'annulation restitue tous les horaires visibles et sauvegardés');

  await page.waitForFunction(() => {
    const b = document.querySelector('button[aria-label="Analyser la conformité"]');
    return b && !b.disabled;
  }, { timeout: 15000 });
  await page.click('button[aria-label="Analyser la conformité"]');

  await page.waitForFunction(() => document.body.innerText.includes('Score FIMO'), { timeout: 30000 });
  assert(true, 'analyse UI terminee et score affiche');

  const resultState = await page.evaluate(() => ({
    session: sessionStorage.getItem('fimo_resultat'),
    selectedResults: Array.from(document.querySelectorAll('[role="tab"]'))
      .some((el) => el.textContent.includes('Résultats') && el.getAttribute('aria-selected') === 'true'),
    historyCount: (() => {
      try { return JSON.parse(localStorage.getItem('rse_rsn_historique') || '[]').length; }
      catch (_) { return -1; }
    })()
  }));
  assert(Boolean(resultState.session), 'resultat persiste en session');
  assert(resultState.selectedResults, 'onglet Résultats selectionne apres analyse');
  assert(resultState.historyCount >= 1, 'analyse ajoutee a historique');
  const exactDurations = await page.evaluate(() => {
    const report = JSON.parse(sessionStorage.getItem('fimo_resultat'));
    function display(label) {
      const node = Array.from(document.querySelectorAll('#resultats span')).find(span => span.textContent === label);
      return node?.nextElementSibling?.textContent;
    }
    return { day: report.details_jours[0], stats: report.statistiques,
      driving: display('Conduite totale'), breaks: display('Pauses'),
      averageDriving: display('Moy. conduite/jour'), averageWork: display('Moy. travail/jour') };
  });
  assert(exactDurations.day.conduite_min === 450 && exactDurations.day.pause_min === 45 &&
    exactDurations.stats.conduite_totale_min === 450 && exactDurations.stats.pause_totale_min === 45,
    'journée type conserve 450 minutes de conduite et 45 minutes de pause dans le bilan');
  assert(exactDurations.driving === '7 h 30' && exactDurations.breaks === '45 min' &&
    exactDurations.averageDriving === '7 h 30' && exactDurations.averageWork === '8 h',
    'bilan et moyennes affichent les minutes exactes de la journée type');

  await page.focus('[role="tab"][aria-selected="true"]');
  await page.keyboard.press('ArrowLeft');
  assert(await page.evaluate(() => document.activeElement.textContent.trim() === 'Saisie' && document.activeElement.getAttribute('aria-selected') === 'true'), 'fleche gauche active et focalise Saisie');
  await page.keyboard.press('End');
  assert(await page.evaluate(() => document.activeElement.textContent.trim() === 'Résultats' && document.activeElement.getAttribute('aria-selected') === 'true'), 'Fin active et focalise Résultats');


  const pdfProbe = await page.evaluate(async () => {
    const resultat = JSON.parse(sessionStorage.getItem('fimo_resultat'));
    const response = await fetch('/api/rapport/pdf', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resultat, options: {} })
    });
    const buffer = new Uint8Array(await response.arrayBuffer());
    return {
      status: response.status,
      type: response.headers.get('content-type'),
      magic: String.fromCharCode(...buffer.slice(0, 5)),
      size: buffer.length
    };
  });
  assert(pdfProbe.status === 200, 'endpoint PDF repond 200 avec un vrai resultat');
  assert((pdfProbe.type || '').includes('application/pdf'), 'PDF retourne le bon Content-Type');
  assert(pdfProbe.magic === '%PDF-', 'PDF binaire valide');
  assert(pdfProbe.size > 1000, 'PDF non vide');
  await sleep(650);
  await assertNoSeriousA11yViolations(page, 'accessibilite ecran de resultats mobile');

  const scoreSelector = '[role="button"][aria-label="Afficher ou masquer le détail du résultat"]';
  const scoreEl = await page.$(scoreSelector);
  assert(Boolean(scoreEl), 'score detail accessible comme controle clavier');
  const beforeExpanded = await page.$eval(scoreSelector, (el) => el.getAttribute('aria-expanded'));
  await scoreEl.focus();
  await page.keyboard.press('Enter');
  const afterExpanded = await page.$eval(scoreSelector, (el) => el.getAttribute('aria-expanded'));
  assert(beforeExpanded !== afterExpanded, 'score detail basculable au clavier');

  const themeButton = await page.$('button[aria-label="Mode clair"]');
  assert(Boolean(themeButton), 'toggle theme expose un nom accessible');
  await themeButton.click();
  await page.waitForFunction(() => document.documentElement.getAttribute('data-theme') === 'light');
  assert(true, 'theme clair applique et observable');
  const lightThemeColors = await page.evaluate(() => {
    const style = getComputedStyle(document.body);
    return { color: style.color, background: style.backgroundColor };
  });
  assert(contrastRatio(lightThemeColors.color, lightThemeColors.background) >= 4.5, 'contraste texte principal light >= 4.5:1');

  const historyClicked = await page.evaluate(() => {
    const candidates = Array.from(document.querySelectorAll('button'));
    const button = candidates.find((b) => (b.getAttribute('aria-label') || '').startsWith('Historique'));
    if (!button) return false;
    button.focus();
    button.click();
    return true;
  });
  assert(historyClicked, 'historique ouvrable sur mobile');
  await page.waitForSelector('[role="dialog"][aria-label="Historique des analyses"]', { timeout: 5000 });
  assert(true, 'historique expose comme dialogue modal');
  assert(await page.evaluate(() => Boolean(document.activeElement.closest('[role="dialog"]'))), 'focus dans historique a ouverture');
  await page.keyboard.down('Shift');
  await page.keyboard.press('Tab');
  await page.keyboard.up('Shift');
  assert(await page.evaluate(() => Boolean(document.activeElement.closest('[role="dialog"]'))), 'Maj Tab reste dans historique');
  await page.keyboard.press('Tab');
  assert(await page.evaluate(() => document.activeElement.getAttribute('aria-label') === "Fermer l'historique"), 'Tab revient au premier controle historique');

  await page.keyboard.press('Escape');
  await sleep(100);
  assert(await page.evaluate(() => (document.activeElement.getAttribute('aria-label') || '').startsWith('Historique')), 'focus rendu au declencheur historique');

  const mobileAfter = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth
  }));
  assert(mobileAfter.scrollWidth <= mobileAfter.innerWidth + 2, 'aucun debordement horizontal mobile apres resultat');

  const responsiveMatrix = [
    { width: 320, height: 568, mobile: true, touch: true, label: '320x568' },
    { width: 375, height: 812, mobile: true, touch: true, label: '375x812' },
    { width: 430, height: 932, mobile: true, touch: true, label: '430x932' },
    { width: 768, height: 1024, mobile: false, touch: true, label: '768x1024' },
    { width: 1024, height: 768, mobile: false, touch: false, label: '1024x768 paysage' },
    { width: 1440, height: 900, mobile: false, touch: false, label: '1440x900' },
    { width: 1920, height: 1080, mobile: false, touch: false, label: '1920x1080' }
  ];

  for (const viewport of responsiveMatrix) {
    await page.setViewport({
      width: viewport.width,
      height: viewport.height,
      isMobile: viewport.mobile,
      hasTouch: viewport.touch
    });
    await sleep(100);
    await assertNoHorizontalOverflow(page, 'aucun debordement horizontal ' + viewport.label);
  }

  await page.setViewport({ width: 1280, height: 900, isMobile: false, hasTouch: false });
  await page.reload({ waitUntil: 'networkidle0' });
  const desktop = await page.evaluate(() => ({
    theme: document.documentElement.getAttribute('data-theme'),
    hasDesktopAnalyze: Array.from(document.querySelectorAll('button'))
      .some((b) => b.textContent.includes('Analyser la conformité'))
  }));
  await assertNoHorizontalOverflow(page, 'aucun debordement horizontal desktop apres reload');
  assert(desktop.theme === 'light', 'theme persiste apres reload');
  assert(desktop.hasDesktopAnalyze, 'action Analyser disponible sur desktop');
  await assertNoSeriousA11yViolations(page, 'accessibilite desktop');

  const helpOpened = await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('button[aria-label="Aide"]'));
    const visible = buttons.find((button) => {
      const rect = button.getBoundingClientRect();
      const style = getComputedStyle(button);
      return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none';
    });
    if (!visible) return false;
    visible.click();
    return true;
  });
  assert(helpOpened, 'guide interactif ouvrable');
  await page.waitForFunction(
    () => {
      const floater = document.querySelector('.react-joyride__floater');
      // Text enters the DOM before Joyride finishes positioning and fading in.
      // Audit the visible dialog after the transition, including its real contrast.
      return floater && floater.innerText.includes('Bienvenue sur FIMO Check') &&
        getComputedStyle(floater).opacity === '1' &&
        floater.getBoundingClientRect().width > 0 &&
        floater.getAnimations({ subtree: true }).every(animation => animation.playState === 'finished');
    },
    { timeout: 5000 }
  );
  assert(true, 'premiere etape du guide visible');
  await assertNoSeriousA11yViolations(page, 'accessibilite du guide interactif');
  for (let step = 0; step < 4; step++) {
    await page.waitForFunction(index => {
      const dialog = document.querySelector('#react-joyride-step-' + index);
      return dialog && getComputedStyle(dialog).opacity === '1' &&
        dialog.getAnimations({ subtree: true }).every(animation => animation.playState === 'finished');
    }, { timeout: 5000 }, step);
    const primary = await page.$('#react-joyride-step-' + step + ' [data-testid="button-primary"]');
    const text = await primary.evaluate(button => button.textContent);
    assert(text.includes(step < 3 ? 'Suivant (' + (step + 1) + ' sur 4)' : "C'est parti"), 'guide traduit etape ' + (step + 1));
    await assertNoSeriousA11yViolations(page, 'accessibilite guide etape ' + (step + 1));
    if (step < 3) {
      await primary.focus();
      await page.keyboard.press('Enter');
    }
  }

  await page.focus('[data-testid="button-primary"]');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => !document.querySelector('.react-joyride__floater'));
  assert(true, 'guide termine au clavier');
  await sleep(150);
  await page.evaluate(() => Array.from(document.querySelectorAll('button[aria-label="Aide"]')).find(button => button.getBoundingClientRect().width > 0 && getComputedStyle(button).visibility !== 'hidden').click());
  await page.waitForFunction(() => document.querySelector('#react-joyride-step-0') && getComputedStyle(document.querySelector('#react-joyride-step-0')).opacity === '1', {timeout: 5000});
  assert(true, 'guide rouvert a la premiere etape apres fin');
  await page.keyboard.press('Escape');
  await page.waitForFunction(
    () => !document.querySelector('.react-joyride__floater'),
    { timeout: 5000 }
  );
  assert(true, 'guide interactif fermable avec Echap');

  const corruptedPage = await browser.newPage();
  await corruptedPage.evaluateOnNewDocument(() => {
    try {
      localStorage.setItem('rse_onboarding_done', 'true');
      localStorage.setItem('rse_jours', '{invalide');
      localStorage.setItem('rse_jours2', 'pas-du-json');
    } catch (_) {}
  });
  await corruptedPage.setViewport({ width: 375, height: 812, isMobile: true, hasTouch: true });
  await corruptedPage.goto(BASE, { waitUntil: 'networkidle0', timeout: 30000 });
  assert(Boolean(await corruptedPage.$('[data-tour="header"]')), 'stockage local corrompu ne bloque pas le chargement');
  await corruptedPage.close();

  // A separate browser context proves the first install, without warm HTTP caches.
  const offlineContext = await browser.createBrowserContext();
  const offlinePage = await offlineContext.newPage();
  await offlinePage.goto(BASE + '/api/health');
  await offlinePage.evaluate(async () => {
    await caches.open('another-application');
    const old = await caches.open('fimo-check-obsolete-test');
    await old.put('/obsolete.js', new Response('old'));
  });
  await offlinePage.goto(BASE, { waitUntil: 'networkidle0' });
  const firstVisit = await offlinePage.evaluate(() => ({
    theme: document.documentElement.dataset.theme,
    hasTour: Boolean(document.querySelector('.react-joyride__floater')),
    hasInput: Boolean(document.querySelector('[data-tour="input"]')),
    preference: localStorage.getItem('rse_theme_choice')
  }));
  assert(firstVisit.theme === 'light' && !firstVisit.preference, 'première visite adopte le thème clair sans préférence préexistante');
  assert(!firstVisit.hasTour && firstVisit.hasInput, 'première visite ouvre directement la saisie sans guide bloquant');
  await offlinePage.evaluate(() => navigator.serviceWorker.ready);
  await offlinePage.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  const installed = await offlinePage.evaluate(async () => {
    const names = await caches.keys();
    const active = names.find(name => name.startsWith('fimo-check-'));
    const cache = await caches.open(active);
    const paths = (await cache.keys()).map(request => new URL(request.url).pathname);
    return { names, paths };
  });
  assert(installed.names.includes('another-application'), 'activation preserve les caches etrangers');
  assert(!installed.names.includes('fimo-check-obsolete-test'), 'activation retire seulement les anciens caches FIMO');
  assert(installed.paths.some(path => path.endsWith('.js')) && installed.paths.some(path => path.endsWith('.css')), 'premiere installation precache les fichiers Vite');
  assert(!installed.paths.some(path => path.startsWith('/api/')), 'aucune API dans le cache');
  assert(installed.paths.includes('/manrope.woff2') && installed.paths.includes('/route.webp'), 'police Manrope et illustration de route précachées dès la première visite');
  const networkSession = await offlinePage.createCDPSession();
  await networkSession.send('Network.clearBrowserCache');
  await offlinePage.setCacheEnabled(false);
  await offlinePage.setOfflineMode(true);
  await offlinePage.reload({ waitUntil: 'domcontentloaded', timeout: 15000 });
  await offlinePage.waitForSelector('[data-tour="header"]', { timeout: 10000 });
  assert(true, 'premier chargement hors ligne fonctionne sans cache HTTP');
  const offlineAssets = await offlinePage.evaluate(async () => {
    const face = new FontFace('FimoOfflineProbe', 'url(/manrope.woff2)');
    await face.load();
    const illustration = new Image();
    illustration.src = '/route.webp';
    await illustration.decode();
    await document.fonts.ready;
    return { font: face.status, fontApplied: getComputedStyle(document.body).fontFamily.includes('Manrope'),
      imageWidth: illustration.naturalWidth, imageHeight: illustration.naturalHeight };
  });
  assert(offlineAssets.font === 'loaded' && offlineAssets.fontApplied && offlineAssets.imageWidth > 0 && offlineAssets.imageHeight > 0,
    'Manrope et illustration décodées hors ligne après suppression du cache HTTP');

  const apiUnavailable = await offlinePage.evaluate(async () => {
    try { await fetch('/api/health'); return false; } catch { return true; }
  });
  assert(apiUnavailable, 'API indisponible hors ligne sans reponse mise en cache');
  await offlineContext.close();

  await browser.close();
  browser = null;

  const significantErrors = runtimeErrors.filter((msg) =>
    !msg.includes('Failed to load resource') &&
    !msg.includes('favicon')
  );
  assert(significantErrors.length === 0, 'aucune erreur runtime navigateur: ' + significantErrors.join(' | '));

  console.log('\nE2E produit: OK');
}

main()
  .catch((err) => {
    console.error('\nE2E produit: ECHEC');
    console.error(err && err.stack ? err.stack : err);
    process.exitCode = 1;
  })
  .finally(async () => {
    clearTimeout(watchdog);
    if (browser) {
      try { await browser.close(); } catch (_) {}
      browser = null;
    }
    if (server) {
      try { server.kill('SIGTERM'); } catch (_) {}
      server = null;
    }
  });
