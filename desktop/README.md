# Glybette Desktop

Desktop application for **Windows** and **Linux** — an Electron shell over the frontend editor. One codebase builds both platforms; macOS can be added later as a build target at zero structural cost (signing/notarization would be handled then).

## Why Electron

A canvas editor lives or dies by rendering fidelity. Electron bundles its own Chromium, so the editor renders **pixel-identically on every OS** — the same reason Figma and comparable design tools ship Electron. Tauri was considered and rejected for this product class: it relies on the system webview, and WebKitGTK on Linux diverges significantly in canvas/WebGL correctness and performance.

## Structure

```
desktop/
├── src/
│   ├── main/         main process — window lifecycle, security baseline, native integrations
│   └── preload/      preload bridge — the ONLY surface the renderer sees of the shell
├── electron-builder.yml   packaging targets: Windows (NSIS), Linux (AppImage + deb)
└── dist/             compiled shell output (gitignored)
```

The renderer is **not duplicated here**: it is the `frontend/` editor itself. In development the shell loads the Vite dev server; in production it loads the packaged frontend build.

## Development

```bash
npm install          # first time only — downloads the Electron binary

# terminal 1 — run the editor web app
cd ../frontend && npm run dev

# terminal 2 — compile and launch the desktop shell against it
npm start
```

## Packaging

```bash
# 1. build the frontend and stage it as the renderer
cd ../frontend && npm run build
mkdir -p ../desktop/renderer && cp -r dist/* ../desktop/renderer/

# 2. package — from desktop/
npm run dist:win     # Windows installer (NSIS) → release/
npm run dist:linux   # Linux AppImage + deb → release/
```

Note: Windows installers are most reliably built on Windows (or CI with Wine); Linux targets build natively on Linux. This is standard Electron practice — per-platform CI jobs are the eventual home for this.

## Linux dev-machine gotchas (hit and verified during scaffolding)

1. **`ELECTRON_RUN_AS_NODE` is set in this machine's environment** — it makes the Electron binary behave as plain Node.js (`app` becomes `undefined`). If `npm start` crashes with `Cannot read properties of undefined (reading 'whenReady')`, run with the variable cleared:
   ```bash
   env -u ELECTRON_RUN_AS_NODE npm start
   ```
2. **`chrome-sandbox` SUID permissions** — Electron on Linux refuses to start until the sandbox helper is root-owned. One-time fix (requires sudo):
   ```bash
   sudo chown root:root node_modules/electron/dist/chrome-sandbox
   sudo chmod 4755 node_modules/electron/dist/chrome-sandbox
   ```
   As a temporary dev-only workaround you can launch with `--no-sandbox` — never ship or package that flag; packaged installers handle permissions correctly on end-user machines.

## Offline & auto-update architecture

**Offline-first by construction.** In production the shell loads the editor strictly from packaged local files (`file://` inside `app.asar`) — no server, no CDN, no external fonts. The frontend bundle is fully self-contained (verified: every external URL in the bundle is an inert error-message string, not a resource load). When backend features arrive, they must follow the same rule: local-first, network optional.

**Auto-update** uses `electron-updater` against the GitHub Releases feed (`publish` in `electron-builder.yml`):

- Update checks run **only in packaged builds**, download silently in the background, and interrupt the user exactly once — when the update is ready to install.
- Every failure mode (offline, no releases yet, unreachable feed) is swallowed into logs. The updater can never crash the app or show an error dialog. Verified live: `net::ERR_INTERNET_DISCONNECTED` inside a network-isolated sandbox → logged, app unaffected.
- **Linux: only the AppImage self-updates.** `.deb` cannot self-update (apt-owned). Windows NSIS self-updates cleanly. AppImage is therefore the primary Linux artifact.
- Publishing a release: `npm run dist:linux` / `dist:win`, then upload artifacts **with their `latest*.yml` files** to a GitHub Release — those yml files are the update feed.

**End-user note for modern Ubuntu/Fedora:** AppImages need `libfuse2` (`sudo apt install libfuse2t64` on Ubuntu 24+). This machine lacks it — run extracted or install the lib.

### Verification evidence (2026-12-23)

| Test | Method | Result |
|---|---|---|
| Packaged app loads editor | devtools target inspection | `title="Glybette"` at `file://…/app.asar/renderer/index.html` |
| Bundle self-containment | static scan of dist assets | only inert strings (react.dev error links, SVG namespace, lib docs) — zero resource loads |
| Online update check | real GitHub feed | `checking for update…` → `No published versions on GitHub` → silent, 0 fatals |
| Offline run | `bwrap --unshare-net` (kernel-level network isolation) | app alive, devtools up, `ERR_INTERNET_DISCONNECTED` swallowed silently, 0 fatal errors |

## Security baseline (already enforced in the shell)

- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` — the editor never gets Node access
- external links open in the system browser, never inside the shell
- capabilities reach the renderer only through explicit, one-at-a-time additions to the preload bridge — never a generic channel

See the root [README.md](../README.md) for licensing — the same CC BY-NC-SA 4.0 terms apply to this module.
