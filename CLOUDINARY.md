# Business logos and location photos

Both are kept in Cloudinary, in the environment **dgyuyhmhc**: logos in `kohomada/businesses`, and the photos
of each town in `kohomada/locations/<town>`. Browsers send pictures to this website, and only its server
talks to Cloudinary. There is no upload preset, browser token or public signing endpoint.

Until all three `CLOUDINARY_` settings exist, registration works without logos and the form says so.
Location photos cannot be uploaded until then.

## Set up

Do these steps in order. Never put a key or secret in chat, a screenshot, a command or Git.

### 1. Save the website's key on this computer

The key is named **kohomada-lk**. Its role is **Master Admin** since 31 December 2026, so step 2 is only needed
if you limit the key later.

```powershell
powershell.exe -NoProfile -STA -File .\scripts\setup-cloudinary.ps1
```

A window with masked fields opens. It writes only `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and
`CLOUDINARY_API_SECRET` to `.env.local` and `.env.production.local`, keeps every other value, and
lets only your Windows user and Windows itself open them.

### 2. Limit the key to its folder (optional, safer)

A Master Admin key can change or delete the images of every project in this environment. To limit it, set its
role to **Media Library User** in Cloudinary, then give it only the two image folders as follows.

A Media Library User key has no access to any folder at first, so uploads are refused with
`HTTP 403 ... missing permissions (actions=["create"])`. It needs the role **Manager** on
`kohomada/businesses` and `kohomada/locations`. Manager is the only folder role that may also delete images,
which the cleanup of unused ones needs. The key still cannot reach images outside these folders.

Cloudinary's website cannot give a folder role to a key. Its Admin API can, on every plan, when it is
called with a Master Admin key:

```powershell
powershell.exe -NoProfile -STA -File .\scripts\setup-cloudinary.ps1 -FolderAccess
```

Enter a key whose role is Master Admin from **Cloudinary > Settings > API Keys**. It is usually the first
key, and newer accounts label it Root. Cloudinary emails you a code before it shows the secret. The window uses this key once and does not save
it. It creates the folders if they are missing, gives the role to `kohomada-lk`, and checks the result.
Afterwards, save a location in the admin panel to check that its photos still upload.

### 3. Check it

```powershell
npm run verify:cloudinary
```

This uploads one tiny temporary picture, opens it, deletes it, and confirms that it is gone. It uses no
database. All three lines must say OK:

```text
Upload  OK
View    OK  webp, 16 x 16
Delete  OK  address now answers HTTP 404
```

### 4. Save the settings in Vercel

Do this only after step 3 passes. It changes the live project's settings, so it needs the owner's approval.

```powershell
node scripts/upload-vercel-env.mjs --project-id prj_QTMGoyL1cQcEAiYAEtLYyzG2dj49 --cloudinary-only
```

It adds the three settings to **drop-me/kohomada-lk-demo** as Secrets for Production only, prints no
values, changes no other setting and does not deploy. To see which of them exist, without their values, use
`--check-cloudinary` instead of `--cloudinary-only`.

Vercel uses new settings from the next deployment on. The form checks for them when the site is built.
Keep them out of Preview and Development. Do not run `vercel env pull` over `.env.local`, and do not run
`vercel env list --json`, which can print values.

## What happens to a logo

- PNG, JPG and WebP up to 2 MB are accepted. The server decodes the picture to prove what it is, so a
  renamed PDF, SVG or GIF is refused.
- It is turned the right way up, limited to 512 px and saved as WebP. This also removes hidden data such
  as the place where a photo was taken.
- It is stored under a random name, and nothing is ever overwritten.
- MongoDB keeps only `formData.logoUrl` (the secure address, with `f_auto,q_auto` so that each browser
  gets a suitable format and size) and `formData.logoPublicId`. The public ID is never sent to browsers.
- If Cloudinary refuses the upload or does not answer within 10 seconds, the business is saved without its
  logo and the success page says so. The server log shows the status number, never a key or the picture.

## What happens to a location photo

- An admin chooses three PNG, JPG or WebP photos of up to 3 MB under **Admin > Locations**. The server checks
  them like logos, limits them to 2560 px and saves them as WebP.
- They are uploaded when the form is saved, each in its own request, because Vercel accepts at most 4.5 MB in one.
- MongoDB keeps the secure address and the public ID of each photo in `locations`.
- Visitors get smaller copies that Cloudinary makes from the address, in five widths for wide screens and three
  for phones. New copies count towards the account's monthly usage.
- A photo that was replaced or removed is deleted after the location was saved.

## Unused images

Before every upload the server writes the image's public ID to the collection `logouploads`. That way an
image can still be found and deleted when a registration fails halfway or the server stops. Location photos
use the same records and the same cleanup, and count as used while a location has them.

- When a registration is refused after its logo was uploaded, the logo is deleted right away.
- Everything else is checked after 24 hours. Each registration attempt also checks one waiting entry. A
  logo that no business uses is deleted, and a failed deletion is tried again after an hour.
- A logo in use is looked at once a month, so it is also removed after its business was deleted from the
  database. Pending, approved and rejected businesses all keep their logos.
- Only names that this app created in `kohomada/businesses` and `kohomada/locations` can be deleted.

To clean up by hand, look first and then add `--apply`. Each run handles up to 100 entries.

```powershell
npm run cleanup:logos
npm run cleanup:logos -- --apply
```

Without `--production` this uses only the local database `kohomada_dev`. With it, the live database is used,
so ask the owner first.

## Good to know

- This project folder is inside OneDrive, so OneDrive also copies the two private env files. Move the
  project out of OneDrive, or exclude those files, if you do not want that.
- If a key leaks, disable it in **Cloudinary > Settings > API Keys**, create a new one, and repeat the setup.
- Nothing here creates a paid plan or add-on. Other projects may share this Cloudinary account, so look at
  its usage now and then.
- Offline tests: `npm run test:logos`.

Cloudinary's documentation: [roles for API keys](https://cloudinary.com/documentation/dam_admin_role_management#assign_roles_to_api_keys),
[folder roles](https://cloudinary.com/documentation/permissions_system_roles_policies#folder_roles) and
[giving a folder role through the Admin API](https://cloudinary.com/documentation/admin_api_folder_operations).
