# RASORAA

## Project overview

RASORAA is a responsive website concept for a pure vegetarian multicuisine restaurant. It presents the restaurant's food, culinary story, dining experiences, locations, and event spaces, and gives visitors interactive interfaces for exploring the menu and making reservation or event requests.

The project is a **client-side web application**. It currently focuses on the website experience and front-end interactions. It does not include a server, connected database, or live booking, messaging, newsletter, or authentication service. Success screens and booking references are generated in the browser for demonstration purposes and do not represent saved records or delivered messages.

## Languages

- **TypeScript** — application components, route pages, data models, and most application logic.
- **JavaScript** — project configuration files, including Vite, Tailwind CSS, and PostCSS configuration.
- **HTML** — the Vite entry document in `index.html`.
- **CSS** — global styling, Tailwind layers, responsive rules, and custom visual effects in `src/index.css` and component stylesheets.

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
- **pnpm** — package manager used by the repository lockfile and workspace file.

## Database and backend

**Database: none connected.** There are no database client dependencies, API routes, or server-side persistence flows in the root Vite application. Form data and reservation details remain in component state. To make bookings, enquiries, newsletter subscriptions, or accounts persistent, the project would need a backend/API and a database or an integration with an appropriate service.

## Features and functionality

### Homepage

- Bespoke restaurant landing experience with responsive navigation and editorial sections.
- Animated food presentation and visual gallery with category-style food stories.
- Interactive menu book and culinary time-capsule presentation.
- Sections describing signature dishes, restaurant philosophy, experiences, private events, and contact/location information.
- Quick booking/request interface with local confirmation state.

### Menu

- Browse dishes by category.
- Search dishes by name or description.
- Filter by dietary attributes such as vegetarian, gluten-free, and chef's signature.
- View dish descriptions, prices, images, and pairings.
- Interactive 3D menu-book components are also present in the project and used in the bespoke homepage experience.

### Reservations

- Multi-step reservation request interface for location, date, service/time, party size, and preferences.
- Displays a review and confirmation state with a generated reference.
- The route `/reservations` currently uses `ReservationSuite` in `src/components/ReservationSuite.tsx`.
- A second five-step flow exists in `src/components/reservations/ReservationFlow.tsx`, but it is not currently connected to the route.
- Submitting a reservation does not save it or contact a restaurant.

### Story and restaurant information

- Restaurant story, culinary philosophy, and brand content.
- Branch/location details, opening hours, contact links, and map embeds from configured data.
- Shared navigation, footer, and not-found page for the inner routes.

### Events and contact

- Private dining and event information with an event enquiry form.
- Contact form, branch selection, and FAQ interface.
- Forms validate input and display local success states; they do not send submissions to staff or a server.

### Login and newsletter interfaces

- Login page UI with password/OTP modes and a password recovery interaction.
- Footer newsletter signup interface.
- These are front-end demonstrations only. There is no real OTP delivery, account creation, login, recovery email, or mailing-list subscription.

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
| `/events` | Private dining information and enquiry form |
| `/contact` | Branch information, contact form, and FAQs |
| `/login` | Login, OTP, and password-recovery UI |
| Other paths | Not-found page |

The homepage has its own bespoke layout. The inner pages use a shared navigation and footer. A dismissible construction notice is displayed when the app starts.

## Project structure

```text
src/
  components/
    common/         Shared navigation, footer, buttons, badges, and headings
    home/           Reusable homepage sections
    menu/           Interactive 3D menu book and page materials
    reservations/   Five-step reservation flow and step components
    gallery/        Animated gallery and cover-flow presentation
    philosophy/     Culinary time-capsule presentation
    RasoraaExperience.tsx  Active bespoke homepage experience
    ReservationSuite.tsx   Reservation experience used by /reservations
  config/
    restaurant.config.ts   Branch, menu, story, event, and guest content
  data/
    menuData.ts            Dish and interactive book data for the homepage
  lib/
    utils.ts               Shared formatting and utility functions
  pages/                    Route-level page components
  types/                    Shared TypeScript models
  App.tsx                   Router, shared layout, and construction notice
  index.css                 Tailwind layers and global/custom styles
  main.tsx                  React application entry point
public/                      Logos, food photography, and visual assets
```

## Content sources and project scope

- The bespoke homepage reads dish and gallery content from `src/data/menuData.ts` and defines many of its visual sections in `src/components/RasoraaExperience.tsx`.
- Other content pages primarily use `RESTAURANT_CONFIG` in `src/config/restaurant.config.ts` for branch, menu, story, event, and FAQ content.
- Business details in these sources are not fully aligned. Some homepage content uses Indian contact details and rupee prices, while the centralized config contains fictional US branch details and USD prices. Verify all addresses, phone numbers, email addresses, opening hours, and prices before presenting the site as live restaurant information.
- The root project is the Vite app described here. `temp_extracted/` contains a separate Next.js scaffold and is not part of the root app's build. The nested `Rasoraa/` directory is also separate from the root `src/` tree.

## Setup and commands

Requirements: Node.js compatible with the installed Vite and TypeScript versions, and pnpm.

```bash
pnpm install
pnpm dev
```

Vite serves the app at `http://localhost:5173` by default.

```bash
pnpm build     # Type-check and create a production build in dist/
pnpm preview   # Serve the production build locally
```

## Deployment

`vercel.json` rewrites incoming paths to `index.html` so client-side routes can load on direct navigation. Build the application with `pnpm build` and deploy the generated `dist/` directory using a static host configured for that rewrite behavior.
