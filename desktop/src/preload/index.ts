import { contextBridge } from 'electron'

/**
 * The only surface the renderer can ever see of the desktop shell. Anything
 * the editor needs from the OS (file dialogs, native menus, persistence) is
 * added here explicitly, one capability at a time — never a generic bridge.
 */
export interface GlybetteDesktopBridge {
  platform: NodeJS.Platform
  versions: {
    electron: string
    chrome: string
  }
}

const bridge: GlybetteDesktopBridge = {
  platform: process.platform,
  versions: {
    electron: process.versions.electron ?? '',
    chrome: process.versions.chrome ?? '',
  },
}

contextBridge.exposeInMainWorld('glybetteDesktop', bridge)
