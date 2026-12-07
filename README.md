# RASORAA

## Project overview

RASORAA is a responsive restaurant website for a pure vegetarian restaurant in Puducherry. It combines the public restaurant experience with a NestJS API and PostgreSQL database for the live order menu, QR table ordering, online delivery orders, reservations, phone sign-in, customer order history, and staff operations.

## Languages

- **TypeScript** — application components, route pages, data models, and most application logic.
- **JavaScript** — project configuration files, including Vite, Tailwind CSS, and PostCSS configuration.
- **HTML** — the Vite entry document in `index.html`.
- **CSS** — global styling, Tailwind layers, responsive rules, and custom visual effects in `src/index.css` and component stylesheets.
- **SQL (PostgreSQL)** — persistent application data managed through Prisma migrations and models.

## Frameworks, libraries, and tools

- **React 18** — component-based user interface.
- **Vite 5** — local development server and production bundler.
- **React Router 6** — client-side page routing.
- **TypeScript 5** — static typing for application code.
- **Tailwind CSS 3** — utility-based styling and design tokens.
- **Framer Motion 11** — page, menu, modal, and content animations.
- **Three.js** — rendering for the interactive 3D menu book.
- **React Hook Form** — form state and submission handling.
- **Zod** and `@hookform/resolvers` — schema-based validation on selected forms.
- **Lucide React** — interface icons.
- **PostCSS** and **Autoprefixer** — CSS processing and browser prefixing.
- **NestJS 11** — modular REST API in `backend/`.
- **Prisma 6** — PostgreSQL ORM, schema, migration, and seed tooling.
- **PostgreSQL 16** — relational database, run locally through Docker Compose.
- **class-validator** and **class-transformer** — request DTO validation and transformation in the API.
- **JWT** — customer/staff session tokens in HttpOnly cookies.
- **Docker Desktop / Docker Compose** — local PostgreSQL container and persistent volume.
- **npm** — supported for installing and running the frontend and backend. The root also includes a pnpm lockfile; pnpm is optional.

## Database and backend

The backend is a separate NestJS app under `backend/`. The frontend's shared API helper, `src/lib/api.ts`, sends same-origin requests to `/api/*`. During local development, the proxy in `vite.config.ts` forwards these requests to NestJS at `http://127.0.0.1:3001`. NestJS sets the `/api` prefix in `backend/src/main.ts` and uses Prisma Client through `backend/src/prisma/prisma.service.ts`. Prisma reads `DATABASE_URL` from `backend/.env` and connects to PostgreSQL on host port `5433`.

The Docker Compose service is defined in `backend/docker-compose.yml`: PostgreSQL container port `5432` is published as `localhost:5433`, with data persisted in the `rasoraa-postgres` Docker volume. Menu seed data is imported from `src/data/officialMenuList.ts` and creates 20 table codes (`T01`–`T20`).

## Features and functionality

### Homepage

- Bespoke restaurant landing experience with responsive navigation and editorial sections.
- Animated food presentation and visual gallery with category-style food stories.
- Interactive menu book and culinary time-capsule presentation.
- Sections describing signature dishes, restaurant philosophy, experiences, private events, and contact/location information.
- Quick booking/request interface with local confirmation state.

### Menu

- `/menu` presents the restaurant's interactive menu book.
- The ordering menu browses available dishes by database category, searches dish names, shows current INR prices, and lets customers expand/collapse categories and maintain a cart.
- Interactive 3D menu-book components are also used in the bespoke homepage experience.

### Reservations

- The `/reservations` page checks live table availability by date, time, and party size before submitting.
- The reservation location is **39, Ambalathadayar Madam St, opposite YES BANK, Heritage Town, Puducherry, 605001**.
- Reservations are saved in PostgreSQL, assigned to an active table, and limited to 10 guests. The API serializes booking creation by date to prevent conflicting assignments.
- New requests start with `REQUESTED`; authorized staff can update reservation status in `/staff`.

### Story and restaurant information

- Restaurant story, culinary philosophy, and brand content.
- Branch/location details, opening hours, contact links, and map embeds from configured data.
- Shared navigation, footer, and not-found page for the inner routes.

### Events and contact

- Private dining and event information with an event enquiry form.
- Contact form, branch selection, and FAQ interface.
- Forms validate input and display local success states; they do not send submissions to staff or a server.

### Phone sign-in, order history, and staff tools

- `/login` requests and verifies a one-time phone code against the API. The API stores a hashed OTP challenge and issues an HttpOnly JWT session cookie.
- Local OTP delivery is development-only: the code is printed in the backend terminal. A real SMS provider must be configured before production.
- Authenticated customers can see their own order history and delivery status at `/login`; the history API requires a valid session.
- `/staff` provides role-protected tools for order status, reservation status, and menu item availability. Staff/admin roles are assigned by phone numbers configured in `STAFF_PHONES` or `ADMIN_PHONES`.

### Accessibility and responsive behavior

- Responsive layouts for desktop, tablet, and mobile widths.
- Interactive controls use semantic elements and several components include labels and dialog attributes.
- Motion-aware behavior is used for the construction notice, including reduced-motion preference support.

## Pages and routes

| Path | Functionality |
| --- | --- |
| `/` | Bespoke restaurant homepage and brand experience |
| `/menu` | Searchable and filterable menu |
| `/story` | Restaurant story and culinary philosophy |
| `/reservations` | Reservation request interface |
| `/order?table=T03` | QR table menu and dine-in order checkout |
| `/online-order` | Delivery menu, cart, address, and pay-on-delivery checkout |
| `/qr-codes` | Printable QR codes for table IDs `T01`–`T20` |
| `/staff` | Staff dashboard; API actions require staff/admin role |
| `/contact` | Redirects to the homepage contact section |
| `/login` | Phone OTP sign-in and protected order history |
| Other paths | Not-found page |

The homepage has its own bespoke layout. The inner pages use a shared navigation and footer. A dismissible construction notice is displayed when the app starts.

## Project structure

```text
start-project.ps1             One-command Windows startup helper
stop-project.ps1              Stops this checkout's app processes and database container
src/
  components/
    common/         Shared navigation, footer, buttons, badges, and headings
    home/           Reusable homepage sections
    menu/           Interactive 3D menu book and page materials
    reservations/   Five-step reservation flow and step components
    gallery/        Animated gallery and cover-flow presentation
    philosophy/     Culinary time-capsule presentation
    RasoraaExperience.tsx  Active bespoke homepage experience
    ReservationSuite.tsx   Legacy reservation suite; active route is the API-connected ReservationsPage
  config/
    restaurant.config.ts   Restaurant display configuration
  data/
    menuData.ts            Dish and interactive book data for the homepage
  lib/
    api.ts                  Shared API client and INR price formatter
    utils.ts                Shared formatting and utility functions
  pages/                    Website, QR/online ordering, login, and staff pages
  types/                    Shared TypeScript models
  App.tsx                   Router, shared layout, and construction notice
  index.css                 Tailwind layers and global/custom styles
  main.tsx                  React application entry point
public/                      Logos, food photography, and visual assets
backend/
  prisma/schema.prisma       PostgreSQL schema
  prisma/migrations/         Versioned database migrations
  prisma/seed.mjs            Menu and table seed script
  src/auth/                  OTP, sessions, and role guards
  src/menu/                  Menu API
  src/orders/                Order creation and database pricing
  src/reservations/          Availability and reservation creation
  src/staff/                 Staff operations endpoints
  src/me/                    Protected customer order history
  src/prisma/                Shared Prisma service
```

## Content sources and project scope

- The bespoke homepage reads dish and gallery content from `src/data/menuData.ts` and defines many of its visual sections in `src/components/RasoraaExperience.tsx`.
- Other content pages primarily use `RESTAURANT_CONFIG` in `src/config/restaurant.config.ts` for branch, menu, story, event, and FAQ content.
- Business details in these sources are not fully aligned. Some homepage content uses Indian contact details and rupee prices, while the centralized config contains fictional US branch details and USD prices. Verify all addresses, phone numbers, email addresses, opening hours, and prices before presenting the site as live restaurant information.
- The root project is the Vite app described here. `temp_extracted/` contains a separate Next.js scaffold and is not part of the root app's build. The nested `Rasoraa/` directory is also separate from the root `src/` tree.

## Setup and commands

Requirements: Node.js 20 or newer, npm, and Docker Desktop with Docker Compose. Install frontend dependencies from the repository root; install backend dependencies separately in `backend/`. You can use `npm.cmd` in Windows PowerShell when `npm` does not resolve to the Windows command shim.

### One-command start (Windows)

Start Docker Desktop, wait for it to finish loading, then run this from the project root:

```powershell
.\start-project.ps1
```

The script creates `backend/.env` from the sample only when no `.env` exists, installs missing dependencies, starts PostgreSQL, applies pending migrations, seeds the menu if the database is empty, and opens the frontend and API in separate PowerShell windows. It then opens `http://localhost:5173` in your browser. Keep the two app windows open while using the site.

If Windows blocks the script because of the current PowerShell execution policy, run:

```powershell
powershell.exe -ExecutionPolicy Bypass -File .\start-project.ps1
```

To stop the whole project, open PowerShell in the repository root and run:

```powershell
.\stop-project.ps1
```

It stops this checkout's Node processes and PostgreSQL container. The Docker data volume is retained. You can also stop an individual app by pressing **Ctrl+C** in its terminal.

## Deployment

`vercel.json` rewrites incoming paths to `index.html` so client-side routes can load on direct navigation. Build the frontend with `npm.cmd run build` and deploy the generated `dist/` directory using a static host configured for client-side routes. The local Vite `/api` proxy is not included in a production build; configure a production `/api` reverse proxy or API base URL when deploying the backend separately.

## Backend development

### First-time database and API setup

Start Docker Desktop. Open PowerShell in the repository's `backend/` directory:

```powershell
cd C:\Users\yashwanth\Desktop\Rasoraa\backend
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd install
npm.cmd run db:up
npm.cmd run db:migrate -- --name init
npm.cmd run db:seed
npm.cmd run start:dev
```

Leave the API terminal running. It listens at `http://localhost:3001`; `http://localhost:3001/api/health` is the health endpoint. For later starts, use `npm.cmd run db:up` and `npm.cmd run start:dev`; do not repeat migration and seed unless needed.

### Start the frontend

Open a second terminal in the repository root:

```powershell
cd C:\Users\yashwanth\Desktop\Rasoraa
npm.cmd install
npm.cmd run dev
```

Open `http://localhost:5173`. Vite forwards browser requests for `/api/*` to the NestJS API on port 3001. On a phone connected to the same Wi-Fi, use the computer's LAN IP with port 5173; ensure the firewall permits the connection.

### Useful commands

```powershell
# From the repository root: frontend production build and TypeScript check
npm.cmd run build

# From backend/: compile the API
npm.cmd run build

# From backend/: inspect the database with Prisma Studio
npm.cmd run db:studio

# From backend/: stop PostgreSQL; its named data volume is retained
npm.cmd run db:down
```

Use `Ctrl+C` to stop either development server. Avoid `docker compose down -v` unless you intend to remove the local database volume and its data.

## Local database credentials

These are development-only values defined by `backend/.env.example` and `backend/docker-compose.yml`:

| Setting | Value |
| --- | --- |
| Database | `rasoraa` |
| Username | `rasoraa` |
| Password | `local_dev_only` |
| Host / host port | `localhost:5433` |
| PostgreSQL container port | `5432` |
| Schema | `public` |
| `DATABASE_URL` | `postgresql://rasoraa:local_dev_only@localhost:5433/rasoraa?schema=public` |

Put the connection string in `backend/.env`. The `.env` file is ignored by Git and should not be committed. These placeholder credentials are only for the local Docker database; use private secrets and a secure database in shared or production environments.

Other backend environment settings:

- `PORT=3001` — NestJS API port.
- `WEB_ORIGIN=http://localhost:5173` — allowed browser origin for credentialed requests.
- `JWT_SECRET` and `OTP_HASH_SECRET` — local placeholder secrets for sessions and OTP hashing. Replace them outside local development.
- `OTP_PROVIDER=console` — local-only delivery; the code is printed in the backend terminal. A real SMS provider has not been configured.
- `STAFF_PHONES` and `ADMIN_PHONES` — comma-separated authorized numbers, preferably including country code, e.g. `+919876543210`.

## Database tables and models

The Prisma schema is `backend/prisma/schema.prisma`. It defines `User`, `UserAddress`, `OtpChallenge`, `MenuCategory`, `MenuItem`, `MenuPriceHistory`, `RestaurantTable`, `Order`, `OrderItem`, `OrderStatusHistory`, `Reservation`, `Payment`, `PaymentEvent`, `Delivery`, and `DeliveryLocation`. Menu/order amounts use integer paise in storage and are formatted as Indian rupees in the UI.

## Backend API routes

Every route is prefixed with `/api`.

| Method | Endpoint | Purpose / access |
| --- | --- | --- |
| `GET` | `/health` | Health check. |
| `GET` | `/menu` | Active categories and available menu items with current prices. |
| `POST` | `/orders` | Save a QR, online-delivery, or takeaway order. Prices are calculated from database values. |
| `GET` | `/reservations/availability?date=YYYY-MM-DD&timeSlot=7:30%20PM&guests=2` | Check table availability. |
| `POST` | `/reservations` | Save a reservation request, max 10 guests. |
| `POST` | `/auth/otp/request` | Request a phone OTP. |
| `POST` | `/auth/otp/verify` | Verify the OTP and issue a session cookie. |
| `POST` | `/auth/logout` | Clear the current session. |
| `GET` | `/auth/me` | Read the signed-in account. |
| `GET` | `/me/orders` | Private order history; requires a valid session cookie. |
| `GET` | `/staff/orders` | Staff/admin order list. |
| `PATCH` | `/staff/orders/:id/status` | Staff/admin order status update and history entry. |
| `GET` | `/staff/reservations` | Staff/admin reservation list. |
| `PATCH` | `/staff/reservations/:id/status` | Staff/admin reservation status update. |
| `GET` | `/staff/menu-items` | Staff/admin menu list. |
| `PATCH` | `/staff/menu-items/:id/availability` | Staff/admin availability toggle. |

## Integration limits and production notes

- **Payments:** no gateway is integrated. QR checkout is pay-at-restaurant; delivery checkout is pay-on-delivery. Payment-related schema exists, but the app does not collect or process online payments.
- **SMS:** OTP is printed in the API terminal during local development. Configure an SMS provider before real customer sign-in by phone.
- **POS:** Petpooja and other kitchen/POS systems are not connected. Orders are saved in PostgreSQL and visible in the staff dashboard but are not automatically transmitted to a kitchen terminal.
- **Delivery:** delivery/order status is stored and shown in customer order history. There is no courier dispatch, driver app, or live GPS feed. Delivery fees and taxes currently default to zero and require the restaurant's policy.
- **Production:** configure a deployed API/database, production JWT and OTP secrets, an SMS provider, and a production `/api` proxy or API URL. Do not use the sample DB password or sample secrets in production.
- Verify restaurant details and legacy page copy against current business information before publishing.
