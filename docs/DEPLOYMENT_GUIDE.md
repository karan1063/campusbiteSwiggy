# CampusBite Phase 20 — Deployment & Launch Readiness Guide

## 1. Recommended Hosting Platform
- **Frontend / API**: Vercel (native Next.js 16 App Router + Turbopack compatibility).
- **Database & Realtime**: Supabase PostgreSQL.

## 2. Required Production Environment Variables
Configure these in Vercel Project Settings (never commit `.env.local`):
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `AUTH_SESSION_SECRET` (strong random 32+ byte secret for HMAC cookie signing)
- Optional external notification keys (`RESEND_API_KEY`, `NOTIFICATION_FROM_EMAIL`, `TWILIO_*`, `WHATSAPP_*`)

## 3. Supabase Production Checklist
1. Apply migrations `001` through `026` in order.
2. Configure **Authentication -> URL Configuration** with your production HTTPS domain and `/login` callback URLs.
3. Disable or gate demo quick-fill login before opening to real students (`NEXT_PUBLIC_DEMO_MODE=false` if required).
4. Replace simulated payments (`upi_simulated`, `cash_on_pickup`) with a verified payment gateway (e.g. Razorpay/Stripe) before accepting real money.

## 4. Pre-Launch Verification
- `npx tsc --noEmit`
- `npm run lint`
- `npm run build`
- `GET /api/health` returns HTTP `200` (`status: "healthy"`).
