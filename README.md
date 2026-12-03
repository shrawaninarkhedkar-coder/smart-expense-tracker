# Smart Expense Tracker Web App

Full-stack personal finance and expense tracking PWA built with **React (Vite) + Tailwind CSS + Recharts** on the frontend and **Express + Prisma + PostgreSQL + JWT + Zod** on the backend.

## Architecture
- `apps/api`: Express REST API (`/auth`, `/categories`, `/transactions`, `/budgets`, `/recurring`, `/import`, `/reports`, `/notifications`), Prisma schema, FX converter, keyword auto-categorizer, and `node-cron` recurring worker.
- `apps/web`: Responsive React PWA (`manifest.webmanifest`, `sw.js`) with cashflow area & category donut charts, budget burn progress bars, CSV statement importer, and receipt OCR stub.
- `docker-compose.yml`: PostgreSQL 16 + API + Web containers.

## Quick Start (Docker)
```bash
docker compose up --build
```
- Web UI: `http://localhost:5173`
- API Health: `http://localhost:3001/health`

## Local Development
1. Start PostgreSQL and configure `apps/api/.env` from `apps/api/.env.example`.
2. Install dependencies & push schema:
   ```bash
   npm --prefix apps/api install
   npx --prefix apps/api prisma generate
   npx --prefix apps/api prisma db push
   npm --prefix apps/web install
   ```
3. Run API & Web:
   ```bash
   npm run dev:api
   npm run dev:web
   ```

## Tests
```bash
npm run test:api
npm run test:web
```
