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
| `src/site.html`, `src/*.js`, `src/*.css` | The public site: the original markup, scripts and styles |
| `src/owner.js` | Registration, owner sign-in and the business dashboard |
| `app/(public)` | The page that serves the public site |
| `app/admin`, `components/admin` | Admin panel |
| `app/api` | API routes |
| `lib`, `models` | Database, validation, sign-in and data models |
| `config/locations.ts` | The built-in towns and the default town. More towns can be added under Admin > Locations |
| `config/categories.ts` | Registration categories, and the home page category each one appears under |
| `config/registration.ts` | Business types, payment methods and form limits |
| `legacy` | The old static entry page and server, kept for reference and not used |

## Good to know

- **Registration fields** are defined once in `lib/validation.ts`. The server rejects anything else.
- **Public fields** are listed in `toPublic` in `lib/businesses.ts`. New fields stay private until added there. The owner's name, email, BR number and business type are for admins only.
- **Owner accounts** are in the `businessowners` collection, one per business, with a bcrypt password hash. Owners and admins sign in separately, with different cookies. Only owners of approved businesses get a session.
- **The same email** cannot register twice. If a business is deleted from the database, its email can be used again.
- **Limits:** 20 registrations an hour and 30 owner sign-ins in 15 minutes from one connection, and 5 wrong passwords lock an account for 15 minutes. Counters are in `ratelimits` and MongoDB removes them by itself.
- **Logos** are kept in Cloudinary and uploaded by the server only, see [CLOUDINARY.md](CLOUDINARY.md). Until the three `CLOUDINARY_*` settings exist, the form says that logo upload is not available. `npm run test:logos` runs the offline tests.
- **Location photos** are set under Admin > Locations: three photos for a town. Visitors who choose that town see them behind the home page hero (`src/hero.js`), and everyone else sees the normal hero. The chosen town is remembered in the browser.
- **Samples** in `src/data.js` are fictional. They are labelled "Sample", have no phone numbers and always come after real listings.
- **Bookings and enquiries** open WhatsApp with a prepared message. The site does not store them.
- **The business dashboard** shows the signed-in owner their own listing. Ranking, reviews, views and promotions stay empty until those features exist.
- **Not built yet:** password reset, email messages, and editing a listing from the dashboard.
