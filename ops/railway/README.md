# Railway one-off ops jobs

Controlled, temporary services that run inside Railway's private network.
Each job is created, executed once, verified via logs, then deleted.

## Backup (`backup/`)

Runs `pg_dump -Fc` against `${{AutoLink.DATABASE_URL}}` and uploads the
dump to the `autolink-backups` S3-compatible bucket. Verifies TOC
integrity and remote object size before reporting DONE.

Required service env vars:

- `DATABASE_URL` = `${{AutoLink.DATABASE_URL}}` (reference variable)
- `BUCKET_NAME` = `autolink-backups`
- `S3_ENDPOINT`, `AWS_REGION` = from `railway bucket credentials`
- `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` = from `railway bucket credentials`

## Migration status / deploy (`migrate/`)

Runs `prisma migrate status` (MODE=status, default) or
`prisma migrate deploy` (MODE=deploy) using only `schema.prisma` +
`migrations/` — no application code required.

Before deploying this job, populate the Prisma files from the API:

```sh
cp -r api/prisma ops/railway/migrate/prisma
```

(`ops/railway/migrate/prisma/` is gitignored; the copy is a build-time
artifact only.)

Required service env vars:

- `DATABASE_URL` = `${{AutoLink.DATABASE_URL}}` (reference variable)
- `MODE` = `status` or `deploy`

## Restore procedure (never run against production without approval)

1. Create a fresh Railway Postgres service (or use a local Postgres).
2. In a temporary service with `postgres:18` + `awscli`, download the
   dump: `aws s3 cp s3://autolink-backups/backups/<file>.dump .`
3. `pg_restore -d <target-url> --no-owner --role=<owner> <file>.dump`
   (or `pg_restore -l` first to inspect the TOC).
4. Verify row counts on critical tables, then delete the temp service.
