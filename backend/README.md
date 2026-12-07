# Rasoraa backend

This is a separate NestJS API for the Rasoraa React/Vite website. It uses PostgreSQL with Prisma.

## Local setup (Windows PowerShell)

Run these commands from the backend directory. Docker Desktop must be running for the local database.

    Copy-Item .env.example .env
    npm.cmd install
    npm.cmd run db:up
    npm.cmd run db:migrate -- --name init
    npm.cmd run db:seed
    npm.cmd run start:dev

The API listens on http://localhost:3001.

## Initial endpoints

- GET /api/health - API health.
- GET /api/menu - active categories and available dishes with prices in paise.
- POST /api/orders - creates a dine-in QR, delivery, or takeaway order. Prices are read from PostgreSQL, not trusted from the browser.
- POST /api/reservations - stores a booking request for up to 10 guests.

For QR orders, send channel "DINE_IN_QR" and a seeded table code such as "T03". For delivery orders, send channel "ONLINE_DELIVERY" and a delivery address. The seed imports categories and dishes from the existing frontend menu and creates table codes T01-T20.

## Current limits

Payment records and provider event fields are in the schema, but no payment gateway is connected yet. Delivery status/tracking fields are stored, but there is no driver app or live location feed yet. Petpooja POS sync, customer OTP authentication, and staff authentication/admin order endpoints are future integration work. Until those are implemented, orders are saved locally in this database and do not reach the kitchen/Petpooja automatically.

Delivery fees and tax are currently zero and need the restaurant's rules before real checkout. Reservations are stored as requests; availability and double-booking checks are not implemented yet. The local_dev_only password is for the local Docker database only. Set a strong secret and a production database URL before deploying.
