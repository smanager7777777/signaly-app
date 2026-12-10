// СИГНАЛЫ — обёртка Playwright на системный Chrome (П20; Ф-27 а, П39).
// Когда встроенный браузер Playwright не скачался (`npx playwright install` молчит), браузерные проверки запускают
// с путём к этой обёртке первым аргументом вместо `playwright`:
//   node tests/e2e.mjs $PWD/tools/pw-chrome.cjs /tmp/sg-shots   (путь — абсолютный: require из tests/)
// `tools/affected-tests.mjs` подставляет её сам, если встроенного браузера нет, а `/usr/bin/google-chrome` есть.
// Что делает: chromium.launch — с executablePath системного Chrome (переменная SG_CHROME или /usr/bin/google-chrome)
// и --no-sandbox; у каждой новой страницы и контекста запрос /favicon.ico получает пустой ответ 204 — системный Chrome
// его запрашивает, сервер проверок отвечает 404, и «ошибок на страницах нет» падало (на GitHub свой Chromium — не падает).
'use strict';
const path = require('path');
const pw = require(path.join(__dirname, '..', 'node_modules', 'playwright'));

const CHROME = process.env.SG_CHROME || '/usr/bin/google-chrome';
const quiet = (target) => target.route('**/favicon.ico', (r) => r.fulfill({ status: 204, body: '' })).catch(() => {});

function wrapBrowser(b) {
  const newContext = b.newContext.bind(b);
  const newPage = b.newPage.bind(b);
  b.newContext = async (...a) => { const c = await newContext(...a); await quiet(c); return c; };
  b.newPage = async (...a) => { const p = await newPage(...a); await quiet(p); return p; };
  return b;
}

const chromium = Object.create(pw.chromium);
chromium.launch = async (opts = {}) => {
  const args = (opts.args || []).concat(['--no-sandbox']);
  return wrapBrowser(await pw.chromium.launch({ ...opts, executablePath: opts.executablePath || CHROME, args }));
};
chromium.launchPersistentContext = async (dir, opts = {}) => {
  const args = (opts.args || []).concat(['--no-sandbox']);
  const c = await pw.chromium.launchPersistentContext(dir, { ...opts, executablePath: opts.executablePath || CHROME, args });
  await quiet(c);
  return c;
};

module.exports = { ...pw, chromium };
