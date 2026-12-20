# CampusBite Supabase Database Foundation

This directory contains the PostgreSQL schema migration, Row Level Security (RLS) policies, transactional RPC functions, and demo seed data for **CampusBite**.

## Files

- `migrations/001_initial_schema.sql` — Creates all 11 tables, constraints, indexes, security triggers, transactional RPCs, and RLS policies.
- `seed.sql` — Inserts 4 clearly labelled `[DEMO]` restaurants, 24 demo menu items (6 per restaurant) with realistic INR prices, and sample lunch pickup slots.

## Schema Overview (11 Tables)

| Table | Purpose | Key Rules |
| --- | --- | --- |
| `profiles` | User profile linked to `auth.users(id)` | `role` in `('student','restaurant','admin')`; non-admins cannot change their own role |
| `restaurants` | Participating kitchens (`owner_id` links to `profiles`) | Active flag, owner-scoped management |
| `menu_items` | Dishes per restaurant with INR `price > 0` | Availability toggle, cascade delete with restaurant |
| `pickup_slots` | Scheduled campus hub pickup windows | `current_bookings <= capacity`, `end_time > start_time` |
| `orders` | Student advance orders with `pickup_code` | Server-computed totals, strict status transition trigger |
| `order_items` | Line items per order | Preserves historical `unit_price` and `subtotal` |
| `subscriptions` | Monthly/weekly dabba meal plans | `meals_per_week` (1–21), `end_date >= start_date` |
| `subscription_meals` | Per-day scheduled meal tracking | Unique `(subscription_id, meal_date)` |
| `group_orders` | Shared campus/hostel bulk orders | Statuses: `open`, `locked`, `submitted`, `cancelled` |
| `pickup_verifications` | Hub pickup audit log | `order_id` is `UNIQUE` to prevent duplicate verification |
| `notifications` | User alerts & order updates | Scoped to `user_id` |

## Transactional & Security Guarantees

1. **Atomic Order Creation (`public.create_order_with_items`)**: Locks the `pickup_slots` row (`FOR UPDATE`), verifies capacity, increments `current_bookings`, fetches authoritative `menu_items.price` values from the database, computes `subtotal` and `total_amount` on the server, and inserts `orders` + `order_items` in a single transaction.
2. **Duplicate Pickup Prevention (`public.verify_order_pickup`)**: Admin-only RPC that locks the order row, ensures `order_status = 'ready_for_pickup'`, inserts into `pickup_verifications` (enforced by a `UNIQUE` constraint on `order_id`), and updates `order_status` to `'picked_up'`.
3. **Role & Status Protection**: Triggers on `profiles` and `orders` prevent self-role escalation and unauthorized order status or price tampering.
4. **Row Level Security (RLS)**: Enabled on all 11 tables. Service-role credentials (`SUPABASE_SECRET_KEY`) remain strictly server-side.

---

## Setup & Execution Instructions

### 1. Open Supabase SQL Editor
1. Log in to your [Supabase Dashboard](https://supabase.com/dashboard) and select your CampusBite project.
2. In the left sidebar, click **SQL Editor**.
3. Click **New query**.

### 2. Run the Migration
1. Open `supabase/migrations/001_initial_schema.sql` from this repository.
2. Copy the entire contents and paste it into the Supabase SQL Editor.
3. Click **Run** (or press `Ctrl+Enter`).
4. Confirm the query completes without errors.

### 3. Insert Demo Seed Data
1. Open a new tab in the **SQL Editor**.
2. Copy the entire contents of `supabase/seed.sql` and paste it into the editor.
3. Click **Run**.
4. Confirm 4 `[DEMO]` restaurants, 24 menu items, and 8 pickup slots are inserted.

### 4. Verify All 11 Tables Were Created
Run the following read-only verification query in the SQL Editor:

```sql
select table_name
from information_schema.tables
where table_schema = 'public'
  and table_type = 'BASE TABLE'
order by table_name;
```

Confirm all 11 tables appear:
`group_orders`, `menu_items`, `notifications`, `order_items`, `orders`, `pickup_slots`, `pickup_verifications`, `profiles`, `restaurants`, `subscription_meals`, `subscriptions`.

### 5. Verify RLS Is Enabled on Every Table
Run the following read-only verification query in the SQL Editor:

```sql
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
order by tablename;
```

Confirm `rowsecurity` is `true` for all 11 tables.
