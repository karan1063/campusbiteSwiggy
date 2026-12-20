# CampusBite Production Backup, Recovery & External Notification Guide

## 1. Database Backup & Recovery Strategy (Supabase PostgreSQL)
- **Automated Daily Backups**: Enable Supabase Pro daily backups and Point-in-Time Recovery (PITR) before production launch.
- **Migration Discipline**: All schema changes live in `supabase/migrations/001_*.sql` through `026_*.sql` and are idempotent (`IF NOT EXISTS`, `CREATE OR REPLACE`).
- **Pre-Migration Snapshot**: Always take a manual Supabase backup (`pg_dump` or Dashboard Backup) before applying new migrations.
- **Recovery Runbook**:
  1. Verify `/api/health` status.
  2. If a bad migration occurs, restore to the latest PITR timestamp in Supabase Dashboard.
  3. Re-verify RLS policies (`pg_policies`), triggers (`trg_orders_*`), and `financial_ledger` consistency.

## 2. External Notification Provider Configuration
In-app notifications work out of the box via Supabase Realtime and `public.notifications`. External channels are strictly gated on environment variables and are never simulated:

| Channel | Provider | Required Env Vars |
| --- | --- | --- |
| Email | Resend | `RESEND_API_KEY`, `NOTIFICATION_FROM_EMAIL` |
| SMS | Twilio | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` |
| WhatsApp | Meta Cloud API | `WHATSAPP_CLOUD_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` |
