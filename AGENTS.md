# Repository guidance

This repository builds print-ready publications from Markdown owned by an
external content repository.

- Keep the content repository read-only.
- Do not copy manuscripts into this repository.
- Keep generated PDF, HTML, caches, and local paths out of Git.
- Preserve Zenn-specific Markdown compatibility when changing parsers.
- Verify changes with `pnpm typecheck` and at least one representative build.
- Treat minitype output as the baseline until the engine decision is recorded.
- Do not commit or push unless the user explicitly requests it.
