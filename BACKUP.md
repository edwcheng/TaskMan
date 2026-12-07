# TaskMan backup and restore runbook

This is the operational runbook for backing up and restoring a TaskMan stack. The design rationale lives in [PLAN.md](PLAN.md) §13; quick-start commands live in [README.md](README.md).

## What a backup set contains

`scripts/backup.sh` produces one directory with three artifacts:

| File | Source | Why it matters |
|---|---|---|
| `database.sql` | `pg_dump` of the PostgreSQL database | Users, forums, tasks, replies, attachment metadata, and the EF migrations history |
| `attachments.tar.gz` | the `attachments` Docker volume | The uploaded files themselves |
| `keys.tar.gz` | the `keys` Docker volume | ASP.NET Core Data Protection keys. Without them, encrypted session cookies cannot be decrypted after a restore — users simply sign in again |

**Why writes must be quiesced.** Attachment rows and their files are deleted in separate steps, and task/reply deletion touches both. A dump taken while the API writes can pair a database row with a missing file (or vice versa). The script therefore stops the `api` container while the `db` container stays up; expected downtime is the duration of the dump plus the file copy — typically a few seconds on a small instance. The script's `trap` restarts the API even when a step fails, so a broken backup never leaves the stack paused.

**Not included.** The script does not capture `.env` (secrets) or the TLS `certs/` directory. Back those up separately — they are gitignored and required to bring the stack back up.

## Regular backups

### One-off backup

From the repository checkout (the script changes to its own parent directory, so the working directory does not matter):

```bash
scripts/backup.sh                      # writes backups/<UTC timestamp>/
scripts/backup.sh --no-keys            # skip the keys volume (sessions will not survive a restore)
scripts/backup.sh /mnt/backups         # absolute or repo-relative output directory
```

A successful run ends with `==> Backup complete:` and an `ls -lh` of the output directory. Exit code 0 means every step, including the post-restart `/health` check, passed.

Volume names are prefixed with the Compose project name (`taskman` by default). If you run the stack under a different project name:

```bash
TASKMAN_PROJECT=mytaskman scripts/backup.sh
```

### Scheduled backups (cron)

Backups take the API down briefly, so schedule them inside a maintenance window. Cron needs access to the Docker daemon (run as root or a user in the `docker` group):

```cron
# 03:00 daily, log appended
0 3 * * * cd /opt/taskman && ./scripts/backup.sh /mnt/backups >> /var/log/taskman-backup.log 2>&1
```

If even a few seconds of downtime is unacceptable, use the snapshot mode described at the end of this document.

### Retention

Keep, for example, the last 14 daily backups:

```bash
find /mnt/backups -maxdepth 1 -type d -name '20*' -mtime +14 -exec rm -rf {} +
```

Or keep the newest N sets:

```bash
ls -1dt /mnt/backups/20* | tail -n +15 | xargs -r rm -rf
```

### Verifying a backup set

Cheap checks after each run:

```bash
BK=backups/20261207-130447

grep -c 'CREATE TABLE' "$BK/database.sql"        # expect ≥ 6 (users, forums, tasks, replies, attachments, __EFMigrationsHistory)
tar -tzf "$BK/attachments.tar.gz" | head          # file listing, no errors
tar -tzf "$BK/keys.tar.gz" | head                 # key XML files (omitted with --no-keys)
ls -lh "$BK"                                      # sizes look plausible
```

The real verification is a periodic **restore drill** into a scratch stack (below). Run one at least monthly and after any infrastructure change — a backup you have never restored is a hypothesis, not a backup.

## Restoring

### Full restore into empty volumes

Use this when the database is lost or corrupted, when moving to a new host, or when rebuilding the stack. The stack's volumes must start empty (or be replaced), because the restore writes into them directly.

```bash
# 0. Stop the application; the database container may stay up or be recreated.
docker compose stop api
# If starting from scratch and the current data is expendable: docker compose down -v

# 1. Bring up only the database.
docker compose up -d db

# 2. Restore the dump. Use the same user/database as POSTGRES_USER/POSTGRES_DB.
docker compose exec -T db psql -U taskman -d taskman < backups/<timestamp>/database.sql

# 3. Restore the file volumes (skip keys.tar.gz if the backup used --no-keys).
docker run --rm \
  -v taskman_attachments:/dst \
  -v "$PWD/backups/<timestamp>:/src:ro" \
  postgres:17-alpine \
  sh -c 'tar xzf /src/attachments.tar.gz -C /dst'

docker run --rm \
  -v taskman_keys:/dst \
  -v "$PWD/backups/<timestamp>:/src:ro" \
  postgres:17-alpine \
  sh -c 'tar xzf /src/keys.tar.gz -C /dst'

# 4. Start the application.
docker compose up -d
```

What happens at startup after a restore:

- Migrations are no-ops — the dump contains the schema and the `__EFMigrationsHistory` rows.
- The admin seed is skipped because `Users` is no longer empty.
- With the keys volume restored, sessions that were active at backup time decrypt again; without it, everyone signs in fresh.

### Restore drill into a scratch stack

Verify a backup without touching the live stack, or recover side-by-side. Use a different Compose project name (which prefixes the volume names) and a different exposed port:

```bash
BK=backups/<timestamp>

# 1. Scratch database (volumes are taskman-restore_*).
docker compose -p taskman-restore up -d db

# 2. Restore the dump.
docker compose -p taskman-restore exec -T db psql -U taskman -d taskman < "$BK/database.sql"

# 3. Restore the file volumes.
docker run --rm -v taskman-restore_attachments:/dst -v "$PWD/$BK:/src:ro" \
  postgres:17-alpine sh -c 'tar xzf /src/attachments.tar.gz -C /dst'
docker run --rm -v taskman-restore_keys:/dst -v "$PWD/$BK:/src:ro" \
  postgres:17-alpine sh -c 'tar xzf /src/keys.tar.gz -C /dst'

# 4. Start the app on a spare port.
WEB_PORT=8081 docker compose -p taskman-restore up -d api web

# 5. Verify (see checklist below), then remove the scratch stack.
docker compose -p taskman-restore down -v
```

The scratch stack reads the same `.env`, so it uses the same database credentials; only the project name and `WEB_PORT` differ.

### Partial restores

- **Database only** (attachment files untouched): run step 2 of the full restore against the existing stack. Rows and files remain consistent only if the files were not modified since the backup.
- **Attachment files only**: run the first `docker run` of step 3. Use after accidental file loss; database rows still point at the restored files.
- **Keys only**: run the second `docker run` of step 3. Use when sessions must keep working after the keys volume was lost; users whose sessions were active before the loss will be signed back in.

### Post-restore verification checklist

1. `docker compose ps` — all three containers up, `api` healthy.
2. `curl http://localhost:8080/health` — `{"status":"ok",...}`.
3. Sign in with the credentials that were active **at backup time** (password changes after the backup are not in the dump).
4. Open a task that had an attachment at backup time and download it; compare the content.
5. Sanity-check counts against expectations, e.g. `docker compose exec -T db psql -U taskman -d taskman -c 'SELECT count(*) FROM "Tasks";'`.

## Snapshot mode (no application pause)

For deployments that cannot tolerate even a few seconds of downtime, snapshot instead of quiescing:

1. At a chosen instant, take filesystem snapshots (LVM or ZFS) of the database and attachments volumes. The instant itself should be quiesced — pause the API for the snapshot operation only, which is far shorter than a dump-and-copy window.
2. Mount the snapshots read-only and run `pg_dump` against the snapshot database; tar the snapshot attachment tree.
3. Resume the API.

Restore then follows the same steps, substituting the snapshot contents for the live volumes. This requires storage-level support and is an operations choice, not something the backup script implements.

## Troubleshooting

- **`role "taskman" does not exist` during restore** — the `psql -U`/`-d` values do not match the `POSTGRES_USER`/`POSTGRES_DB` the database container was initialized with.
- **`No such volume: taskman_attachments`** — volume names are prefixed with the Compose project name; check `docker volume ls` and adjust, or set `TASKMAN_PROJECT`.
- **API exits after restore with the admin-seed error** — the `Users` table is empty, meaning the dump was not actually restored.
- **Everyone is signed out after a restore** — expected when `keys.tar.gz` was skipped (`--no-keys`) or not restored.
- **Backup script fails midway** — the trap restarts the API automatically. Fix the cause (disk space, database reachability) and rerun; a new timestamped directory is created.
- **Backup completed but the script reported the health check failed** — the artifacts may still be complete; check `docker compose ps` and `docker compose logs api`. The health probe runs through the `web` container, so a stopped `web` container also causes this.
- **Restore leaves attachments missing** — confirm the tar extraction ran against the right volume name and that the backup's `attachments.tar.gz` was not truncated (`tar -tzf` should list everything without error).