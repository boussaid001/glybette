# Glybette

[![License: CC BY-NC-SA 4.0](https://img.shields.io/badge/License-CC%20BY--NC--SA%204.0-lightgrey.svg)](https://creativecommons.org/licenses/by-nc-sa/4.0/)

Glybette is a web platform built around an interactive canvas editor. This repository is a modular monolith monorepo.

- **Website:** [glybette.com](https://glybette.com/)
- **Contact:** [contact@glybette.com](mailto:contact@glybette.com)

## Repository Structure

```
├── frontend/   — React 19 + Vite + TypeScript canvas editor (modular monolith)
├── desktop/    — Electron shell for Windows & Linux, reuses the frontend as its renderer
├── backend/    — backend services (upcoming)
└── docs files  — LICENSE, CONTRIBUTING, CONTRIBUTORS, AGENTS.md
```

Each module is a self-contained package with its own dependencies and commands — see the README inside each directory.

## Development

```bash
cd frontend
npm install
npm run dev        # dev server
npm test           # unit tests
npm run lint       # oxlint + architecture boundary enforcement
npm run typecheck  # strict type checking
npm run build      # production build
```

Engineering standards for this project are defined in [AGENTS.md](AGENTS.md) and apply to every contribution.

## Copyright & Licensing

Copyright © 2026 **Boussaid Mohamed Amine** — the original author of his original contributions to this project.

- **Personal Website:** [boussaidmohamedamine.com](https://boussaidmohamedamine.com/)
- **Personal Contact:** [contact@boussaidmohamedamine.com](mailto:contact@boussaidmohamedamine.com)
- **GitHub:** [github.com/boussaid001](https://github.com/boussaid001)

The original materials in this repository whose rights are controlled by the copyright holder are licensed under the **[Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International License (CC BY-NC-SA 4.0)](https://creativecommons.org/licenses/by-nc-sa/4.0/)**. See [LICENSE](LICENSE) for the complete legal text.

Under this license you must respect three core requirements:

1. **Attribution (BY)** — You must give appropriate credit to the original author, provide a link to the license, and indicate if changes were made.
2. **NonCommercial (NC)** — You may not use the material for commercial purposes.
3. **ShareAlike (SA)** — If you remix, transform, or build upon the material, you must distribute your contributions under the same license.

**Commercial use requires prior written permission** from the applicable copyright holder. For commercial licensing inquiries, contact **[contact@glybette.com](mailto:contact@glybette.com)**.

This license does not apply to third-party dependencies, libraries, or external contributions, which remain the property of their respective owners and are distributed under their own licenses. Glybette as a company does not claim ownership of contributions made by external contributors.
