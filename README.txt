F1 Live MERN Demo (OpenF1 integration, F1-themed UI)

What you get
- React client with a dark F1-styled theme (Ferrari red accents)
- Express server with JWT auth + polls/chat (NeDB file storage)
- OpenF1.org integration (no MongoDB needed):
  - /api/openf1/sessions/latest – list the latest meeting's sessions
  - /api/openf1/drivers?session_key=latest – driver meta
  - /api/openf1/position?session_key=latest – driver positions (polled)
  - /api/stats – mapped drivers for quick UI

Run locally
1) Backend
   cd server
   npm install
   # optional: create .env to set OPENF1_TOKEN=<your token> for real-time live sessions
   npm run dev
2) Frontend
   cd ../client
   npm install
   npm start

.env options (server)
- JWT_SECRET=change_me
- OPENF1_BASE=https://api.openf1.org/v1
- OPENF1_TOKEN=... (optional; apply for a token at openf1.org to remove limits and get live session access)

Notes
- Without OPENF1_TOKEN you can still fetch historical / post-session data. During an active session you may see limited or delayed data.
- UI colors match F1 vibes; customize in client/src/styles.css
- DB files persist in server/db/

Deploy later
- Build client: npm run build
- Serve from server (already configured)
- Host server on Render/Fly/EC2; set env vars and OPENF1_TOKEN for live race nights.