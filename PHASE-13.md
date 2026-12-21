# Phase 13 · Live dispatch demo

Run the backend from this repository with `npm run dev` or `npm start`. Run the frontend with `npm run dev`. Keep both directories in the deployment because the dispatcher imports the same distance and skill helpers as the dashboard. Use HTTPS or localhost for browser geolocation.

## Three-screen demo

1. Open three separate browser profiles for the citizen, volunteer and admin. Sessions use cookies, so tabs in the same profile share a login.
2. For the Indore fixtures, use `citizen1@example.com` and `volunteer1@example.com`. Keep the volunteer available and free. On the citizen SOS form choose **Use demo location**. The demo pin represents a fixed starting point. Any fresh volunteer GPS shared by that account takes priority. Do not enable device GPS outside the test area when demonstrating Indore matching.
3. For a live GPS drill with ordinary accounts, use a verified volunteer. Turn on **Available** and **Share GPS** before the SOS. Enter a request pin using GPS or the map. A text address alone goes to admin review. Automatic matching keeps seeded demo volunteers and ordinary requesters separate.
4. New SOS requests trigger dispatch. The offer lasts 30 seconds. The admin can withdraw the offer to pause automation and assign a replacement manually. Only automatic offers have a deadline. An expired or declined offer excludes that volunteer for that case. The admin receives an alert if no match remains. New eligible volunteers are checked periodically.
5. Accept the offer. The citizen can choose **Share GPS** after acceptance. Until then the destination stays at the SOS pin. With GPS enabled the map updates for both participants and the admin. Keep the dashboard open. Moving away from the page, locking the phone or losing permission may interrupt updates. GPS fixes expire after 60 seconds and are held in memory on one backend process.
6. Choose **Road route & ETA** to send the two rounded coordinates to the public OSRM routing service. The map shows driving directions and an estimated travel time without traffic. Movement can trigger a new route after 30 seconds. If routing fails, use the clearly labelled straight-line distance. A free public endpoint can be unavailable or rate limited. Set `VITE_OSRM_URL` to your own OSRM base URL if needed and rebuild. See the [OSRM API](https://project-osrm.org/docs/v5.24.0/api/) and [usage policy](https://github.com/Project-OSRM/osrm-backend/wiki/Api-usage-policy).
7. GPS progress uses movement toward the destination. **Nearby** appears within 500 m. **Arrived** needs two accurate fixes at least four seconds apart within the 50 m threshold, including the volunteer accuracy margin. Use the manual controls if GPS is unreliable. The volunteer requests confirmation, then the citizen confirms or requests more help.

## Matching and testing

The automatic search considers verified, available, unsuspended volunteers within 25 km, with no current assignment. Live fixes must be fresh and report accuracy within 150 m. Primary skill takes priority, then distance in 100 m bands, with skill and rating scores used within each band. The nearest person may differ from the best qualified responder.

Build the frontend first. Run `npm run test:dispatch` from the backend with Atlas access and Edge installed. Set `BROWSER_CHANNEL` to another installed Playwright Chromium channel as needed. The test uses a random isolated Atlas database, simulated device movement, browser clicks, the public routing endpoint, and a real 30-second timeout. It removes its own test collections on exit. It does not issue public emergency calls or validate physical field performance.
