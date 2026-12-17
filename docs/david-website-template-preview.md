# David — website templates (simple link)

**Share this URL (no access code):**

https://www.phoenixstorageyards.com/david-templates

Use **A / B / C** in the **top-right** on each preview.

Production gate, `/book`, and staff flows are **unchanged**.

## When David is done

1. Delete `apps/web/src/app/david-templates/` (and optional `david-preview/`).
2. Remove the `location ^~ /david-templates` block from `deploy/nginx.paddock-pms.conf`.
3. Run `.\deploy\sync-gate-prod.ps1` (or `apply-edge-config-on-server.sh` on EC2).
4. Remove `/book/templates` per `.cursor/rules/website-template-preview-temp.mdc` after `/book` is rebuilt.