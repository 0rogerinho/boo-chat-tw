import { is } from '@electron-toolkit/utils'
import { BrowserWindow, shell } from 'electron'
import { join } from 'node:path'
import { DONATION_URL } from '../../shared/donations'

export function createConfigWindow() {
  let win = new BrowserWindow({
    width: 720,
    height: 640,
    minWidth: 640,
    minHeight: 480,
    title: 'Configurações',
    resizable: true,
    parent: BrowserWindow.getAllWindows()[0], // Define como filha da principal
    modal: true,
    transparent: true,
    frame: false,
    show: false,
    x: 500,
    y: 250,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      autoplayPolicy: 'no-user-gesture-required'
    }
  })

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url === DONATION_URL) {
      void shell.openExternal(DONATION_URL).catch((error) => {
        console.error('Erro ao abrir o LivePix:', error)
      })
    }
    return { action: 'deny' }
  })

  // HMR for renderer base on electron-vite cli.
  // Load the remote URL for development or the local html file for production.
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL'] + '/#/config')
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'), { hash: 'config' })
  }

  win.once('ready-to-show', () => {
    win?.show()
  })

  win.on('closed', () => {})

  return win
}
