# Deploying Kohomada.lk

The website, API, and `/admin` are one Next.js application in one Vercel project.
Deployment, Git pushes, merges, and paid resources require explicit approval.

## Existing Atlas configuration

Use the existing **Cluster0** with database **kohomada** and database user
**kohomada_user** (`readWrite@kohomada`, restricted to Cluster0). Network access
`0.0.0.0/0` is already active. Do not create another cluster or change the shared
Car Rental application's database, user, permissions, or configuration.

## Secure local production configuration

`.env.local` remains the local development configuration (`kohomada_dev`).
`.env.production.local` holds only the production `MONGODB_URI` and `AUTH_SECRET`.
Both files are ignored by Git and excluded from Vercel CLI source uploads.

A 48-byte random production `AUTH_SECRET` has been generated locally without
printing it. Do not regenerate it during deployment: changing it invalidates
existing admin sessions. Never paste secrets into chat, command arguments, logs,
or documentation. This workspace is inside OneDrive; its ignored env files are
still local plaintext files and may be synchronized by OneDrive. Git ignore does
not prevent cloud file synchronization.

Run the secure Windows setup dialog from the repository root if needed:

```powershell
powershell.exe -NoProfile -STA -File .\scripts\setup-production.ps1
```

In Atlas, open **Cluster0 > Connect > Drivers**. Copy only the Atlas hostname
between `@` and `/` into the dialog. Enter the existing **kohomada_user** password
in the masked field. The dialog percent-encodes the password and writes a URI
that explicitly targets `kohomada`, sets `authSource=admin`, and uses TLS through
`mongodb+srv`. It preserves the generated AUTH_SECRET. Never copy credentials
from the Car Rental application.

The production file's Windows ACL is restricted to the current Windows user and
SYSTEM. Do not print the file, use it as a command argument, or commit it.
Production scripts fail closed if the user/database/Atlas target is incorrect.

Next.js reads `.env.production.local` before `.env.local` during `build` and
`start`. Keep the production file for deployment preparation, but remember that
`npm start` connects to Atlas. `npm run dev` continues to use `.env.local`.
Existing shell environment variables take precedence over env files.

## Atlas health and production admin

```powershell
npm run check:atlas
npm run create-admin:production
```

The first command only pings `kohomada`; it never lists or reads other databases.
The second uses the existing create-admin script and prompts locally for the
admin email and a hidden password (12 characters minimum, 72 bytes maximum).
If the account already exists, the script asks before resetting its password.
A password reset invalidates that admin's existing sessions.

For a masked Windows dialog instead of terminal input, run:

```powershell
powershell.exe -NoProfile -STA -File .\scripts\create-production-admin.ps1
```

This dialog passes the email and password to the same create-admin script over
stdin, never command arguments or files. It creates a new admin only; an existing
email is left unchanged. Its ignored `.backup/production-admin-status.json` stores
only completion state, exit code, and timestamp. Never use positional environment
arguments: the script rejects them to avoid silently choosing the local database.

If Cluster0 is still **REPAIRING**, a DNS, TLS, connection, or server-selection
failure can block verification. A successful build does not prove Atlas access.
Do not restart, reconfigure, or run failover on this shared cluster to unblock
this application. Inspect Atlas health and wait for recovery or contact Atlas
support. Errors are reported without raw driver messages or connection strings.
See [Atlas connection troubleshooting](https://www.mongodb.com/docs/atlas/troubleshoot-connection/).

## Verify the actual production API against Atlas

```powershell
npm run build
npm run verify:atlas
```

Port **4100** must be free. Verification starts its own production server bound
to `127.0.0.1` and uses `.env.production.local` explicitly. It creates one business
whose name begins **ATLAS VERIFY**, its owner account, and an ephemeral admin, both
with `@example.invalid` emails.
The permanent production admin and its login/lockout state are not used.

Checks cover pending registration persistence and public invisibility, duplicate
and extra-field rejection, anonymous admin access, admin login, cookie security,
cross-origin request protection, approval/public visibility, rejection/removal
from public listings, owner sign-in before and after approval, logout, and
database-backed login lockout. The approved
test business is briefly visible to anyone already using the same database.

Cleanup uses this run's exact random business marker and phone, its returned ID
when available, and the exact emails of the temporary owner and admin. It never drops a
database/collection or deletes records by a broad name prefix. If interrupted or
cleanup fails, retain the printed marker/temporary admin ID and remove only those
exact test records after Atlas becomes reachable again.

## Business logos (optional)

Logos need file storage that outlives a request, so they are kept in Vercel Blob.
Until a store is connected, registration works without logos and the form says so.

1. In Vercel, open the Kohomada project, then **Storage > Create Storage > Blob**.
2. Set the access to **Public**. It cannot be changed later.
3. Connect the store to **Production** only. Vercel adds `BLOB_STORE_ID` and signs
   the app in by itself, so there is no token to copy.
4. Redeploy. The form checks for the store when the site is built.

If logos still cannot be saved, update the connection, tick **Add a read-write token
env var to this connection** and redeploy. The app works with either.

The free Hobby plan includes 1 GB of storage and 2,000 uploads a month. Going over a
limit blocks Blob for 30 days and does not create a bill. On a paid plan, check the
[current prices](https://vercel.com/docs/vercel-blob/usage-and-pricing) first.

Every logo is decoded, limited to 512 px and saved again as WebP, which removes
hidden data such as photo locations. MongoDB stores only the logo's address.

## Collections

The app creates `businessowners` (owner sign-in accounts) and `ratelimits`
(request counters that expire by themselves) on first use, with their indexes.
Existing `businesses` and `admins` records keep working and need no migration.

## Git and final checks

Work on a feature branch, currently **business-accounts**, remote `origin`:
`https://github.com/chenathperera/kohomada.lk-demo.git`.
Preserve the existing Next.js migration and legacy file moves.

```powershell
npm run lint
npm run typecheck
npm audit
npm run build
npm run check:secrets
git diff --check
git status --short
```

`check:secrets` verifies sensitive env paths are ignored and untracked, and checks
Git candidate files and generated browser bundles for locally configured secret
values. It is a targeted check, not a comprehensive security audit.

Only `.env.example` may be committed. Review all candidate files and the lockfile
before a local commit. Do not push, merge, open a deployment, or run bare `vercel`
until explicitly approved. A Git push or merge may trigger Vercel automatically.

## Vercel project and environment variables

Use the existing Kohomada project if one is already connected. Do not use the Car
Rental project. If no Kohomada project exists, prepare its import settings and
obtain deployment approval before an import that starts a deployment.

| Setting | Required value |
|---|---|
| Root directory | Repository root |
| Framework | Next.js |
| Node.js | 22.x (pinned in package.json) |
| Install command | npm ci |
| Build command | npm run build |
| Output directory | Framework default; no old static-directory override |
| Production branch | main (verify the existing project setting) |
| Function region | Mumbai (bom1), matching Cluster0 AWS ap-south-1 |

`vercel.json` sets the framework, install/build commands, and clears the old
output-directory override, and selects Mumbai (bom1) to match the verified Atlas
region. No separate backend service or admin deployment is needed.
[Vercel supports Node.js 22.x](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions).

| Variable | Target | Source | Type |
|---|---|---|---|
| MONGODB_URI | Production only | .env.production.local | Secret |
| AUTH_SECRET | Production only | .env.production.local | Secret |

Neither variable uses `NEXT_PUBLIC_`. Do not add Atlas/admin passwords as extra
Vercel variables: the admin password is stored only as a bcrypt hash in Atlas.
Do not set NODE_ENV manually. Leave Preview and Development variables unset;
production credentials must not be shared with previews. A separately authorized
preview database and matching connection guard configuration are future work.

Vercel CLI is available through `npx --yes vercel@69.12.0`. The confirmed existing
project is **drop-me/kohomada-lk-demo**, ID
`prj_QTMGoyL1cQcEAiYAEtLYyzG2dj49`, connected to this GitHub repository with
production branch **main**. Its framework, Node version, install/build commands,
and output-directory settings have been prepared without deploying.

The local `.vercel/project.json` link is already configured and ignored. Do not
repeat `vercel link` unnecessarily: this CLI version can append an OIDC token to
`.env.local` and append ignore rules. The original development file was restored
and verified byte-for-byte after linking. Commands accepting `--scope drop-me`
and `--project` can target this existing project without linking again. Do not
use `vercel env pull` with its default destination: that would replace the
existing development `.env.local`.

Once `.vercel/project.json` identifies the confirmed Kohomada project, upload both
production secrets directly from the local file without displaying values:

```powershell
node scripts/upload-vercel-env.mjs --project-id prj_CONFIRMED_PROJECT_ID
```

The script checks the linked project ID, passes each secret to the CLI over
stdin, suppresses CLI output, and never deploys. It does not overwrite an existing
variable. If either variable already exists, inspect its target/type metadata
before an intentional update. Do not use `vercel env list --json`, which can
include readable values. Use no secret values in CLI arguments.
See [Vercel environment variable guidance](https://vercel.com/docs/cli/env).

Both required variables have been added to the confirmed existing project and
verified as Hidden Production Secrets. Preview and Development remain unset.
The final production build and Atlas registration/approval/rejection verification
passed; the verification run confirmed removal of its exact temporary records.

After explicit deployment approval, deploy the reviewed commit and configured
project. Check the homepage, `/api/businesses`, and `/admin` over HTTPS, sign in,
and repeat a labelled registration/approval/rejection check with exact cleanup.
Environment changes affect new deployments; redeploy when changing them.
