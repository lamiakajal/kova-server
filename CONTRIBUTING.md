# Contributing to kova-server

Thanks for your interest in Kova. This guide describes how changes are made to the API.

## Getting started

```bash
git clone https://github.com/lamiakajal/kova-server.git
cd kova-server
npm install
cp .env.example .env   # fill in your own values
npm run dev
```

Node.js 20 or newer is required.

## Workflow

1. Create a branch from `main` using a descriptive prefix: `feat/`, `fix/`, `refactor/`, `docs/`, `chore/` or `ci/`.
2. Make small, focused commits.
3. Run the checks below before pushing.
4. Open a pull request using the template and keep it focused on one concern.

```bash
npm run lint
npm run typecheck
npm run format:check
npm run build
```

## Commit messages

This project follows [Conventional Commits](https://www.conventionalcommits.org):

```
feat(orders): prevent duplicate payment for a paid order
fix(auth): reject expired tokens
docs(readme): document environment variables
```

## Code style

- TypeScript in strict mode; avoid `any`.
- Each feature lives in its own module under `src/modules`.
- Validate all external input with Zod.
- Never read secrets from anywhere but `src/config/env.ts`.
