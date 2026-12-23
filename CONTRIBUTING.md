# Contributing to Glybette

Thank you for your interest in contributing. These rules keep the project consistent and reviewable.

## Engineering Rules

All engineering work in this repository follows the rules defined in [AGENTS.md](AGENTS.md) (**BOUSSAID001 — Engineering Rules**). Read them before writing code. In summary:

- Inspect before creating. Reuse before duplicating. Simplify before adding complexity. Test before delivering.
- Respect the modular monolith architecture: `core` stays pure, modules never import each other, everything is wired through the `app` composition root. Boundaries are enforced mechanically — `npm run lint` must pass.
- SOLID, DRY, KISS, YAGNI. Composition over inheritance. No unnecessary dependencies or abstractions.

## Workflow

1. Inspect → Analyze → Plan → Implement → Test → Review.
2. Run the full verification before submitting: `npm test`, `npm run lint`, `npm run typecheck`, `npm run build` (inside `frontend/`).
3. Use [Conventional Commits](https://www.conventionalcommits.org/): `feat`, `fix`, `refactor`, `docs`, `test`, `perf`, `chore`.
4. Never commit secrets, broken code, or temporary debugging files.
5. Never force-push.
6. Small, focused pull requests. Every change must improve quality without unnecessarily breaking existing functionality.

## Licensing of Contributions

- This project is licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) — see [LICENSE](LICENSE).
- By contributing, you agree that your contributions are distributed under the same license. You retain copyright in your own original contributions; see [CONTRIBUTORS.md](CONTRIBUTORS.md).
- Commercial use of the project requires prior written permission from the applicable copyright holder. Inquiries: [contact@glybette.com](mailto:contact@glybette.com).

## Contact

- Project: [glybette.com](https://glybette.com/) — [contact@glybette.com](mailto:contact@glybette.com)
- Original author: [Boussaid Mohamed Amine](https://boussaidmohamedamine.com/) — [github.com/boussaid001](https://github.com/boussaid001)
