# Glybette Frontend

Interactive canvas editor — React 19 + Vite + TypeScript strict, organized as a modular monolith.

## Commands

```bash
npm install
npm run dev        # dev server
npm test           # unit tests (vitest)
npm run lint       # oxlint + architecture boundary enforcement
npm run typecheck  # strict type checking
npm run build      # production build
```

## Structure

```
src/
├── app/        composition root — wires modules together
├── core/       pure TypeScript: geometry, camera — no framework dependencies
├── modules/    feature modules (editor-engine, …) — strict public barrels
└── shared/     reusable hooks/UI primitives — no domain logic
```

Architecture rules are enforced mechanically by `scripts/check-architecture.mjs` and documented in the root [AGENTS.md](../AGENTS.md) and [CONTRIBUTING.md](../CONTRIBUTING.md).
