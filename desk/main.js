/* СИГНАЛЫ — ЦУ-1: программа для Windows «СИГНАЛЫ Пульт» — окно с центром управления мастера (app/index.html — dist/desk сборки).
   Ноутбук — только клиент сети: игру держит центр на телефоне мастера, закрыли окно — игра идёт дальше.
   Микрофон, камера и прочие разрешения странице не даются; наружу (в браузер, в интернет) окно не ходит. */
'use strict';
const { app, BrowserWindow, ipcMain, Menu, powerSaveBlocker, session, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const finder = require('./finder.js');

if (process.env.SG_USER_DATA) app.setPath('userData', process.env.SG_USER_DATA);   // проверки
app.setAppUserModelId('ru.signaly.pult');
let win = null;

/* ЦУ-3: файлы игры — «Документы/СИГНАЛЫ Пульт»: журнал и выгрузки; в «Копиях» — состояние игры по времени, хранятся последние KEEP */
const KEEP = 60;
function home() { return process.env.SG_FILES || path.join(app.getPath('documents'), 'СИГНАЛЫ Пульт'); }
async function save(name, text, kind) {
  name = String(name || '');
  if (!/^[\w-][\w.-]{0,100}\.(json|txt)$/.test(name) || typeof text !== 'string' || text.length > 64e6) throw new Error('не тот файл');
  const dir = kind === 'copy' ? path.join(home(), 'Копии') : home(), file = path.join(dir, name);
  await fs.promises.mkdir(dir, { recursive: true });
  await fs.promises.writeFile(file + '.tmp', text, 'utf8');
  await fs.promises.rename(file + '.tmp', file);
  if (kind === 'copy') {
    const l = (await fs.promises.readdir(dir)).filter((f) => /^signaly-kopiya-.*\.json$/.test(f)).sort();
    for (const f of l.slice(0, Math.max(0, l.length - KEEP))) await fs.promises.unlink(path.join(dir, f)).catch(() => {});
  }
  return { where: file };
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    session.defaultSession.setPermissionRequestHandler((wc, what, cb) => cb(what === 'clipboard-sanitized-write' || what === 'fullscreen'));
    session.defaultSession.setPermissionCheckHandler((wc, what) => what === 'clipboard-sanitized-write' || what === 'fullscreen');
    ipcMain.handle('find', (e, skip) => finder.find(skip));
    ipcMain.handle('save', (e, name, text, kind) => save(name, text, kind));
    ipcMain.handle('folder', async () => { await fs.promises.mkdir(home(), { recursive: true }); return shell.openPath(home()); });
    powerSaveBlocker.start('prevent-display-sleep');   // пульт на столе всю игру: экран не гаснет, сеть не засыпает
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      { label: 'Вид', submenu: [
        { label: 'Во весь экран', role: 'togglefullscreen', accelerator: 'F11' },
        { type: 'separator' },
        { label: 'Крупнее', role: 'zoomIn', accelerator: 'CommandOrControl+=' },
        { label: 'Мельче', role: 'zoomOut' },
        { label: 'Обычный размер', role: 'resetZoom' },
      ] },
      { label: 'Правка', submenu: [{ label: 'Вырезать', role: 'cut' }, { label: 'Копировать', role: 'copy' }, { label: 'Вставить', role: 'paste' }, { label: 'Выделить всё', role: 'selectAll' }] },
      { label: 'Программа', submenu: [{ label: 'Начать заново (войти кодом)', click: () => win && win.reload() }, { label: 'Выйти', role: 'quit' }] },
    ]));
    win = new BrowserWindow({
      width: 1600, height: 900, minWidth: 1180, minHeight: 640, show: false, autoHideMenuBar: true, backgroundColor: '#0d1412',
      title: 'СИГНАЛЫ Пульт', icon: path.join(__dirname, 'icon.png'),
      webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false, spellcheck: false, additionalArguments: ['--sg-version=' + app.getVersion()] },
    });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (e, url) => { if (url !== win.webContents.getURL()) e.preventDefault(); });
    win.on('page-title-updated', (e) => e.preventDefault());
    win.once('ready-to-show', () => { win.maximize(); win.show(); });
    // ЦУ-2: backgroundThrottling: false — страница сама не узнает, что окно свернули
    for (const [ev, v] of [['minimize', false], ['hide', false], ['restore', true], ['show', true]]) win.on(ev, () => win.webContents.send('seen', v));
    win.on('closed', () => { win = null; });
    win.loadFile(path.join(__dirname, 'app', 'index.html'));
  });
  app.on('window-all-closed', () => app.quit());
}
