# Plesk deployment for rfpdigital.com

The existing server is Windows/IIS at `49.50.68.80`, managed at
`https://datatech01.com:8443`. Its document root is `httpdocs`.
The customer panel does not expose a Node.js runtime. Git is visible in the
current panel, but a source checkout alone cannot serve this Next.js app on IIS;
this project uses a static Next.js export for this hosting.

## Incident investigation — 1 January 2027

Direct HTTPS checks returned 403 for both domain names and 404 for
`/deployment.json`. DNS still points to `49.50.68.80`. Plesk's `httpdocs`
contained only `App_Data`, `.user.ini` and `web.config`, dated 31 December;
the website files and the previously documented backup were absent from this
subscription. The available evidence does not identify who or what removed them.

**Restored:** the static website from commit
`b9c7bd43c8367924bd08da6d6e5be0935c86a807` was rebuilt and published to
`httpdocs` using the authenticated Plesk File Manager. The pre-repair configuration
is preserved outside the public root at `/rfp-before-repair-20270101.zip`.
The deployment archive remains private at
`/rfp-staging-20270101/rfp-restore-20270101.zip`.
Both apex and www passed HTTPS, commit-marker, homepage, service, gallery,
CSS, JavaScript and HTTP 404 verification. Safari rendered the restored site.

GitHub Actions run `52772869087` built successfully, but its FTPS deployment
step was **skipped**. A green build therefore did not restore the website.
There is no scheduled repeat trigger in this workflow: it runs on pushes to
`main` or a manual dispatch.

The FTPS endpoint now reaches TLS negotiation but fails certificate validation
with a **self-signed certificate**. Provider-side FTPS configuration and valid
hosting credentials are still required before enabling automatic upload.
Do not disable certificate validation to work around this.

The workflow now reports build-only mode explicitly and checks the live commit,
HTML pages, CSS, JavaScript and missing-page status after an enabled deployment.
Run the same check manually with `EXPECTED_COMMIT=<git-sha> npm run verify:plesk`.

For environments where Turbopack cannot bind its build-worker port, use
`npm run build:plesk -- --webpack`. This supported fallback successfully built
all 226 pages during the investigation. Local builds now record the Git commit
instead of the ambiguous `local` deployment marker.

Validation: production build and TypeScript passed. The changed deployment
scripts passed ESLint. Repository-wide lint still reports 6 pre-existing errors
and 115 warnings in application components/contexts; these are separate from
the missing-file hosting outage.

## Deployment status — 30 December 2026

The static site was deployed to `httpdocs` through the authenticated Plesk File
Manager. The previous site's 15 top-level files/directories are preserved at
`/rfp-backup-before-20261230`, outside the public document root. The uploaded
archive is also outside the public root at `/rfp-plesk-site.zip`.

Origin verification passed for the homepage, service and gallery pages, CSS,
JavaScript, a WebP image and `/deployment.json`. Missing URLs return HTTP 404
with the site's custom error page. Both apex and www passed HTTPS validation.

DNS was changed to:

| Record | Value | TTL |
| --- | --- | --- |
| `rfpdigital.com` A | `49.50.68.80` | 28800 seconds |
| `www.rfpdigital.com` CNAME | `rfpdigital.com` | 28800 seconds |

Mail records and nameservers were preserved. Existing resolver caches can retain
the prior Vercel address for up to the previous eight-hour TTL.

### SSL renewal

Plesk uses `RFP Lets Encrypt RSA 2026-12`, covering both domain names. It expires
**30 March 2027 at 13:34 UTC**. This was issued using a manual DNS challenge;
**automatic certificate renewal is not configured**. Arrange renewal before
expiry, preferably with the hosting provider's managed Let's Encrypt support.
Use an RSA certificate on this IIS host: the initial ECDSA certificate could be
imported but could not be bound successfully. A private local backup is kept in
`.deployment-private/ssl-20261230/` with restricted permissions and is excluded
from Git. Never upload this folder into `httpdocs` or an Actions artifact.

### Original automatic-upload blocker (30 December)

GitHub Actions builds and stores the artifact successfully. The production
upload is still disabled. The hosting endpoint `datatech01.com:21` advertises
explicit FTPS, but closes the TLS handshake before authentication, producing
`SSLEOFError: UNEXPECTED_EOF_WHILE_READING`. TLS 1.2 also failed, and
`HOST rfpdigital.com` returned `504 Server cannot accept argument`.

Hosting support needs to enable working explicit FTPS with a valid matching
certificate and protected data connections, then provide the correct hostname,
port and FTP directory. After this is verified, the account owner must enter
the hosting FTP password directly into the GitHub Actions secret listed below.
A GitHub login password is not the hosting FTP password. No FTP password has been
stored and no automatic server upload has run. Do not disable certificate
validation or send deployment credentials over unencrypted FTP.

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
