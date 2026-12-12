# Inventory

Inventory and order management for a small shoe business that sells through WhatsApp.

Live demo: https://benevolent-griffin-70dc90.netlify.app/ 

**Demo login** (fake data, resets periodically)

| Role | Email | Password |
| --- | --- | --- |
| Admin | demo-admin@example.com | Inv1$01% |
| Staff | demo-staff@example.com | Inv2$012% |

![Stock page](./app/assets/img/Screenshot%202026-12-12%20003405.png-invent.png)

## Why this exists

A friend sells shoes through WhatsApp. Customers send a screenshot of what they want, pay first, and the order goes out by courier, or they collect it themselves. She tracked stock by memory and notes, which meant selling pairs she no longer had, and not knowing what to restock.

I built this to learn how a backend works from end to end, and to solve a real problem for a real shop. It handles the awkward parts of her workflow: items that sell out before a customer pays, substitutions, refunds, and customers waiting for a size to come back.

## Features

=> Stock

- Products with variants by color and size, each with its own SKU and reorder level
- Stock is a ledger of movements (purchase, sale, return, damage, adjustment), so every number can be explained
- Low-stock flags, and stock recorded from one screen

=> Orders

- Record a paid order from a WhatsApp message, with courier or pickup
- Move orders through packed, shipped and delivered, oldest payment first
- Substitutions (item sent versus item requested), price differences and refunds
- A waitlist, so customers can be told when an item is back
- Cancelling an order puts its stock back

=> Reports

- Sales this week or month, compared with the previous period
- Best sellers, trending products, low stock, items that are not moving, and restock candidates
- CSV downloads for orders and stock

=> Accounts

- Admins and staff with different permissions
- No public sign-up: admins create accounts, reset passwords and deactivate people
- A responsive layout that works on a phone

## Engineering decisions

**Stock is derived, never stored.** There is no "quantity" column to overwrite. On-hand stock is the sum of a variant's movements. Sales, returns, damages and cancellations are all rows, which gives an audit trail for free and makes mistakes visible instead of silent.

**Two orders can't sell the last pair.** Recording an order happens in one database transaction. It locks the variants being sold (`SELECT ... FOR UPDATE`), always in the same order so two orders can't deadlock, checks stock, then writes the order and its movements together. If any line is short, nothing is saved. A script fires concurrent orders at limited stock to prove it (see below).

**Authorization happens on the server.** Hiding a button is a courtesy, not security. Every server action checks the session and the role, every page checks the session, and the CSV download route checks the role itself. Server actions are public endpoints, so each one is guarded individually.

**Status changes are conditional updates.** Moving an order forward is "update only if it's still in the status I expect". A double click or a stale tab can't skip a stage or restock a cancelled order twice.

**Expected problems are data, unexpected ones are errors.** Not enough stock or a duplicate SKU returns a clear message to the form. A database outage is still thrown.

**Money is stored as integer kobo.** No floating point rounding.

**Reports use Lagos time.** Weeks start on Monday in Lagos, even though the server runs in UTC.

**CSV exports are safe to open in Excel.** Free text such as customer names could start with `=` and run as a formula, so those cells are neutralised. Exports leave out phone numbers and addresses.

**Nothing is ever deleted.** Products are archived and orders are cancelled, because deleting would erase the history that explains the stock numbers.

## Data model

```mermaid
erDiagram
  PRODUCT ||--o{ VARIANT : has
  VARIANT ||--o{ STOCK_MOVEMENT : "ledger of"
  ORDER ||--|{ ORDER_ITEM : contains
  ORDER ||--o{ STOCK_MOVEMENT : causes
  VARIANT ||--o{ ORDER_ITEM : "sent as"
  VARIANT |o--o{ ORDER_ITEM : "requested as"
  VARIANT ||--o{ WAITLIST_ENTRY : "wanted by"

  PRODUCT {
    int id PK
    string brand
    string name
    string type
    int priceKobo
    datetime archivedAt
  }
  VARIANT {
    int id PK
    string color
    int size
    string sku UK
    int reorderLevel
  }
  STOCK_MOVEMENT {
    int id PK
    int quantityChange
    string reason
    datetime createdAt
  }
  ORDER {
    int id PK
    string customerName
    string deliveryChannel
    string status
    int priceAdjustmentKobo
    datetime paidAt
  }
  ORDER_ITEM {
    int id PK
    int quantity
    int unitPriceKobo
  }
  WAITLIST_ENTRY {
    int id PK
    string customerName
    int quantity
    int refundKobo
    string status
  }
```

Accounts and sessions are handled by Better Auth, which adds its own `user`, `session`, `account` and `verification` tables.

## Tech stack

- Next.js (App Router, Cache Components), React 19, TypeScript
- Tailwind CSS 4 and shadcn/ui
- PostgreSQL (Neon) with Prisma 7
- Better Auth, with its admin plugin for roles
- Unsplash API for the landing page photos

## Getting started

You need Node.js and a PostgreSQL database. A free Neon project works.

```bash
git clone <this repo>
cd <project folder>
npm install
cp .env.example .env    
npx prisma migrate deploy
npx prisma generate
```

| Variable | What it is |
| --- | --- |
| `DATABASE_URL` | Postgres connection string (the direct one) |
| `BETTER_AUTH_SECRET` | Session signing secret. Generate with `npx auth@latest secret` |
| `BETTER_AUTH_URL` | The app's address, `http://localhost:3000` locally |
| `UNSPLASH_ACCESS_KEY` | Optional. Enables the rotating landing page photos |
| `UNSPLASH_COLLECTION_ID` | Optional. Use a curated Unsplash collection instead of a search |

Public sign-up is disabled on purpose, so create the first admin from the command line and follow its prompts:

```bash
npx auth@latest create-admin
```

Then start the app:

```bash
npm run dev
```

### Demo data

```bash
npm run seed:demo
```

Fills the database with fake products, orders, a waitlist and stock movements. **It deletes all inventory data first**, so it asks you to type the database host before it does anything. Never run it against real data. Accounts are left alone.

## Proving the oversell protection

```bash
npx tsx scripts/concurrency-test.ts
```

It creates a temporary product with 4 units, fires 10 one-unit orders at it at the same moment, then checks three things: nothing sold beyond what existed, stock never went negative, and the books balance (starting stock minus accepted orders equals what's left). It cleans up after itself.

Try breaking it: comment out the block between the `row locks start` and `row locks end` markers in `lib/orders.ts` and run the test again. Without the lock, every order reads "4 in stock" before any of them writes, and the test fails.

![Concurrency test without the lock](./app/assets/img/Screenshot%202026-12-05%20133634-concurrency-test.png)
![Concurrency test with the lock](./app/assets/img/Screenshot%202026-12-05%20133756.png)

## Project structure

```text
app/
  (app)/          signed-in pages: stock, products, orders, waitlist, reports, users, account
  (auth)/         sign-in
  api/auth/       Better Auth handler
  page.tsx        public landing page
components/       UI and forms
lib/
  orders.ts       the order transaction (locking, stock check)
  reports.ts      report calculations
  session.ts      session and role helpers
  dates.ts        Lagos time ranges
  csv.ts          safe CSV output
prisma/           schema and migrations
scripts/          demo seed and the concurrency test
```

## Known limitations

- Product photos are a URL field. There is no image upload yet.
- Sales made without an order (recorded directly on the Stock page) have no price, so they count in unit totals but not in revenue.
- Reorder levels are edited per product, not in bulk across products.
- There is no email, so passwords are reset by an admin instead of by a link.
- Reports are calculated in application code. That's fine for one shop, and would move into SQL at larger scale.
- One location only.
- Verified by hand and with the concurrency script, but there are no automated UI tests yet.

## Credits

Landing page photos come from [Unsplash](https://unsplash.com) through its API, shown with the photographer's name.