# David — website templates (standalone preview)

Use this **instead of** `www.phoenixstorageyards.com` so you do **not** need the site access code and production gate/nginx stay unchanged.

## One-time: deploy preview (Vercel)

1. Sign in at [vercel.com](https://vercel.com) (GitHub login is fine).
2. **Add New Project** → import repo `Davidmolo/Paddock_Parking`.
3. **Root Directory:** `apps/web` (Edit → set to `apps/web`).
4. **Environment variables:** leave empty (templates do not need the API).
5. Deploy. Wait for build to finish.

## Links to send David

Replace `YOUR_PREVIEW_HOST` with the Vercel URL (e.g. `yardpilot-web-abc123.vercel.app`):

| | URL |
| --- | --- |
| **Picker** | `https://YOUR_PREVIEW_HOST/book/templates` |
| **A · Fleet Trust** | `https://YOUR_PREVIEW_HOST/book/templates/fleet-trust` |
| **B · Secure Yard** | `https://YOUR_PREVIEW_HOST/book/templates/secure-yard` |
| **C · Industrial Premium** | `https://YOUR_PREVIEW_HOST/book/templates/industrial-premium` |

Short link (redirects to picker): `https://YOUR_PREVIEW_HOST/david-preview`

Use **A / B / C** in the **top-right** on each page.

## Updates

Push to `main` → Vercel redeploys automatically if the project is connected. Or run from repo root:

```powershell
cd apps\web
npx vercel --prod
```

## Production site

The live customer site and access code on `www.phoenixstorageyards.com` are **not** used for this review. After David picks a direction, rebuild `/book` on production and remove `/book/templates` per `.cursor/rules/website-template-preview-temp.mdc`.