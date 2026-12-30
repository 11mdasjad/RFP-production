# Plesk deployment for rfpdigital.com

The existing server is Windows/IIS at `49.50.68.80`, managed at
`https://datatech01.com:8443`. Its document root is `httpdocs`.
The customer panel does not expose Node.js or Git deployment, so this project
supports a static Next.js export for this hosting.

## Build

```sh
npm ci
npm run build:plesk
```

Upload the **contents** of `out/`, including `web.config`, to the website folder.
Service detail pages (including legacy aliases) and existing gallery URLs are
generated at build time. IIS serves each directory's `index.html`; image files
are served directly without the Next.js image server. Normal `npm run dev` and
`npm run build` retain the existing Node.js configuration.

## GitHub updates

`.github/workflows/plesk.yml` builds every push to `main` and saves the deployable
website as an Actions artifact. Automatic hosting uploads remain disabled until
the hosting access and destination are verified.

In repository Settings → Secrets and variables → Actions, add these secrets:

- `PLESK_FTP_HOST`: the FTPS hostname with a valid matching TLS certificate.
- `PLESK_FTP_USER`: the existing hosting FTP username.
- `PLESK_FTP_PASSWORD`: its password (never commit this to Git).

Add these repository variables:

- `PLESK_FTP_DIRECTORY`: the exact FTP path to the prepared website directory.
- `PLESK_FTP_PORT`: normally `21` for explicit FTPS.
- `PLESK_DEPLOY_ENABLED`: set to `true` only after the first deployment, backup,
  and HTTPS checks succeed.

The upload script verifies TLS, encrypts both connections, transfers assets before
HTML, and uploads a commit marker last. Files are uploaded to temporary names and
renamed after transfer. It never deletes existing server files. Old versioned
assets are retained for cached pages; periodically archive them after verification.
This is a per-file update, not an atomic switch of the entire website. Existing
media files are re-uploaded, so allow time for the large initial and subsequent uploads.

## First deployment and rollback

1. Preserve the existing `httpdocs` files and configuration outside the public
   document root before replacing them. Do not include credentials or backups
   in the new public website.
2. Upload the build to a staging folder and verify all files arrived.
3. Install a valid certificate covering `rfpdigital.com` and `www.rfpdigital.com`.
4. Promote the staged build into `httpdocs`; keep the previous site as a rollback.
5. Verify the origin using `curl --resolve rfpdigital.com:443:49.50.68.80
   https://rfpdigital.com/` and test a service page, gallery page, stylesheet,
   image, and missing URL. Do not bypass TLS verification.
6. Point the apex A record to `49.50.68.80` and change `www` to the apex (or the
   same A record). Preserve mail records and unrelated DNS entries.
7. Verify public DNS, HTTPS and `/deployment.json` before enabling automatic uploads.

To roll back, restore the saved `httpdocs` files/configuration. Disable automatic
uploads while recovering. A successful build alone does not establish that DNS,
TLS, credentials or the live deployment are complete.

## Existing application limitations

The repository's admin authentication and CMS storage are browser-only, and the
contact form simulates a submission instead of sending it to a server. Hosting
does not turn these into a shared CMS or working inquiry backend. The existing
WhatsApp and email links remain the real contact channels. A server-backed admin
and contact delivery require separate application work.
