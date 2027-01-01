# Storefront
A premium e-commerce platform built with Next.js and PostgreSQL.

## Getting Started

Copy the variables you need from [`.env.example`](.env.example) into `.env.local` (app) and `.env.test` (demo account passwords), then run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

Create the tables from the files in `migrations/`, in order. Run a single one with:

```bash
node scripts/run_migration.mjs 010_add_rate_limits.sql
```

Sign-in does not work until migration 010 has been applied.

## Demo accounts and admin

Visitors share two demo accounts, `satici@example.com` (Seller) and `alici@example.com` (Buyer). Create or refresh them with:

```bash
node --env-file=.env.local --env-file=.env.test scripts/seed_test_users.mjs
```

Their passwords come from `TEST_SELLER_PASSWORD` and `TEST_BUYER_PASSWORD`. A demo account can never become Admin, and visitors cannot change its name, password or role or see who bought its products.

The admin is the one registered account whose address equals `ADMIN_EMAIL`, spelled exactly as it was registered. If the variable is unset, nobody is an admin. That account switches to Admin from its Account page.

To set a new password for an existing account without the site running, put `RESET_EMAIL` and `RESET_PASSWORD` in `.env.local`, run the script, then remove them:

```bash
node --env-file=.env.local scripts/reset_password.mjs
```

`migrations/007_admin_moderation.sql` still names a past admin address. It is kept as it was applied; the role it sets has no effect unless `ADMIN_EMAIL` names the same account.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deployment

The demo is offline. `vercel.json` turns off automatic deployments, so pushing or merging to `main` does not publish anything.

To bring it back online:

1. Resume the database and apply every file in `migrations/`.
2. Set the variables from [`.env.example`](.env.example) in Vercel. The app does not run without `JWT_SECRET`, and nobody is an admin without `ADMIN_EMAIL`.
3. In Supabase Auth, keep "Confirm email" on and "Manual linking" off.
4. Remove `git.deploymentEnabled` from `vercel.json` and push to `main`.
