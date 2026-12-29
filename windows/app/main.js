const { app, BrowserWindow, protocol, net, session, Menu } = require('electron');
const path = require('path'), fs = require('fs'), { pathToFileURL } = require('url');

// Version portable : les sauvegardes restent dans un dossier à côté du .exe
const here = process.env.PORTABLE_EXECUTABLE_DIR;
if (here) {
  const dir = path.join(here, 'Voyage Desertique - Sauvegardes');
  try { fs.mkdirSync(dir, { recursive: true }); const t = path.join(dir, '.test'); fs.writeFileSync(t, ''); fs.unlinkSync(t); app.setPath('userData', dir); } catch { /* dossier protégé : emplacement Windows habituel */ }
}
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
protocol.registerSchemesAsPrivileged([{ scheme: 'jeu', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

const ROOT = path.join(__dirname, 'game'), HOME = 'jeu://voyage/index.html';
let win = null;
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    protocol.handle('jeu', req => {
      const f = path.normalize(path.join(ROOT, decodeURIComponent(new URL(req.url).pathname)));
      return f.startsWith(ROOT + path.sep) && fs.existsSync(f) ? net.fetch(pathToFileURL(f).toString()) : new Response('', { status: 404 });
    });
    session.defaultSession.setPermissionRequestHandler((w, p, cb) => cb(p === 'pointerLock' || p === 'fullscreen'));
    Menu.setApplicationMenu(null);
    win = new BrowserWindow({ width: 1280, height: 760, minWidth: 640, minHeight: 400, show: false, backgroundColor: '#1f120a', title: 'Voyage Désertique', icon: path.join(__dirname, 'icon.png'), webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, devTools: false } });
    win.once('ready-to-show', () => { win.maximize(); win.show(); });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (e, u) => { if (!u.startsWith('jeu://')) e.preventDefault(); });
    win.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && k.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
    win.on('closed', () => { session.defaultSession.flushStorageData(); win = null; });
    win.loadURL(HOME);
  });
  app.on('window-all-closed', () => app.quit());
}
