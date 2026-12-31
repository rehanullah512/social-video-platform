# Cloudflare R2 connection guide

Status: setup instructions for the existing provider-neutral S3-compatible media adapter. No Cloudflare credentials or bucket are committed to this repository.

## What this connects

The backend already uses `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner` through `backend/src/services/object-storage.ts`. Configure that adapter with the Cloudflare R2 S3 endpoint; the Flutter app continues to call the backend media API and must never receive R2 credentials.

R2 is object storage, not a video transcoding service. Uploads are quarantined after receipt; they must not be treated as playable until a trusted processing/validation workflow marks them ready.

## 1. Create the R2 bucket

1. Sign in at https://dash.cloudflare.com/.
2. Open **R2 Object Storage** and activate it.
3. Create a **Standard** bucket, for example `social-video-platform-media`.
4. Keep the bucket private. Do not enable public bucket access or publish object URLs.
5. Select the closest available region to the expected users if location selection is offered; document the selected location for operations.

R2 Standard currently includes a monthly free allowance of 10 GB-month storage, 1 million Class A operations, and 10 million Class B operations. Usage above the allowance can incur charges. Check current pricing before enabling uploads: https://developers.cloudflare.com/r2/pricing/.

## 2. Create a restricted R2 API token

Create an R2 token limited to this bucket with only the permissions needed by the backend (object read and write, including delete only if the application delete route is enabled). Copy the Access Key ID and Secret Access Key once and store them in the backend hosting provider's secret/environment-variable manager.

Never put these values in Flutter, source code, a committed .env file, issue comments, chat messages, screenshots, or client-side configuration. Do not use an account-wide token when a bucket-scoped token is available.

## 3. Configure backend runtime environment

Set these variables in the environment where the Node.js API actually runs:

```dotenv
OBJECT_STORAGE_ENDPOINT=https://<ACCOUNT_ID>.r2.cloudflarestorage.com
OBJECT_STORAGE_REGION=auto
OBJECT_STORAGE_BUCKET=social-video-platform-media
OBJECT_STORAGE_ACCESS_KEY_ID=<R2_ACCESS_KEY_ID>
OBJECT_STORAGE_SECRET_ACCESS_KEY=<R2_SECRET_ACCESS_KEY>
```

Replace `<ACCOUNT_ID>` with the Cloudflare account ID and use the exact bucket name and credentials created above. The endpoint is the account's R2 S3 API endpoint.

For local development, place the values in `backend/.env` (if that is the project's local env-file convention) and ensure the file is git-ignored. For a deployed API, configure them as server-side runtime secrets in its hosting platform and restart/redeploy the service. GitHub repository secrets are only needed if a trusted deployment workflow explicitly transfers them to the runtime; they do not automatically configure a running API.

## 4. Optional bucket CORS

CORS is needed for browser-based direct uploads, not normally for native Android HTTP requests. If a browser client is used, configure the bucket CORS policy with only the exact production web origin(s), allow the required methods (PUT and any required HEAD/GET), and allow only required headers such as Content-Type. Do not use wildcard origins for authenticated user uploads.

## 5. Verify the connection safely

1. Deploy/restart the backend with the environment variables.
2. Confirm the backend starts and reports media storage configured without logging secrets.
3. Authenticate a test account and call `POST /v1/media/uploads` with a supported test video's filename, MIME type, and exact byte size.
4. Upload the bytes to the returned short-lived PUT URL using the returned Content-Type header.
5. Call `POST /v1/media/:mediaId/complete`; confirm the asset becomes `quarantined` only after the backend's R2 HEAD check matches size and MIME type.
6. Confirm unauthenticated users cannot initialize uploads, access private objects, or obtain playback URLs.
7. Confirm deletion removes the object and updates the database state.

Do not mark the media pipeline beta-ready after this smoke test alone. File-signature/codec validation, malware policy, isolated processing/transcoding, ready-state promotion, production playback and physical-device tests remain separate acceptance requirements.

## Free-plan and cost safeguards

- Keep the bucket on Standard storage to use the stated free allowance.
- Monitor storage and Class A/Class B operation usage in Cloudflare.
- R2 usage beyond the included monthly allowance is chargeable; the free allowance is not a hard spending cap.
- Do not enable Cloudflare Stream or any paid plan/add-on without explicit CEO approval.
- Do not upload real user content during initial integration tests; use a small synthetic test video.
