# RASORAA — Administrator Operations Manual & Database Recovery Runbook

**Prepared by:** Team StepUp Solutionz  
**For:** RASORAA Management & Kitchen Staff  

---

## 1. Accessing the Owner Admin Portal

- **Dedicated Admin Domain (Production):** `https://admin.<yourdomain>`
- **Direct Demo Path:** `https://<your-site>/owner-portal`
- **Credentials:** Sign in with your configured **Admin Username** and **Password**.
  *(Note: Never share these credentials publicly. Rotate the password after final handover.)*

---

## 2. Managing Live Kitchen & Table Orders (`Orders` Tab)

1. When a guest scans a table QR code (`/order?table=T01`–`T12`) or orders via **Order Online**, the order appears under **Orders** with its **Table Number**, **Customer Name**, **Mobile Number**, **Items**, and **Payment Status**.
2. Update order status as the kitchen progresses:
   - **`CONFIRMED`** → Order acknowledged by kitchen
   - **`PREPARING`** → Currently being cooked
   - **`READY`** → Triggers an instant **"Order Ready to Serve"** banner & audio chime on the guest's phone
   - **`COMPLETED`** → Served & closed
3. Guests can pay their bill via **PhonePe** directly from their active order screen once ready or after dining.

---

## 3. Managing Menu Items (`Menu` Tab)

- **Add Dish:** Click **Add Dish**, enter Dish Name, Category, Price (₹), Description, Dietary tags, and upload an image (automatically compressed for fast loading).
- **Edit / Update Price / Toggle Availability:** Click **Edit** on any dish to change its price, description, image, or availability. Changes reflect immediately on the main site and QR order menu.
- **Reorder / Delete:** Use the **Up / Down** controls to reorder dishes or **Delete** to remove discontinued items.

---

## 4. Managing Hero & Visual Chronicles Carousels (`Carousels` Tab)

- **Hero Showcase (`HERO`)** and **03 / Visual Chronicles (`GALLERY`)** cards are both editable from the **Carousels** tab.
- You can **Add** new cards, **Edit** images, titles, descriptions, and pricing, **Reorder** cards (Up / Down), or **Delete** cards.
- Saved changes sync immediately to the live homepage.

---

## 5. Table Reservations & Printable QR Codes

- **`Reservations` Tab:** View incoming table bookings (date, time slot, party size, Strict Jain preparation flag, patron name & phone) and update statuses (`CONFIRMED`, `SEATED`, `COMPLETED`, `CANCELLED`, `NO_SHOW`).
- **`QR Codes` Tab (or `/qr-codes`):** Generate and print table-specific QR codes (`T01`–`T12`). Each QR code opens `/order?table=TXX` directly on the guest's phone.

---

## 6. Automated Database Backups & Recovery Runbook

### Automated Daily Backups
- **Schedule:** Every day at **02:00 AM IST** (`20:30 UTC`) via GitHub Actions (`.github/workflows/db-backup.yml`).
- **Retention:** Each compressed PostgreSQL snapshot (`.dump`) is stored as a private GitHub Actions artifact for **30 days**.
- **Prerequisite:** Ensure `DATABASE_URL` is added under **GitHub Repository → Settings → Secrets and variables → Actions → Repository secrets**.
- **Manual Backup Anytime:** Go to **GitHub → Actions → Daily PostgreSQL Database Backup → Run workflow**.

### Step-by-Step Database Recovery (`pg_restore`)
1. Download the latest `.dump` artifact from **GitHub → Actions → Daily PostgreSQL Database Backup**.
2. Extract the `.dump` file (e.g., `rasoraa_db_YYYYMMDD_HHMMSS.dump`).
3. Restore to your Supabase PostgreSQL database using `pg_restore`:
   ```bash
   pg_restore --clean --if-exists --no-owner --no-acl -d "$DATABASE_URL" rasoraa_db_YYYYMMDD_HHMMSS.dump
   ```
4. Verify the restored tables (`MenuItem`, `MenuCategory`, `Order`, `Reservation`, `ShowcaseCard`) in Supabase Dashboard → Table Editor or by loading `/owner-portal`.

---

## 7. Google Analytics 4 (GA4) Setup

- Set `VITE_GA_MEASUREMENT_ID=G-XXXXXXXXXX` in **Vercel → Project Settings → Environment Variables** and redeploy to activate live visitor and page-view tracking.
