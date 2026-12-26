# Deploying BillLens

**Status: prepared, not yet tested on a live host.** The Docker files and CI workflow were written and checked for syntax only. Build and run them once before relying on them.

## Local stack with Docker
    cp backend/.env.example backend/.env     # set JWT_SECRET (32+ random characters); GEMINI_* is optional
    docker compose up --build                # open http://localhost:8080
    # load medicine data once:
    docker compose exec api npm run fetch:brands
    docker compose exec api npm run import:medicines -- data/external/updated_indian_medicine_data.csv

## Production checklist
- **Same site for web and API.** The session cookie is `SameSite=Strict`. Serve the frontend and `/api` from one domain (the nginx config does this). Hosting them on different domains will break sign-in.
- **HTTPS, then `NODE_ENV=production`.** In production the cookie is `Secure`, so plain http will not sign in. Set `TRUST_PROXY=1` behind one proxy.
- **Database:** MongoDB Atlas with backups on. Put its URI in `MONGODB_URI`. Brand data is a one-time import into the same database.
- **Secrets:** keep `.env` out of Git. Rotate `JWT_SECRET` to sign everyone out.
- **Files:** uploads use the `uploads` volume; Cloudinary is optional. Files are deleted when an audit is deleted or after `DOCUMENT_RETENTION_DAYS`.
- **AI:** `GEMINI_DOCUMENT_PROCESSING=true` plus a ticked consent box per audit is required before any document goes to Google. Read the current Gemini API terms first.
- **Health:** `/api/health/ready` returns 503 when the database is down; Docker uses it for the container health check.
- **Rollback:** tag each image (`docker tag`), redeploy the previous tag. Restore the database from an Atlas snapshot if data changed.
- **Not covered:** monitoring and alerting, email verification, password reset, legal review (for example under the DPDP Act).
