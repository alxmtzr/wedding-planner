<div align="center">

# Wedding Planner

**A clean, self-hosted wedding planning app for budgets, vendor comparisons, guest lists & timelines.**

[![CI](https://github.com/alxmtzr/wedding-planner/actions/workflows/ci.yml/badge.svg)](https://github.com/alxmtzr/wedding-planner/actions/workflows/ci.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-WAL-003B57?logo=sqlite&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Ready-2496ED?logo=docker&logoColor=white)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)

Built for couples who want to plan their wedding privately on a home server — accessible from both smartphones and laptops, designed around Apple's Human Interface Guidelines (*Clarity*, *Deference*, *Depth*), and switchable between **English** and **German**.

</div>

---

## Screenshots

### Project Dashboard
At-a-glance countdown, live budget ring (*planned*, *booked*, *paid*, *remaining*), guest RSVP & headcount summary, upcoming tasks, upcoming vendor payments, and a collaborative recent-changes feed.

![Project Dashboard](docs/screenshots/dashboard.png)

### Side-by-Side Vendor Comparison & Offer Calculator
Compare competing venues, caterers, photographers, or DJs side by side. Line items align automatically by cost category — so an all-inclusive venue quote compares cleanly against standalone venue + catering quotes.

| Side-by-Side Comparison | Interactive Offer Calculator |
| :---: | :---: |
| ![Side-by-Side Comparison](docs/screenshots/comparison.png) | ![Offer Calculator](docs/screenshots/calculator.png) |

### Guest List, Households & Mobile Experience
Manage guests by configurable age groups (*Baby*, *Child*, *Adult*, or custom), dietary needs, and households — with a responsive bottom tab bar on smartphones.

| Guest List & Group RSVPs | Smartphone View |
| :---: | :---: |
| ![Guest List](docs/screenshots/guests.png) | <img src="docs/screenshots/mobile.png" alt="Mobile Dashboard" width="280" /> |

---

## Highlights

- **Flexible Expense Calculator**:
  - Supports **flat fees**, **per-person** pricing (single unit price or custom price per age group with 1-click presets), **per-hour** rates, **per-unit** quantities, **percentage surcharges** (scoped to all or selected categories), **fixed/percentage discounts**, and toggleable **optional add-ons**.
  - Headcount basis switches seamlessly between early **planned counts** and live **guest list numbers** (*Confirmed + Pending*), with optional per-offer minimum guarantees.
  - **Payment schedule** tracking (deposits, installments, due dates, paid vs. open) on booked offers.
- **Side-by-Side Offer Comparison**:
  - Highlights the lowest price per category and overall, computes cost per guest and difference to lowest, warns on capacity overruns, and displays star ratings plus pros & cons.
- **Guest List & Households**:
  - Track RSVP (`confirmed`, `pending`, `declined`), optional meal preference (`unknown`, `regular`, `vegetarian`, `vegan`), gluten-free flag, allergies, side, circle, contact details, and one-tap household RSVPs.
  - Excel-ready UTF-8 **CSV import & export**.
- **Wedding Timeline Checklist**:
  - Ships with a bilingual ~40-task checklist whose due dates automatically anchor relative to your wedding date, plus custom tasks and user assignments.
- **Multi-Project & Template Support**:
  - Manage one or multiple weddings/events, archive finished projects, or duplicate a project's categories, budgets, and checklist as a template.
- **Home-Network Accounts & Audit Log**:
  - Lightweight first-run setup (`/setup`), additional partner accounts in Settings, 365-day rolling sessions, and full attribution in the dashboard activity feed.
- **Zero External Dependencies & Automated Backups**:
  - Runs as **one Docker container** backed by a single **SQLite (WAL)** file in `/data`, with automatic daily `VACUUM INTO` backups (retaining the latest 14 snapshots) and one-click JSON export.

---

## Quickstart (Docker Compose)

```bash
git clone https://github.com/alxmtzr/wedding-planner.git
cd wedding-planner
cp .env.example .env   # optional: customize PORT (default 8100) or TZ
docker compose up -d --build
```

Open **`http://localhost:8100`** (or `http://<your-server-ip>:8100` on your LAN) to create the first account. All accounts, projects, and daily backups stay strictly inside `./data` (git-ignored).

### Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `8100` | Host port mapped to container port `3000` in `docker-compose.yml` |
| `DATABASE_PATH` | `/data/wedding.db` | Path to the SQLite database file inside the container |
| `TZ` | `Europe/Berlin` | Time zone for countdown calculations and daily backup timestamps |
| `COOKIE_SECURE` | `false` | Set to `true` when serving behind an HTTPS reverse proxy |

### Password Reset via CLI

If an account password is forgotten, reset it directly on the host:

```bash
docker exec wedding-planner node dist-cli/reset-password.js <username> <new-password>
```

---

## Local Development & Testing

Requires **Node.js 22+** and **pnpm**:

```bash
pnpm install
pnpm dev              # Start dev server on http://localhost:3000
```

All core calculation logic (`src/domain`) is pure, framework-free TypeScript with **100% line coverage**, complemented by SQLite service integration tests and Playwright end-to-end browser tests. Every push and pull request to `main` runs the full suite via GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)):

```bash
pnpm lint             # ESLint
pnpm typecheck        # TypeScript (strict)
pnpm test             # Vitest unit & SQLite integration tests
pnpm test:coverage    # V8 coverage report
pnpm test:e2e         # Playwright end-to-end browser flow
```

## Architecture

```text
src/
  domain/       # Pure business logic: money, headcount, offers, comparison, budget, CSV (100% tested)
  server/       # Drizzle SQLite schema & migrations, Argon2id auth, audit log, daily backup, services
  app/          # Next.js App Router pages, Server Actions & export/health endpoints
  components/   # Apple HIG UI components, responsive bottom sheets & navigation shell
  i18n/         # Type-safe English (en) and German (de) dictionaries
  cli/          # Standalone password-reset CLI
```

## License

Released under the [MIT License](./LICENSE).
