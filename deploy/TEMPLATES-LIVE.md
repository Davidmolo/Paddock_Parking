# Website template previews for David

**Do not change production nginx or the access gate for this.**

Use the standalone Vercel preview:

1. Read **`docs/david-website-template-preview.md`**
2. Run **`.\deploy\deploy-template-preview-vercel.ps1`** (after `npx vercel login`), or connect the repo in the Vercel UI with root **`apps/web`**.

Send David the Vercel URL + `/book/templates`.

The scripts `sync-gate-prod.ps1` / `apply-edge-config-on-server.sh` are only for operators who intentionally want templates on `www` (not recommended while reviewing).