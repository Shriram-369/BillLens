# Deploying BillLens

This is a release candidate for local evaluation and staging. The Docker stack and external integrations need verification in your environment.

## Local containers

    node setup.mjs --env-only
    docker compose up --build

Open http://localhost:8080. Compose supplies its own MongoDB service and overrides your local MongoDB URI. The web proxy sends /api to the backend. Use the local stack only for private testing.

## Before serving patients

1. Back up MongoDB and private uploads and test a restore. Try the migration in a staging copy first. Review historical sessions with missing owners, old identifiers or mixed document totals before relying on them. Re-run existing audits to generate updated evidence.
2. Serve web and API under the same HTTPS origin. Build with VITE_API_BASE_URL=/api. Configure CLIENT_URL and NODE_ENV=production, store secrets outside images and source control, and use at least 32 random characters for JWT_SECRET. TRUST_PROXY=1 applies only behind one trusted proxy. Restrict direct API access.
3. Use a private authenticated database with encrypted storage, least-privilege credentials and backups. Use shared private storage across replicas. Set request size and processing time limits consistently at ingress and in the API. Add central rate limits if deploying multiple workers. Test large scans and timeouts under load before sizing resources.
4. Local uploaded originals are swept daily using DOCUMENT_RETENTION_DAYS, default 30. Database records, extracted text, remote assets, quotes and backups have independent lifetimes. Audit deletion attempts to remove originals and removes the database audit. Monitor remote failures. Define and implement your organisation's full retention and deletion process before collecting patient records. Avoid logging query strings, request bodies or document names.
5. Validate opt-in and opt-out flows against any contracted processor. Review privacy notices, incident response, data residency and applicable requirements with qualified reviewers. Keep external processing disabled until approved.
6. Validate price sources, eligibility, unit mapping and translated output with clinical and billing reviewers. Treat the bundled figures as dated snapshots. Set a reference refresh schedule and track changes in match coverage. No live inventory provider is enabled out of the box.
7. Monitor /api/health/ready and error rates. Run the README checks in isolation. Exercise interrupted uploads and database failures. Review locks and concurrent updates at target load. The lease serialises writes but multi-collection operations are not atomic across crashes. Implement a recovery procedure for interrupted jobs. Account recovery, email verification, central monitoring and independent security review are outstanding before wider deployment.

## Rollback

Record image digests and configuration separately from secrets. Stop incoming writes during rollback. Restore the previous release and, if needed, the corresponding database and file backups together. Validate an owned audit, a cross-account denial, a report and a test deletion after recovery.
