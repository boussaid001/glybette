import path from 'node:path'
import { BrowserWindow, app, shell } from 'electron'
import { initAutoUpdater } from './updater'

/**
 * Desktop shell main process. The renderer is the frontend editor itself:
 * in development it comes from the Vite dev server, in production from the
 * packaged frontend build copied into `renderer/` during the dist pipeline.
 */
const DEV_SERVER_URL = process.env.GLYBETTE_DEV_SERVER_URL ?? 'http://localhost:5173'

function createMainWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#0e0e11',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      // Security baseline — the editor never gets Node access.
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  window.once('ready-to-show', () => window.show())

  // External links open in the system browser, never inside the shell.
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url)
    return { action: 'deny' }
  })

  if (app.isPackaged) {
    void window.loadFile(path.join(__dirname, '../../renderer/index.html'))
  } else {
    void window.loadURL(DEV_SERVER_URL)
  }

  return window
}

app.whenReady().then(() => {
  const window = createMainWindow()
  initAutoUpdater(() => window)

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
