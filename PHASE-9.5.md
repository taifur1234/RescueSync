# RescueSync uploads and contact delivery

## Current setup

Run npm ci in backend and frontend after pulling updated packages. Use the existing backend/.env MongoDB Atlas connection. Restart the API and Vite. No additional external service or upload API key is required.

- Sharp decodes a single JPG, PNG or WebP file up to 5 MiB and 25 megapixels. The API re-encodes it to WebP without original metadata. Profile images fit within 480 pixels. Incident photos and training documents fit within 1800 pixels.
- The image bytes live in private application fields in Atlas. The browser requests them through session-checked endpoints. Profile photos are owner-only. Incident images are available to the owner, admins and the accepted volunteer during the assignment.
- Verification is manual. Submit a training or volunteer credential scan with private identifiers covered. Pending proof is visible to admins. Approval or rejection removes the scan from the active account record. Configure backup retention separately. PDF uploads and automatic identity verification are not included.
- Contact Us writes to the contactMessages collection. Admins use Inbox to mark messages handled or reopen them. Clicking an email address opens the local mail client. No automatic email is sent.
- A volunteer requests confirmation after arrival. The citizen may confirm or request more help. The volunteer remains assigned until confirmation or admin withdrawal. Ratings are optional, once per confirmed volunteer rescue.

## Optional production migration to Amazon S3

This is a future implementation plan. Setting environment variables alone does not switch the storage backend.

1. Create a dedicated bucket in the chosen region. Enable [Block Public Access](https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-control-block-public-access.html). Configure encryption and a retention policy for scans, including any old object versions.
2. Give the backend deployment role limited PutObject, GetObject and DeleteObject permissions for the upload prefixes. Use an AWS profile locally. Keep credentials out of the browser, Vite variables, Git and chat.
3. Install @aws-sdk/client-s3 in backend. Configure AWS_REGION and a server-only UPLOAD_BUCKET. Replace the Atlas Buffer writes in the avatar, rescue and application handlers with private PutObject calls after Sharp validation. Generate random object keys. Store the keys and content metadata in MongoDB.
4. Keep existing per-user and assignment checks in the media controller. Stream GetObject through the API with no-store responses. If direct downloads are essential, use [short-lived presigned URLs](https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html) only after authorization. Anyone with such a URL can use it until expiry.
5. Migrate in batches, verify reads and retain a rollback window. Remove replaced photos and reviewed scans, retry failed deletions and clean up orphaned uploads. Test unauthorized access, expiry, reassignment and cleanup in a staging bucket first.
