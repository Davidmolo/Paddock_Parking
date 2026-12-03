# GitHub Actions — S3 secrets for deploy

Repo **Settings → Secrets and variables → Actions**. Add (values match `apps/api/.env`):

| Secret | Example |
| --- | --- |
| `PADDOCK_S3_DOCUMENTS_BUCKET` | `phoenix-pms` |
| `PADDOCK_AWS_REGION` | `us-east-2` |
| `PADDOCK_AWS_ACCESS_KEY_ID` | IAM access key |
| `PADDOCK_AWS_SECRET_ACCESS_KEY` | IAM secret |
| `PADDOCK_S3_DOCUMENTS_PREFIX` | leave empty, or `paddock-pms/uploads` |

Deploy writes these into `/var/www/paddock-pms/apps/api/.env` and sets  
`UPLOADS_DIR=/var/www/paddock-pms/storage/uploads` (local cache only).

Manual push without waiting for deploy:

```powershell
.\deploy\sync-api-env-prod.ps1
```

(Requires SSH; copies S3 vars from local `apps/api/.env`, forces production `UPLOADS_DIR`.)