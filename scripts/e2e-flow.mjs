/**
 * End-to-end check of the full Marathi flow on a phone-sized screen:
 * first launch → data import → daily setup → chart explanation → options payoff → backtest result.
 * Also checks: no horizontal page scroll, no raw {placeholders}, Devanagari on every screen,
 * and no console errors. Screenshots go to ./screenshots.
 *
 * Usage: npm run build && npm run e2e
 */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const PORT = 4179;
const BASE = `http://localhost:${PORT}/`;
const OUT = 'screenshots';
mkdirSync(OUT, { recursive: true });

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', detached: true });
const stopServer = () => {
  try {
    process.kill(-server.pid);
  } catch {
    /* already gone */
  }
};
await new Promise((res, rej) => {
  server.stdout.on('data', (d) => d.toString().includes('Local') && res());
  server.on('exit', (c) => rej(new Error(`preview exited ${c}`)));
  setTimeout(() => rej(new Error('preview timeout')), 20000);
});

const failures = [];
const check = (cond, msg) => {
  if (!cond) failures.push(msg);
  console.log(`${cond ? '✓' : '✗'} ${msg}`);
};

const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'en-US', timezoneId: 'America/New_York', acceptDownloads: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
const consoleErrors = [];
page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
page.on('pageerror', (e) => consoleErrors.push(String(e)));

async function audit(name) {
  await page.waitForTimeout(250);
  const r = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    text: document.body.innerText,
  }));
  check(r.overflow <= 1, `${name}: no horizontal page scroll (overflow ${r.overflow}px)`);
  check(/[ऀ-ॿ]/.test(r.text), `${name}: Marathi (Devanagari) text visible`);
  check(!/\{[a-z]+(:[a-z]+)?\}/i.test(r.text), `${name}: no raw {placeholders}`);
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
  return r.text;
}

// Published NSE daily data: the real file only exists on GitHub Pages, so serve a small fictional one here.
function fakeEod() {
  const ist = (ms) => new Date(ms + 5.5 * 3600000);
  let t = Date.now();
  const p = ist(t);
  if (p.getUTCHours() * 60 + p.getUTCMinutes() < 15 * 60 + 30) t -= 86400000;
  const days = [];
  while (days.length < 70) {
    const d = ist(t);
    if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6) days.unshift(d.toISOString().slice(0, 10));
    t -= 86400000;
  }
  const series = (base, drift) => days.map((d, i) => {
    const c = +(base + drift * i + Math.sin(i / 3) * base * 0.01).toFixed(2);
    const o = +(c - drift * 0.6).toFixed(2);
    return [d, o, +(Math.max(o, c) * 1.006).toFixed(2), +(Math.min(o, c) * 0.994).toFixed(2), c, 100000 + i * 500];
  });
  const last = series(500, 2);
  last[last.length - 1][4] = +(last[last.length - 2][2] * 1.02).toFixed(2); // close above the 20-day High
  last[last.length - 1][2] = +(last[last.length - 1][4] * 1.003).toFixed(2);
  last[last.length - 1][5] = 400000;
  // the index closes clearly above its 20-day average, so buy ideas are allowed today
  const idx = series(25000, 20);
  idx[idx.length - 1][4] = +(idx[idx.length - 1][4] * 1.03).toFixed(2);
  idx[idx.length - 1][2] = +(idx[idx.length - 1][4] * 1.002).toFixed(2);
  return {
    v: 1, updatedAt: Date.now() - 3600000, checkedThrough: days[days.length - 1], holidays: [],
    days: days.map((date) => ({ date, source: 'NSE' })),
    equities: { KONKANSTEEL: last, MALWAFOODS: series(800, -1.5) },
    indices: { 'DEMO 50': idx },
  };
}
await ctx.route('**/data/eod.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(fakeEod()) }));

// 1. First launch: onboarding in Marathi by default (browser locale is English on purpose)
await page.goto(BASE);
await page.getByText('नमस्कार! मराठीतून शेअर बाजार शिकूया').waitFor();
check((await page.getAttribute('html', 'lang')) === 'mr-IN', 'first launch: html lang is mr-IN');
await audit('01-onboarding');
for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'पुढे' }).click();
await page.getByText('मी हे वाचले आणि समजले.').click();
await audit('02-onboarding-start');
await page.getByRole('button', { name: 'माझा स्वतःचा डेटा आयात करा' }).click();

// 2. Data import: a broken CSV first (validation message), then the sample ZIP
await page.getByRole('heading', { name: 'डेटा आयात' }).waitFor();
await page.setInputFiles('[data-testid=file-input]', { name: 'TUTA_day.csv', mimeType: 'text/csv', buffer: Buffer.from('Date,Open,Close\n2026-12-01,1,2\n') });
await page.getByText(/आवश्यक Column सापडले नाहीत: high, low/).waitFor();
await audit('03-import-error');
const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'नमुना ZIP डाउनलोड करा' }).click()]);
const zipPath = `${OUT}/namuna-data.zip`;
await download.saveAs(zipPath);
await page.setInputFiles('[data-testid=file-input]', zipPath);
await page.getByText(/नोंदी यशस्वीपणे आयात झाल्या/).first().waitFor();
const importText = await audit('04-import-ok');
check(importText.includes('SAHYADRI') && importText.includes('DEMONIFTY'), 'import: symbols preserved as supplied');
check(/\d{1,2} [ऀ-ॿ]+ \d{4}/.test(importText), 'import: dates shown in Marathi month names with familiar digits');

// 3. Daily setups
await page.goto(`${BASE}#/setups`);
await page.getByRole('heading', { name: 'आजचे Setups' }).waitFor();
const setupsText = await audit('05-setups');
check(setupsText.includes('सध्या फक्त दिवसअखेरचा (EOD) डेटा आहे. Intraday Setup पडताळण्यासाठी 15 मिनिटांच्या Candles आयात करा.'), 'setups: EOD-only message for DECCANTECH');

// 4. Chart explanation on the intraday breakout
await page.goto(`${BASE}#/setups/${encodeURIComponent('pdhBreakout|SAHYADRI')}`);
await page.getByRole('heading', { name: 'हा चार्ट काय सांगतो' }).waitFor();
const svg = page.locator('figure.chart svg').first();
await svg.scrollIntoViewIfNeeded();
await page.waitForTimeout(500); // let the chart measure its width
const box = await svg.boundingBox();
await page.touchscreen.tap(box.x + box.width * 0.7, box.y + box.height * 0.4);
await page.locator('.chart-tip').waitFor();
const detail = await audit('06-setup-chart');
check(/कालचा High ₹[\d,.]+ होता\. आज 09:45 ची 15 मिनिटांची Candle ₹[\d,.]+ वर बंद झाली/.test(detail), 'setup: why-matched sentence follows the writing standard');
check(detail.includes('खात्री देणाऱ्या अटी') && detail.includes('हा Setup कधी रद्द होईल'), 'setup: confirmations and invalidation shown');
const tip = await page.locator('.chart-tip').innerText();
check(/Open[\s\S]*High[\s\S]*Low[\s\S]*Close[\s\S]*Volume/.test(tip) && /[ऀ-ॿ]/.test(tip), 'chart tooltip: English series labels + Marathi sentence');
const tipBox = await page.locator('.chart-tip').boundingBox();
check(tipBox.x >= 0 && tipBox.x + tipBox.width <= 390, 'chart tooltip: fits inside the phone width');

// 5. Options payoff from the options setup
await page.goto(`${BASE}#/setups/${encodeURIComponent('optSpread|DEMONIFTY')}`);
await page.getByRole('link', { name: 'Options Lab मध्ये Payoff पाहा' }).click();
await page.getByRole('heading', { name: 'या Payoff चा अर्थ' }).waitFor();
const psvg = page.locator('figure.chart svg').first();
await psvg.scrollIntoViewIfNeeded();
await page.waitForTimeout(500);
const pbox = await psvg.boundingBox();
await page.touchscreen.tap(pbox.x + pbox.width * 0.6, pbox.y + pbox.height * 0.5);
await page.locator('.chart-tip').waitFor();
const lab = await audit('07-options-payoff');
check(lab.includes('कमाल तोटा') && lab.includes('Breakeven') && lab.includes('Greeks'), 'options lab: payoff summary, Breakeven and Greeks');
// Hypothetical example when opened without a setup
await page.goto(`${BASE}#/options`);
await page.getByText(/हे काल्पनिक उदाहरण आहे/).waitFor();
await audit('08-options-hypothetical');

// 6. Backtest result
await page.goto(`${BASE}#/backtest?strategy=tpl-breakout20&ds=${encodeURIComponent('DECCANTECH|1d')}`);
await page.getByTestId('bt-result').waitFor();
const bt = await audit('09-backtest');
check(/या Backtest मध्ये \d+ व्यवहार झाले\. शुल्क आणि Slippage वजा केल्यानंतरचा निकाल खाली दिला आहे\./.test(bt) || bt.includes('एकही व्यवहार झाला नाही'), 'backtest: Marathi summary sentence');

// Extra screens: lesson with quiz, glossary search, journal from setup
await page.goto(`${BASE}#/learn/i1-breakout`);
await page.getByRole('heading', { name: 'समजले का? सराव प्रश्न' }).waitFor();
await page.locator('.question').first().locator('.option').nth(0).click();
await page.locator('.answer').first().waitFor();
const lesson = await audit('10-lesson-quiz');
check(lesson.includes('नवीन शब्द'), 'lesson: new terms explained on first appearance');
await page.goto(`${BASE}#/glossary?q=तोटा`);
const g = await audit('11-glossary');
check(g.includes('Stop Loss'), 'glossary: Marathi search finds Stop Loss');
await page.goto(`${BASE}#/setups/${encodeURIComponent('pdhBreakout|SAHYADRI')}`);
await page.getByRole('link', { name: 'Paper Trading Journal मध्ये नोंदवा' }).click();
check(await page.getByRole('button', { name: 'जतन करा' }).isDisabled(), 'journal: save waits for the 5-question checklist');
for (const box of await page.locator('.checklist input[type=checkbox]').all()) await box.check();
await page.getByRole('button', { name: 'जतन करा' }).click();
await page.getByText('उघडे व्यवहार (1)').waitFor();
await audit('12-journal');

// Published NSE daily data on Home and Settings
await page.goto(`${BASE}#/`);
await page.locator('.eod-card').waitFor();
const eodHome = await audit('15-home-nse-data');
check(/पर्यंतचा दैनिक डेटा: NIFTY 50 आणि NIFTY Next 50 मधील 2 शेअर्स/.test(eodHome), 'nse data: Home shows the data date and stock count in Marathi');
await page.goto(`${BASE}#/setups`);
const eodSetups = await page.evaluate(() => document.body.innerText);
check(eodSetups.includes('KONKANSTEEL') && !/KONKANSTEEL[^\n]*15 मिनिट/.test(eodSetups), 'nse data: daily setups run on published stocks');
await page.goto(`${BASE}#/settings`);
const eodSet = await audit('16-settings-nse-data');
check(eodSet.includes('NSE चा दैनिक डेटा आपोआप आणा') && eodSet.includes('हक्क NSE आणि BSE कडे'), 'nse data: Settings switch and terms note');

// Practical flow: आज → सराव सुरू करा → सराव page, chart practice, position size
await page.goto(`${BASE}#/`);
await page.locator('.pick').first().waitFor();
const today = await audit('17-today');
check(/Entry ₹[\d,.]+ · Stop Loss ₹[\d,.]+ · Target ₹[\d,.]+/.test(today) && /\d+ शेअर्स · लागणारी रक्कम ₹/.test(today), 'today: ideas show levels and a quantity sized to capital');
check(today.includes('नफ्याची खात्री नाही') && today.includes('बाजाराचा मूड'), 'today: honest note and market mood');
await page.getByRole('button', { name: 'सराव सुरू करा' }).first().click();
await page.getByText('सराव चालू आहे').first().waitFor();
check(await page.locator('.tabbar a').count() === 4, 'nav: four tabs');
await page.locator('.tabbar a', { hasText: 'सराव' }).click();
await page.getByRole('heading', { name: 'तुमचा मार्ग' }).waitFor();
const prText = await audit('18-practice');
check(prText.includes('आपोआप: Stop Loss किंवा Target लागला की बंद होईल') && prText.includes('किमान 30 सराव व्यवहार'), 'practice: auto-tracked trade and readiness checks');
await page.goto(`${BASE}#/drill`);
await page.getByRole('button', { name: 'व्यवहार घेईन' }).click();
await page.getByRole('button', { name: 'पुढचा चार्ट' }).waitFor();
const drillText = await audit('19-drill');
check(/R (नफा|तोटा)|दोन्ही लागले नाहीत/.test(drillText) && drillText.includes('तुमचा निकाल'), 'drill: decision then the real outcome');
check(drillText.includes('का? प्रयोगशाळेच्या 3 अटी त्या दिवशी') && /[✓✕] (Volume|शेअर|बाजार|RSI)/.test(drillText), 'drill: explains why with the Lab conditions');
await page.goto(`${BASE}#/size`);
const sizeInputs = page.locator('input[type=number]');
await sizeInputs.nth(2).fill('500');
await sizeInputs.nth(3).fill('490');
await page.locator('.size-result .big').waitFor();
const sizeText = await audit('20-size');
check(sizeText.includes('100 शेअर्स घ्या'), 'size: ₹1,00,000 capital, 1% risk, ₹10 stop → 100 shares');
await page.goto(`${BASE}#/more`);
const moreText = await audit('21-more');
check(moreText.includes('प्रगत (जास्त धोका)') && moreText.includes('10 पैकी 9'), 'more: Options under Advanced with the risk note');

// Setup proof, Relative Strength, weekly review
await page.goto(`${BASE}#/`);
await page.locator('.pick').first().waitFor();
const tText = await page.evaluate(() => document.body.innerText);
check(tText.includes('सर्वात मजबूत शेअर्स (3 महिने)') && /NIFTY पेक्षा [\d.]+% (मजबूत|कमकुवत)/.test(tText), 'today: Relative Strength list and chips');
await page.goto(`${BASE}#/proof`);
await page.locator('.proof').first().waitFor();
const proofText = await audit('22-proof');
check(/शेअर्स, \d+ व्यवहार, यश/.test(proofText) && proofText.includes('Brokerage, शुल्क आणि Slippage वजा केले'), 'proof: each setup tested on past data after costs');
await page.goto(`${BASE}#/journal`);
await page.getByRole('heading', { name: 'आठवड्याचा आढावा' }).waitFor();
const rvText = await audit('23-review');
check(rvText.includes('पुढच्या आठवड्यात यावर लक्ष द्या'), 'practice: weekly review with a focus for next week');

// Earning tools: Lab, tested ideas, risk guard, month report and backup
await page.goto(`${BASE}#/lab`);
await page.getByRole('heading', { name: 'Short Sell: 20 दिवसांचा Low तोडला की' }).waitFor({ timeout: 60000 });
const labText = await audit('28-lab');
check(/\d+ बदल तपासले/.test(labText) && labText.includes('प्रामाणिक सूचना'), 'lab: buy and Short Sell rules tested on both halves');
await page.goto(`${BASE}#/`);
await page.getByRole('heading', { name: 'तपासलेल्या नियमानुसार आजच्या कल्पना' }).waitFor();
await page.getByRole('heading', { name: 'धोका-रक्षक' }).waitFor();
const todayEdge = await audit('29-today-tested');
check(!todayEdge.includes('प्रयोगशाळा चालू आहे'), 'today: tested ideas card filled from the Lab');
await page.goto(`${BASE}#/journal`);
await page.getByRole('heading', { name: 'महिन्याचा अहवाल' }).waitFor();
const jText = await audit('30-journal-month');
check(jText.includes('Backup फाइल डाउनलोड करा') && jText.includes('धोका-रक्षक'), 'practice: guard, month report and backup');
const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Backup फाइल डाउनलोड करा' }).click()]);
check(/share-bazar-shala-backup-\d{4}-\d{2}-\d{2}\.json/.test(dl.suggestedFilename()), 'backup: file downloads');
await page.goto(`${BASE}#/settings`);
await page.getByRole('heading', { name: 'धोका-रक्षकाच्या मर्यादा' }).first().waitFor();

// शेअर शोध: separate search option in the top bar, full study of one share
await page.goto(`${BASE}#/`);
await page.getByRole('link', { name: 'शेअर शोधा' }).first().click();
await page.getByLabel('शेअरचे NSE नाव (Symbol)').fill('konk');
await page.getByRole('button', { name: 'KONKANSTEEL' }).click();
await page.getByRole('heading', { name: 'उद्या Intraday करावा का?' }).waitFor();
const anText = await audit('31-search');
check(anText.includes('Support आणि Resistance') && anText.includes('रोजची सरासरी हालचाल (ATR)') && anText.includes('ही खरेदी-विक्रीची शिफारस नाही'), 'search: full analysis with an honest note');
await page.goto(`${BASE}#/search?s=NOPE`);
await page.getByText('"NOPE" नावाचा शेअर सापडला नाही').waitFor();

// Candle शाळा: basics, one pattern per page with a real chart and last year's result
await page.goto(`${BASE}#/candles`);
await page.getByRole('heading', { name: 'नियम 1: आधी Trend पाहा' }).waitFor();
await audit('24-candles-basics');
await page.getByRole('button', { name: 'पुढे' }).click();
await page.getByRole('heading', { name: 'Marubozu' }).waitFor();
await page.goto(`${BASE}#/candles?step=4`);
await page.getByRole('heading', { name: 'Hammer', exact: true }).waitFor();
const csText = await audit('25-candles-hammer');
check(csText.includes('भाव कधी वर जाण्याची शक्यता') && csText.includes('खऱ्या चार्टवर') && /शेअर्सच्या रोजच्या Candles मध्ये हा पॅटर्न \d+ वेळा/.test(csText), 'candles: story, up/down, real chart and last-year result');
await page.getByRole('button', { name: 'हा पॅटर्न समजला' }).click();
check(await page.getByText('1 / 19 पॅटर्न समजले').isVisible(), 'candles: progress is remembered');
await page.goto(`${BASE}#/candles?step=20`); 
await page.getByRole('heading', { name: 'मागच्या वर्षीचा निकाल एका नजरेत' }).waitFor();
// Intraday shares and F&O start
await page.goto(`${BASE}#/intraday`);
await page.getByRole('heading', { name: 'Intraday चे 7 नियम' }).waitFor();
const inText = await audit('26-intraday');
check(/Intraday साठी योग्य, एकूण \d+ पैकी/.test(inText) && inText.includes('KONKANSTEEL'), 'intraday: list from daily data with reasons');
await page.goto(`${BASE}#/fno`);
await page.getByRole('heading', { name: 'किती पैसे लागतील? (कॅल्क्युलेटर)' }).waitFor();
const fnoText = await audit('27-fno');
check(fnoText.includes('93%') && fnoText.includes('₹18,75,000.00'), 'fno: honest numbers and the Lot calculator');

// शिकणे: 30-day course with streak, pattern quiz, long-term investing
await page.goto(`${BASE}#/learn`);
await page.getByRole('link', { name: /30 दिवसांचा अभ्यासक्रम/ }).first().click();
await page.getByRole('heading', { name: 'दिवस 1: शेअर बाजार म्हणजे काय' }).waitFor();
for (const box of await page.locator('.course-steps input[type=checkbox]').all()) await box.check();
await page.getByText('दिवस 1 पूर्ण! उद्या पुढचा दिवस.').waitFor();
const courseText = await audit('32-course');
check(courseText.includes('सलग 1 दिवस') && courseText.includes('30 पैकी 1 दिवस पूर्ण'), 'course: day done starts the streak');
await page.goto(`${BASE}#/quiz`);
await page.locator('.quiz-opt').first().click();
await page.getByRole('button', { name: 'पुढचा प्रश्न' }).waitFor();
const quizText = await audit('33-quiz');
check(/(बरोबर|चूक)\. हा .+ आहे\./.test(quizText) && quizText.includes('कसा ओळखायचा') && quizText.includes('आतापर्यंत'), 'quiz: answer with an explanation and score');
await page.goto(`${BASE}#/invest`);
await page.getByRole('heading', { name: 'SIP कॅल्क्युलेटर' }).waitFor();
const invText = await audit('34-invest');
check(invText.includes('₹4,13,') && invText.includes('गुंतवणूक सल्ला नाही'), 'invest: SIP estimate with an honest note');

// Installable app: manifest, icons and offline service worker (separate context, service workers allowed)
{
  const c2 = await browser.newContext({ ...devices['iPhone 13'] });
  const p2 = await c2.newPage();
  await p2.goto(BASE);
  const man = await p2.evaluate(async () => {
    const link = document.querySelector('link[rel=manifest]');
    const r = await fetch(link.href);
    const j = await r.json();
    const icon = await fetch(new URL(j.icons[1].src, link.href));
    const reg = await navigator.serviceWorker.ready.then((x) => !!x.active).catch(() => false);
    return { ok: r.ok, name: j.name, display: j.display, icon: icon.ok, reg };
  });
  check(man.ok && man.name === 'शेअर बाजार शाळा' && man.display === 'standalone' && man.icon, 'install: manifest with Marathi name and icons');
  check(man.reg, 'install: offline service worker active');
  await c2.close();
}

// Candlestick patterns: every pattern has a picture and Marathi reading
await page.goto(`${BASE}#/patterns`);
await page.locator('.pattern-card').first().waitFor();
const pat = await audit('13-patterns');
const cards = await page.locator('.pattern-card').count();
const pics = await page.locator('.pattern-card svg rect.highlight').count();
check(cards === 19 && pics === 19, `patterns: 19 pattern cards, each with a highlighted picture (${cards}/${pics})`);
check(pat.includes('चित्र कसे वाचायचे') && pat.includes('Hammer') && pat.includes('Morning Star'), 'patterns: Marathi how-to-read sections');
const anat = await page.locator('.anatomy svg').count();
check(anat >= 1, 'patterns: labelled candle anatomy diagram');
const wide = await page.evaluate(() => [...document.querySelectorAll('.pattern-card svg')].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 1).length);
check(wide === 0, 'patterns: pictures fit the phone width');
await page.screenshot({ path: `${OUT}/13a-patterns-top.png` });
await page.goto(`${BASE}#/patterns?id=morningStar`);
await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}/13b-pattern-morning-star.png` });
await page.goto(`${BASE}#/learn/b2b-patterns1`);
await page.getByRole('heading', { name: 'समजले का? सराव प्रश्न' }).waitFor();
const pl = await audit('14-pattern-lesson');
check(pl.includes('Hammer') && (await page.locator('svg rect.highlight').count()) >= 3, 'pattern lesson: pictures with highlighted pattern candles');
await page.goto(`${BASE}#/`);
await audit('13-home');

check(consoleErrors.length === 0, `no console errors${consoleErrors.length ? ': ' + consoleErrors.join(' | ') : ''}`);
await browser.close();
stopServer();
if (failures.length) {
  console.error(`\n${failures.length} check(s) failed`);
  process.exit(1);
}
console.log('\nAll flow checks passed.');
process.exit(0);
