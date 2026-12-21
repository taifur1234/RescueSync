# RescueSync on Render and Netlify

Use the private [GitHub repository](https://github.com/taifur1234/RescueSync), branch `main`. Authorize each hosting provider for this repository. GitHub privacy does not restrict access to the deployed URLs. Use only test accounts and synthetic incidents during a public demo.

## 1. Backend on Render

Open [New Blueprint](https://dashboard.render.com/blueprint/new) or choose **New → Blueprint** in the [Render dashboard](https://dashboard.render.com/). Connect GitHub and select **taifur1234/RescueSync**. Select `main` and `render.yaml` in the repository root. Review the plan before applying. It should create one **Free** web service in Singapore. Skip any paid extras.

Enter the values of `MONGODB_URI` and `GROQ_API_KEY` from your local `backend/.env` in Render's secret prompts. Copy only the values. Never put these in Netlify, a screenshot, GitHub or chat. The service uses the existing `rescuesync` Atlas database. Render supplies the port.

The Blueprint sets these build options automatically.

| Setting | Value |
| --- | --- |
| Root Directory | Leave blank |
| Build Command | `npm --prefix backend ci --omit=dev` |
| Start Command | `npm --prefix backend start` |
| Health Check Path | `/api/health` |
| CLIENT_ORIGIN | `https://rescuesyncc.netlify.app` |

Keep the repository root available because the matching engine imports two shared helpers from the frontend. Copy the actual Render HTTPS URL on the service page. Do not assume the proposed name is available.

## 2. Atlas network access

In the Render service, open **Connect → Outbound**. Copy the outbound IP ranges into the [Atlas dashboard](https://cloud.mongodb.com/) under **Network Access → IP Access List** for the cluster project. These ranges are shared. Give the database user only the privileges needed for RescueSync. Wait for the rules to become active.

Open the actual backend URL with `/api/health/ready` appended. Expect HTTP 200 with `{"database":"ready"}`. A successful `/api/health` alone only verifies the process. Before running the hosted demo, stop any local backend worker using the same database so GPS and dispatch run in one process.

## 3. Frontend on Netlify

Open [Import a Git project](https://app.netlify.com/start), choose GitHub, then select **taifur1234/RescueSync**. If needed use **Add new project → Import an existing project**. Choose the Free plan, branch `main` and project name `rescuesync-taifur1234` if available. Keep the Git connection for automatic deployments.

The root `netlify.toml` sets the base to `frontend`, the build to `npm run build:netlify` and publish directory to `dist` relative to the base. Check that the final output path is `frontend/dist`.

Before deploying, set **VITE_RENDER_ORIGIN** to the actual backend origin, for example `https://rescuesync-api-taifur1234.onrender.com`. Do not add a trailing slash or `/api`. Keep **VITE_API_URL** at `/api`. Choose **Deploy**.

If your actual Netlify host differs, update `CLIENT_ORIGIN` in `render.yaml` to the exact HTTPS origin without a trailing slash and push to main. Sync the Blueprint. A different Render hostname requires changing **VITE_RENDER_ORIGIN** and rebuilding Netlify.

## 4. Smoke test

- Visit the Netlify URL with `/api/health/ready` appended. Expect the same database-ready JSON.
- Open `/login` directly, sign in and refresh a dashboard to check the secure session cookie and SPA routing.
- Use separate browser profiles for citizen, volunteer and admin. Check WebSocket connection, chat, GPS permissions and live updates with a test SOS. Use the [demo guide](PHASE-13.md).
- The HTTPS API stays on the Netlify origin. Socket.IO connects directly to Render using a short-lived, single-use ticket. Keep one Render instance for the in-memory ticket and GPS stores.
- Check the [Render Free limits](https://render.com/docs/free) and [Netlify usage](https://www.netlify.com/pricing/). A sleeping backend can take longer to wake than a [Netlify proxy request](https://docs.netlify.com/manage/routing/redirects/rewrites-proxies/) allows. Open Render readiness before presenting. A free instance is for demonstration, with no guarantee of emergency availability.

## Road matching for the hackathon

The backend uses the [OSRM driving table](https://project-osrm.org/docs/v5.24.0/api/#table-service) at `https://router.project-osrm.org` by default. No API key is required. For a private OSRM instance, set `OSRM_URL` on Render and `VITE_OSRM_URL` on Netlify to the same HTTPS base URL and rebuild. Use synthetic locations for public demonstrations. Routing sends coordinates rounded to four decimal places to the provider. Treat these as sensitive location data.

The server batches up to 48 origins and 48 destinations per lookup and reuses estimates for 45 seconds. A missing route or a road snap over 500 m excludes that pair from automatic assignment. When road data is unavailable, including service outages and overflow pairs, matching can fall back to straight-line distance. The dashboard labels that fallback. Assignment estimates exclude live traffic and temporary closures. Confirm road safety with responders.

Run `node --test backend/tests/priority.test.js` from the repository root for offline dispatch checks.

## Dynamic replanning

Admin → Road closures opens a private preview. For an isolated demonstration, use a test database. **Apply to dispatch** replaces all active zones on the server for every automatic case, including real accounts. Only publish verified closures. **Reset** resets the preview. **Clear active closures** removes the server override. Up to three zones are shared by one backend process for 15 minutes or until restart. External map apps do not receive these restrictions.

Dispatch can move an unaccepted automatic offer when a route is blocked or a critical case needs the responder. It tries available volunteers first. Displaced cases return to the queue. Existing manual assignments and accepted tasks stay assigned. The release and new offer are separate conditional database writes. If interrupted, unassigned cases are reconsidered on the next dispatch pass. Monitor unassigned cases and verify access manually if routing fails.

Run `node --test backend/tests/replan.test.js` to exercise these transitions with synthetic storage. From `frontend`, run `npm run build` and then `node scripts/closure-audit.mjs` for isolated UI checks. The optional `--live` flag sends public sample coordinates to OSRM while keeping dispatch changes simulated.

## Ten-incident demonstration

Sign in as an admin and open **Rescue simulation**. The drill runs in the browser with a schematic Indore road network, fictional travel and service times, and three cross-trained teams. All teams can respond, with a preference for a matching specialty. No simulated assignment, alert or closure is sent to the server.

1. Start at 1×. One second represents one simulated minute. Nine reports are initially active.
2. Select **Critical report** to pause at minute 1. Team C's pending offer moves from Palasia to the tenth incident in Khajrana.
3. Select **Road closes** to see Team A's route change from three to seven minutes. The western road reopens at minute 18.
4. Resume at 4×, or use **Results** to jump to minute 50. Compare the unserved count at different times by dragging the slider. A reported incident counts as unserved until the first arrival. Average response includes waiting and the two-minute offer period, and excludes incidents still awaiting arrival.

5. Switch between **Fixed plan** and **RescueSync** at minute 1 to show how Team C handles the new fire. Each fixed team works its own specialty queue in report order, with incident number breaking ties. Both plans use the same roads and detour.
6. Select **Results**, then **Compare plans**. At minute 50 the fixed team is still travelling to Rau. Compare arrival counts alongside response averages because those averages cover different sets of incidents.

Run `npm run build` followed by `npm run test:simulation` from `frontend` to test the demo with a local admin fixture.
