# Wedding Planner

Self-hosted wedding planning web application built with **Next.js (App Router)**, **TypeScript**, **Drizzle ORM + SQLite**, and **Tailwind CSS**, designed around Apple's Human Interface Guidelines (*Clarity*, *Deference*, *Depth*).

All user accounts, wedding projects, vendor offers, guests, tasks, and backups live exclusively inside a local SQLite volume (`/data`) — nothing personal is hardcoded in the repository.

## Features

- **Multi-Project Support**: Plan one or multiple weddings, archive completed projects, or duplicate an existing project as a template.
- **Expense Calculator & Side-by-Side Comparison**:
  - Organize vendor quotes by category (Venue, Catering, Drinks, Wedding Cake, Music/DJ, Photography, Videography, Flowers & Decor, Attire, Hair & Make-up, Rings, Stationery, Ceremony, Transport, Accommodation, Guest Favors, Honeymoon, Misc., plus custom categories).
  - Flexible line-item calculation types:
    - **Flat fee**
    - **Per person** (single unit price across all guests, or custom price per age group with quick presets)
    - **Per hour** & **per unit / quantity**
    - **Percentage surcharge** (on all base items or scoped to specific categories)
    - **Discounts** (fixed amount or percentage)
    - **Optional add-ons** (toggleable on/off to explore scenarios live)
  - Every cost item carries its own cost category so all-inclusive venue packages align row-by-row with standalone catering quotes.
  - Side-by-side comparison table highlighting the lowest price per category and overall, cost per guest, difference to lowest, capacity warnings, star ratings, pros & cons.
  - Payment schedule tracking (deposits, balances, due dates, paid vs. open) for booked offers.
- **Guest List & Households**:
  - Configurable age groups per project (defaults: *Baby*, *Child*, *Adult*; extendable).
  - Track RSVP (`confirmed`, `pending`, `declined`), optional meal preference (`unknown`, `regular`, `vegetarian`, `vegan`), gluten-free flag, allergies, side, circle, contact details, and one-click household group RSVPs.
  - Switch per-person cost calculations between planned headcounts and live guest list numbers (*Confirmed + Pending*).
  - CSV export & import (UTF-8 BOM for Excel compatibility).
- **Tasks & Checklist**:
  - Built-in bilingual ~40-task wedding timeline template with due dates anchored relative to the wedding date, plus custom tasks and user assignment.
- **Lightweight Accounts & Audit Log**:
  - First-run account setup wizard (`/setup`), additional accounts via Settings, long-lived sessions (365 days), and a recent-changes audit feed on the project dashboard.
- **Bilingual UI (`DE` / `EN`) & Automatic System Light/Dark Mode**.
- **Automated Daily Backups**:
  - Consistent daily SQLite snapshots (`VACUUM INTO`) keeping the latest 14 backups in `/data/backups/`, plus one-click full JSON export.

## Quickstart (Docker Compose)

```bash
git clone https://github.com/alxmtzr/wedding-planner.git
cd wedding-planner
cp .env.example .env   # optional: customize PORT (default 8100) or TZ
docker compose up -d --build
```

Open `http://localhost:8100` (or `http://<your-server-ip>:8100` on your home network) to create the first account. All persistent data and daily backups are stored in `./data` (ignored by Git).

### Resetting a Forgotten Password

```bash
docker exec wedding-planner node dist-cli/reset-password.js <username> <new-password>
```

## Local Development

Requires **Node.js 22+** and **pnpm**:

```bash
pnpm install
pnpm dev              # http://localhost:3000
```

### Quality & Automated Tests

```bash
pnpm lint             # ESLint
pnpm typecheck        # TypeScript (strict)
pnpm test             # Vitest unit & SQLite integration tests
pnpm test:coverage    # Coverage report (100% line coverage in src/domain)
pnpm test:e2e         # Playwright end-to-end browser suite
```

## Project Structure

```text
src/
  domain/       # Pure, framework-free business logic (100% unit-tested)
  server/       # SQLite/Drizzle schema, migrations, auth, audit log, backup & services
  app/          # Next.js App Router pages, API routes & Server Actions
  components/   # Apple HIG UI primitives, responsive sheets & navigation shell
  i18n/         # Type-safe German (de) and English (en) dictionaries
  cli/          # Standalone password-reset CLI entry point
```
