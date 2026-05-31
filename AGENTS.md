# Next.js Template — Project Guide

## Tech Stack
- **Framework:** Next.js 15 (App Router)
- **Language:** TypeScript (Strict)
- **Styling:** Tailwind CSS 4, Shadcn/UI
- **Icons:** Lucide React
- **Testing:** Vitest, React Testing Library
- **Node:** 20 (see `.node-version`, `.nvmrc`)

## Commands
| Command | Purpose |
|---------|---------|
| `npm run dev` | Start dev server |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm run test` | Run tests (also `test:watch`, `test:coverage`) |
| `npm run ci:env:encrypt` | Encrypt secrets into `deploy.yml` using `.ci.public.pem` |
| `npm run ci:env:decrypt` | Decrypt `deploy.yml` → `.env` (requires `CI_PRIVATE_KEY`) |

## Architecture
```
src/
├── app/          # Pages, Layouts (App Router)
├── components/   # Shared UI (Shadcn/UI wrappers)
│   └── ui/       # Auto-generated Shadcn components (DO NOT edit directly)
├── lib/          # Utilities, helpers, business logic
├── actions/      # Server Actions (mutations)
├── types/        # Shared TypeScript types
└── __tests__/    # Test files
```

## Coding Conventions
- **Server First:** Default to Server Components. Use `'use client'` only for interactivity.
- **Data Fetching:** Server Actions for mutations (`src/actions/`).
- **Styling:** Tailwind CSS 4 utilities. Prefer CSS variables for theming.
- **UI Components:** Never modify `src/components/ui/` directly; create wrappers or extend.
- **Naming:** kebab-case for files/folders, PascalCase for React components.

## Authentication & Authorization
- **AuthN:** Handled at Gateway/Middleware level. App does NOT implement login logic.
- **Identity Headers** (injected by Gateway):
  - `x-auth-request-email` — User email
  - `x-auth-request-user` — Username
  - `x-auth-request-groups` — Comma-separated roles (e.g. `"A,B"`)
- **AuthZ:** App implements RBAC based on `x-auth-request-groups`.
- **Local Dev:** Mock Login page simulates users/groups. Must be disabled in production.

## Security & CI/CD
- **Never** commit plain text secrets.
- **`.ci.public.pem`** — Public key for encryption. Must stay in repo.
- **`CI_PRIVATE_KEY`** — GitLab CI/CD protected variable for decryption.
- Pipeline (centralized from `@common/pipeline`): build → test → code-review → security-scan → deploy.
- Always run `npm run lint` and `npm run build` before pushing.

## `deploy.yml` Format
```yaml
project:
  name: "my-app"

server:
  domain: "myapp.tcbs.dev"
  port: 3000

env_public:
  NEXT_PUBLIC_API_URL: "https://api.example.com"
  NODE_ENV: "production"

env_secrets:
  DATABASE_URL: "<encrypted_base64>"
  SECRET_KEY: "<encrypted_base64>"
```
- `env_public`: Plain text, committed safely.
- `env_secrets`: Encrypted via `npm run ci:env:encrypt`. CI decrypts at deploy time.

## Deployment Flow
1. Edit code + update `deploy.yml` secrets if needed (`npm run ci:env:encrypt`).
2. Push to feature branch.
3. Create Merge Request (pipeline auto-runs).
4. Pipeline: lint → test → security scan → deploy to Dokploy.
5. Dokploy syncs env vars from decrypted `.env` and deploys the app.
