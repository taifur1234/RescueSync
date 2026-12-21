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
| CLIENT_ORIGIN | `https://rescuesync-taifur1234.netlify.app` |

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
