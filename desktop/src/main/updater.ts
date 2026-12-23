import type { BrowserWindow } from 'electron'
import { app, dialog } from 'electron'
import { autoUpdater } from 'electron-updater'

const TAG = '[updater]'

function log(message: string, ...args: unknown[]) {
  console.log(`${TAG} ${message}`, ...args)
}

/**
 * Auto-update wiring, designed offline-first:
 *
 * - The app NEVER depends on the updater for anything. Every failure —
 *   no network, no releases yet, unreachable feed — is swallowed into logs.
 *   Offline users must never see an error dialog for a feature that is
 *   invisible to them when it works.
 * - Checks only run in packaged builds. Dev mode has no meaningful version
 *   and no feed to check against.
 * - Updates download silently in the background; the user is only ever
 *   interrupted once, when the update is fully downloaded and ready.
 *
 * The update feed is the GitHub Releases feed configured under `publish`
 * in electron-builder.yml — electron-builder generates latest.yml /
 * latest-linux.yml artifacts at packaging time, and electron-updater
 * compares them against the running version.
 */
export function initAutoUpdater(getWindow: () => BrowserWindow | null): void {
  if (!app.isPackaged) {
    log('dev mode — update checks disabled')
    return
  }

  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true

  autoUpdater.on('checking-for-update', () => log('checking for update…'))
  autoUpdater.on('update-available', (info) => log(`update available: ${info.version} — downloading in background`))
  autoUpdater.on('update-not-available', () => log('up to date'))
  autoUpdater.on('error', (error) => {
    // Offline, no releases published yet, unreachable feed — all expected,
    // none of them user-facing. Never crash, never dialog.
    log(`update check failed silently (${error.message ?? 'unknown error'})`)
  })
  autoUpdater.on('update-downloaded', (info) => {
    log(`update ${info.version} downloaded — prompting for restart`)
    const window = getWindow()
    const options = {
      type: 'info' as const,
      title: 'Update ready',
      message: `Glybette ${info.version} is ready`,
      detail: 'The update has been downloaded and will be installed on restart. Restart now?',
      buttons: ['Restart now', 'Later'],
      defaultId: 0,
      cancelId: 1,
    }
    const prompt = window ? dialog.showMessageBox(window, options) : dialog.showMessageBox(options)
    void prompt.then(({ response }) => {
      if (response === 0) autoUpdater.quitAndInstall()
    })
  })

  autoUpdater.checkForUpdates().catch((error: unknown) => {
    log(`update check could not start (${error instanceof Error ? error.message : 'unknown'})`)
  })
}
