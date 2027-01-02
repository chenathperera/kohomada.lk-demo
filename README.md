# Kohomada.lk

A local business directory for Sri Lanka, starting in Weliweriya. The public site, API and admin panel are one Next.js app.

The workflow: an owner registers a business, it is saved as **pending**, and an admin approves or rejects it. Approved businesses appear on the site, and their owners can sign in to the business dashboard.

## Run it locally

You need Node.js 22.x and MongoDB running on your computer.

```bash
npm install
```

Copy `.env.example` to `.env.local` and fill in `MONGODB_URI` and `AUTH_SECRET`. Then create your admin account and start the site:

```bash
npm run create-admin
npm run dev
```

- Website: http://localhost:4000
- Admin panel: http://localhost:4000/admin

| Command | What it does |
|---|---|
| `npm run dev` | Starts the site for development |
| `npm run build` and `npm start` | Builds and runs the production version |
| `npm run lint` and `npm run typecheck` | Check the code |
| `npm run create-admin` | Creates an admin, or resets the password of an existing one |
| `npm run create-admin:production` | Creates the Atlas admin with hidden local password input |

To go live, follow [DEPLOYMENT.md](DEPLOYMENT.md).

## Where things are

| Path | Contents |
|---|---|
| `src/site.html` | What every public page shares: header, business profile, registration, sign-in, dashboard and footer |
| `src/screens` | The home page, the category page and the jobs page: markup and script of each |
| `src/*.js`, `src/*.css` | The scripts the pages share, starting at `src/app.js`, and the styles |
| `lib/site-markup.ts` | Puts the pages together at build time. Restart `npm run dev` after editing an `.html` file |
| `src/listings.js`, `src/gallery.js` | The business cards, and the photos on them |
| `src/owner.js` | Registration, owner sign-in and the business dashboard |
| `app/(public)` | The public addresses: `/`, `/categories`, `/categories/<slug>` and `/jobs` |
| `app/admin`, `components/admin` | Admin panel |
| `app/api` | API routes |
| `lib`, `models` | Database, validation, sign-in and data models |
| `config/locations.ts` | The built-in towns and the default town. More towns can be added under Admin > Locations |
| `config/categories.ts` | The categories: names, addresses, texts and search words. A category added here gets its own page and a place in the registration form |
| `public/category-icons` | The 3D pictures on the home page, one `<slug>.webp` for each of `HOME_CATEGORIES`. Their alt texts are `picture` in `config/categories.ts` |
| `config/jobs.ts` | Job categories and types |
| `config/registration.ts` | Business types, payment methods and form limits |
| `config/names.ts` | How category, district and town names are compared: capitals, spaces and hyphens do not count |
| `config/testimonials.ts` | The testimonials on the home page. These are labelled samples for the demo |
| `src/sample-listings.js`, `public/sample-listings` | Three sample barber shops for the demo, and their pictures |
| `legacy` | The old static entry page and server, kept for reference and not used |

## Good to know

- **Registration fields** are defined once in `lib/validation.ts`. The server rejects anything else.
- **Public fields** are listed in `toPublic` in `lib/businesses.ts`. New fields stay private until added there. The owner's name, email, BR number and business type are for admins only.
- **Owner accounts** are in the `businessowners` collection, one per business, with a bcrypt password hash. Owners and admins sign in separately, with different cookies. Only owners of approved businesses get a session.
- **The same email** cannot register twice. If a business is deleted from the database, its email can be used again.
- **Limits:** 20 registrations an hour and 30 owner sign-ins in 15 minutes from one connection, and 5 wrong passwords lock an account for 15 minutes. Counters are in `ratelimits` and MongoDB removes them by itself.
- **Logos** are kept in Cloudinary and uploaded by the server only, see [CLOUDINARY.md](CLOUDINARY.md). Until the three `CLOUDINARY_*` settings exist, the form says that logo upload is not available. An owner can replace or remove the logo in the dashboard, and the old file is then deleted from Cloudinary. `npm run test:logos` runs the offline tests.
- **Location photos** are set under Admin > Locations: three photos for a town. Visitors who choose that town see them behind the home page hero (`src/hero.js`), and everyone else sees the normal hero. The chosen town is remembered in the browser.
- **Only approved records are shown.** Lists that have nothing to show say so.
- **The six testimonials on the home page are samples.** The people do not exist and each card says "Sample testimonial". They are not in the database and count towards no rating. Replace them with real ones, or remove them, before the real launch.
- **Three barber shops, in the home page directory and on the Barber shops page, are samples.** They do not exist, and each card says "Sample listing". They follow the real businesses of Weliweriya and are only in `src/sample-listings.js`: the database, the API and the number of businesses know nothing of them, and their buttons only open a note that says so. Empty `SAMPLES` in that file before the real launch.
- **A business in the wrong category** is moved under Admin > Businesses > the business > Category. Nothing else in its record changes.
- **Vacancies** are posted by owners of approved businesses in their dashboard, up to 10 each, and shown on `/jobs`. People apply by phone or WhatsApp; the site stores no applications.
- **Bookings and enquiries** open WhatsApp with a prepared message. The site does not store them.
- **The business dashboard** shows the signed-in owner their own listing. Under My business they change the logo, the profile image, up to 6 services, the social links, and the photos and their order. Ranking, reviews and views stay empty until those features exist.
- **No ratings yet.** Cards say "No reviews yet", because customers cannot write reviews. The server refuses a rating or a review sent by an owner.
- **Not built yet:** password reset, email messages, customer reviews, and changing the registration details, such as the name, address or hours, from the dashboard.
