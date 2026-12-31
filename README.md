# Kohomada.lk

A local business directory for Sri Lanka, starting in Weliweriya. The public site, API and admin panel are one Next.js app.

The workflow: a business registers, it is saved as **pending**, an admin approves or rejects it, and approved businesses appear on the site.

## Run it locally

You need Node.js 22.x and MongoDB running on your computer.

```bash
npm install
```

Copy `.env.example` to `.env.local` and fill in both values. Then create your admin account and start the site:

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
| `app/(public)` | The page that serves the public site |
| `app/admin`, `components/admin` | Admin panel |
| `app/api` | API routes |
| `lib`, `models` | Database, validation, sign-in and data models |
| `config/locations.ts` | Towns and the default town. Add a town here to support it everywhere |
| `config/categories.ts` | Categories accepted on the registration form |
| `legacy` | The old static entry page and server, kept for reference and not used |

## Good to know

- **Registration fields** are defined once in `lib/validation.ts`. The server rejects anything else.
- **Public fields** are listed in `formFields` in `lib/businesses.ts`. New fields stay private until added there.
- **Samples** in `src/data.js` are fictional. They are labelled "Sample", have no phone numbers and always come after real listings.
- **Bookings and enquiries** open WhatsApp with a prepared message. The site does not store them.
- **The business dashboard** on the public site is a preview that uses sample data only.
