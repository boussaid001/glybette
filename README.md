# Glybette

[![License: CC BY-NC-SA 4.0](https://img.shields.io/badge/License-CC%20BY--NC--SA%204.0-lightgrey.svg)](https://creativecommons.org/licenses/by-nc-sa/4.0/)

Interactive canvas editor, shipping to web and desktop (Windows, Linux) from a single TypeScript codebase.

## Layout

| Path | Contents |
|---|---|
| `frontend/` | The editor itself — React 19, Vite, strict TypeScript, modular monolith |
| `desktop/` | Electron shell; uses the frontend as its renderer. Offline-first, self-updating via GitHub Releases |
| `backend/` | Reserved for backend services |
| `brand_assets/` | Logo, icon, and palette source files |

Modules are self-contained packages. Commands and architecture notes live in each module's own README — read those first. Engineering standards are in [AGENTS.md](AGENTS.md) and are enforced mechanically in lint, not by convention alone.

## Requirements

- Node.js 22 or later
- Linux desktop development has two environment-specific steps, documented in `desktop/README.md` (Electron sandbox permissions and one environment variable)

## Run the editor

```bash
cd frontend
npm install
npm run dev
```

Serves at `http://localhost:5173`. Verification before committing anything: `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). The short version: follow AGENTS.md, use conventional commits, verify before submitting, keep pull requests small.

## License

Copyright © 2026 [Boussaid Mohamed Amine](https://boussaidmohamedamine.com/) ([github.com/boussaid001](https://github.com/boussaid001), [contact@boussaidmohamedamine.com](mailto:contact@boussaidmohamedamine.com)), original author of his original contributions.

Original materials in this repository are licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/); the complete legal text is in [LICENSE](LICENSE). The license requires attribution to the author, prohibits commercial use, and requires derivatives to be distributed under the same terms. Commercial use requires prior written permission from the applicable copyright holder — inquiries to [contact@glybette.com](mailto:contact@glybette.com).

Contributors retain copyright in their own contributions (see [CONTRIBUTORS.md](CONTRIBUTORS.md)). Third-party dependencies remain the property of their respective owners under their own licenses.

Project contact: [glybette.com](https://glybette.com/) — [contact@glybette.com](mailto:contact@glybette.com)
