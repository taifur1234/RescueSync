# RescueSync

[Deploy with GitHub, Render and Netlify](DEPLOYMENT.md) · [Run the three-screen rescue demo](PHASE-13.md)

Use Node.js 22.12+ and npm. From the project root, run each service in its own terminal.

| Service | Install from lockfile | Start development |
| --- | --- | --- |
| Backend | `npm --prefix backend ci` | `npm --prefix backend run dev` |
| Frontend | `npm --prefix frontend ci` | `npm --prefix frontend run dev` |

Set `MONGODB_URI` in `backend/.env` before starting Express. Express starts immediately and retries failed MongoDB connections with increasing delays up to 60 seconds. The account service returns HTTP 503 until the connection and unique email index on `rescuesync.users` are ready. Check `/api/health` for API availability and `/api/health/ready` for database readiness. Keep credentials out of frontend files and source control. The local URL in `backend/.env.example` is for a separate development database. The server never switches databases automatically.

Run `npm --prefix backend test` to check health and auth validation. To include the database test, set `TEST_MONGO_PORT` to the port of an isolated local MongoDB instance. This test uses the local instance only.

Open the URL printed by Vite (usually http://localhost:5173). The landing page prepares local drafts for sharing. The Vite proxy forwards /api/health to Express. The direct API URL is http://localhost:5000/api/health.

If changing the backend port, update the Vite proxy target or set VITE_API_URL to the complete API base URL including /api. Set CLIENT_ORIGIN to the frontend origin for direct cross-origin requests.

## Accounts

POST `/api/auth/signup` accepts fullName, email and password (6–128 characters). POST `/api/auth/login` accepts email and password. Both return the public profile and start a seven-day HttpOnly session. Signing in replaces the previous session for that user. GET `/api/auth/me` restores the current profile. POST `/api/auth/logout` accepts an empty JSON object and ends the session. Use HTTPS and NODE_ENV=production in deployment.

Run `npm --prefix frontend run build` for a production build and `npm --prefix backend start` to start Express without nodemon. When serving frontend/dist, proxy /api to Express or set VITE_API_URL before building.
