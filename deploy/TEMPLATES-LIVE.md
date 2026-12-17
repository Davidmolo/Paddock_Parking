# Make `/book/templates` work on www (one-time)

The template app is deployed with the normal GitHub Action. **Nginx on EC2 must be updated once** so `/book/templates` is public (no access-code redirect).

From a machine with the deploy PEM:

```powershell
$env:PADDOCK_PMS_SSH_KEY_FILE = "C:\path\to\deploy-key.pem"
.\deploy\sync-gate-prod.ps1
```

Or on the server:

```bash
bash /var/www/paddock-pms/deploy/apply-edge-config-on-server.sh
```

Then open: https://www.phoenixstorageyards.com/book/templates

**Optional:** add the `apply-edge-config-on-server.sh` call to `.github/workflows/deploy.yml` after `pnpm install` (requires GitHub token with `workflow` scope to push workflow edits).