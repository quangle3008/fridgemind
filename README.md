This is an Admin Dashboard template built with [Next.js](https://nextjs.org), [Tailwind CSS](https://tailwindcss.com), and [shadcn/ui](https://ui.shadcn.com/).

## Features

- **Modern UI Shell**: Sidebar, Header, and PageContainer components.
- **Generic Demo Page**: Includes a filter bar, a data table with server actions, and a paginator.
- **Server Actions**: Example implementation for fetching data from the server.
- **Brand Identity**: Customizable color tokens and theme (Default: Brand Red `#D81221`).
- **Typography**: Optimized with [Roboto](https://fonts.google.com/specimen/Roboto) via `next/font/google`.

## Getting Started

First, run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

The application automatically redirects from `/` to `/demo`.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## CI/CD & Security

This template includes a built-in CI/CD pipeline and an asymmetric environment variable encryption system for secure deployments to **Dokploy**.

### 1. Environment Variables Encryption

To keep your secrets safe in the repository, we use an encrypted YAML file `deploy.yml`. This file contains secrets encrypted using a **Public Key** (`.ci.public.pem`) stored in the repository and decrypted by the CI pipeline using a **Private Key** stored in a protected GitLab variable.

**Workflow for Developers:**

1.  **Add/Update Secrets:**
    Use the encryption script to add or update secrets in `deploy.yml`. You can pass variables via the command line or have them read from a temporary environment file.
    ```bash
    npm run ci:env:encrypt
    ```
    *This updates the `env_encrypted` section in `deploy.yml`.*

2.  **Commit:**
    Commit and push the updated `deploy.yml` file. You do **not** need access to GitLab CI/CD variables to do this.

### 2. Automatic Deployment

When you push to the `main` branch, the GitLab pipeline will:
1.  **Decrypt** the secrets in `deploy.yml` using the `CI_PRIVATE_KEY` (automatically set up by the system).
2.  **Generate** a standard `.env` file containing both public and decrypted secret variables.
3.  **Build and Test** the application using this `.env` file.
4.  **Sync** the environment variables from `.env` directly to Dokploy.
5.  **Deploy** the latest version to your Dokploy instance.

### 3. Available Scripts

*   `npm run ci:env:encrypt`: Encrypts secrets into `deploy.yml` using the public key.
*   `npm run ci:env:decrypt`: Decrypts `deploy.yml` into `.env` (Requires `CI_PRIVATE_KEY` environment variable).
