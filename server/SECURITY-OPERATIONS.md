# ASA security operations

## Before a deployment

1. Use a separate test database and synthetic accounts. Verify the complete claim and retrieval workflow there.
2. Back up the database with the hosting provider's authorized backup method. Record the backup ID and verify a restore into an isolated database. Keep backups encrypted and access restricted.
3. Review the schema with `node scripts/schema-migration.cjs` from `server`. This command reads the configured database. Check the host and database name before running it.
4. Resolve duplicate claims and conflicting approvals through an authorized review. The migration stops when it finds these conflicts. It does not delete records.
5. After approval, run `node scripts/schema-migration.cjs --apply` against the reviewed database. MySQL DDL can commit implicitly. Review the backup and recovery plan first. Test the migration on a restored copy before production use.
6. Create or update support tables using `ASA_INITIALIZE_SUPPORT_TABLES=true` for a controlled startup after backup. This can alter the chat table. Remove the flag afterward. Avoid `ASA_RUN_LEGACY_INITIALIZATION`, which also changes existing data.
7. Restart with both initialization flags unset. Confirm schema validation, login, claim approval, retrieval, archive and exports in the test environment.

## New empty database

For a new, empty ASA database only, configure the DB connection with verified TLS,
then run `node scripts/bootstrap-fresh-database.cjs --apply
--confirm-empty-database=<exact DB_NAME>` from `server`. The command refuses any
database that already contains tables. It creates the core ASA tables, category
and location seeds, and required support tables, then runs the same schema
validation used at server startup. It creates no accounts or item records.
Provision an administrator separately with `scripts/provision-admin.cjs` using
protected one-time environment variables; do not enable legacy initialization
on normal production startup.

## Administrator provisioning

Administrators are never created or reactivated by normal startup. An authorized operator can create a new account with `node scripts/provision-admin.cjs --apply` from `server`. Supply `ASA_ADMIN_EMAIL`, `ASA_ADMIN_USERNAME` and `ASA_ADMIN_PASSWORD` through a protected secret mechanism. Use a unique strong password. Do not put the password in shell history, source control or a report. Remove the temporary secret after provisioning. The command refuses an existing identity. Review existing accounts through the authorized administration process.

Identify and rotate any previously seeded administrator password, JWT secret, database password, Brevo key and Cloudinary secret if exposed or shared. Rotate JWT secrets during a controlled maintenance window because existing sessions will expire. Review repository history and deployment logs for exposure.

## Service configuration

- Set `NODE_ENV=production`, a random `JWT_SECRET` of at least 32 characters, and the exact HTTPS `FRONTEND_URL`.
- Configure `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASS`, `DB_NAME` and `DB_SSL=true` for hosted MySQL. Supply `DB_SSL_CA_PATH` when required by the provider. Verify the certificate chain.
- Set `BREVO_API_KEY` and `BREVO_SENDER_EMAIL` to an authorized key and verified sender. Test delivery and spam filtering with a test mailbox.
- Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET`. Test public photos and authenticated claim attachments with synthetic files.
- Confirm the Jotform URL and report ID field mapping. The QR service receives the form URL and report ID. Review this disclosure with the school before use.
- Set `TRUST_PROXY_HOPS` only after confirming the actual proxy topology. Rate limits are per process. Multiple instances need shared rate limiting.

## Recovery

Stop affected writes if integrity is in doubt. Preserve logs without tokens or private content. Have the authorized database operator restore the verified backup into an isolated environment and compare records before any production recovery. Do not run a migration again blindly after a partial failure. Record the incident and obtain approval for any production restoration.

## Found-item turnover and safety review

Before deploying the turnover feature, back up the database and run
"node scripts/turnover-migration.cjs" from the server directory to preview
the additive columns. Run "node scripts/turnover-migration.cjs --apply"
against the intended database, then restart the server. Existing found posts
without a recorded turnover become eligible for a reminder five hours after
posting. Administrators can record physical receipt in the item details.
A reminder is sent once per item to active admins. The server checks each
minute and on startup. Turnover does not resolve the item.

Members can flag a post from its details. Flags appear in Issue Reports and
notify admins. A limited text screen also alerts admins to explicit
fabrication statements and selected inappropriate language. It does not
verify that an item exists or inspect photos. Admins should review the post
and contact the reporter as needed. Posts remain visible until an admin
takes action.
