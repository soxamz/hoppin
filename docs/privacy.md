# Privacy and access rules

The repository is a local development foundation. These are the requirements for public features and deployment. Do not infer that every control is already implemented.

## Rooms and files

- A room code or QR link is a locator. Check a real session or an expiring, revocable guest grant. Hash guest credentials, rate-limit joining and store optional PINs with a password hashing algorithm. Never retain a recoverable PIN.
- Verify room state, membership, permission, asset relationship and expiry on every private operation. Prevent caching across members. Temporary rooms stop granting access at the deadline, independent of cleanup progress.
- Keep buckets private. Signed URLs are bearer capabilities. Bound them by room and membership deadlines. Already issued links can remain usable until their deadline. Never log links or embed permanent public URLs.
- Sign uploads only after reserving quota. Use immutable staging keys, enforce limits at storage, check actual bytes and file signatures, and isolate risky parsers. Remove abandoned uploads and reconcile late writes. The development worker runs media parsers in a separate process with a timeout. Validate OS-level isolation and late-write cleanup before releasing to the public.
- Before keeping a temporary room, verify ownership and resolve each contributor's expectations and permissions. Deny conversion after expiry or once deletion starts.

## Faces and documents

The face table is reserved for later work. Face processing stays disabled until an explicit consent, withdrawal, retention and deletion workflow is approved and tested. Permanent storage does not imply biometric permission. Keep searches within one authorized room and model version. Process query selfies transiently. Support removal of derived data and cluster membership on withdrawal or source deletion. Do not train on customer media.

Treat document contents, extracted text, embeddings, thumbnails and hashes as sensitive. Do not include them in analytics. Consider metadata such as location before making previews available.

## Deployment review

Use separate scoped credentials for services, restricted networks, TLS, rate limiting, tested backups and an explicit retention policy. Verify deletion of versions, history, branch snapshots and backups against stated promises. Cleanup removes objects and database rows from the active Neon branch. A development branch or retained history may still have an earlier copy. It cannot revoke copies already downloaded by users. Test access after expiry, guest revocation, cross-room IDs and in-flight writes before accepting real media.
