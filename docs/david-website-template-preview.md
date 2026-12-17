# David — website templates (simple link)

**Share this URL (no access code):**

https://www.phoenixstorageyards.com/david-templates

Use **A / B / C** in the **top-right** on each preview.

Production gate, `/book`, and staff flows are **unchanged**.

## When David is done

1. Delete `apps/web/src/app/david-templates/` (and optional `david-preview/`).
2. Delete `deploy/nginx-david-templates-snippet.conf` and run `.\deploy\sync-gate-prod.ps1` (removes the include from live nginx).
3. Remove the matching block from `deploy/nginx.paddock-pms.conf` if present.
4. Remove `/book/templates` per `.cursor/rules/website-template-preview-temp.mdc` after `/book` is rebuilt.