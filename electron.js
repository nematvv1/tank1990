/* =============================================
   ELECTRON.JS — Desktop App Entry Point
   Tank 1990 — Battle City
   ============================================= */

const { app, BrowserWindow, Menu } = require('electron');
const path = require('path');

function createWindow() {
  const win = new BrowserWindow({
    width: 620,
    height: 720,
    minWidth: 580,
    minHeight: 680,
    title: 'Tank 1990 — Battle City',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
    backgroundColor: '#0a0a0a',
    // Titlebar ko'rinishi (ixtiyoriy — zamonaviy ko'rinish uchun)
    // titleBarStyle: 'hiddenInset', // Faqat macOS uchun
  });

  // index.html ni yuklash
  win.loadFile('index.html');

  // Menu ni soddalashtirish (o'yin uchun kerak emas)
  const menu = Menu.buildFromTemplate([
    {
      label: 'O\'yin',
      submenu: [
        { label: 'Yangilash', role: 'reload' },
        { type: 'separator' },
        { label: 'Chiqish', role: 'quit' },
      ],
    },
    {
      label: 'Ko\'rinish',
      submenu: [
        { label: 'To\'liq ekran', role: 'togglefullscreen' },
        { label: 'DevTools', role: 'toggleDevTools' },
      ],
    },
  ]);
  Menu.setApplicationMenu(menu);
}

app.whenReady().then(() => {
  createWindow();

  // macOS: dock ikonasiga bosilganda qayta ochish
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

// Barcha oynalar yopilganda chiqish (Windows/Linux)
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
