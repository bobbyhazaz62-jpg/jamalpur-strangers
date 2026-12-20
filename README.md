# JTI STRANGERS

Sky-blue anonymous random chat starter, built with Node.js, Express and Socket.IO.

## Features
- Anonymous one-to-one random chat
- Optional self-selected gender and preference filter
- Next stranger / stop
- Open public lobby
- Report and block controls
- Responsive mobile-friendly interface
- `/health` endpoint for Render

## Run locally
1. Install Node.js 18 or newer.
2. Run `npm install`
3. Run `npm start`
4. Open `http://localhost:3000`

## Deploy on Render
1. Push this project to the GitHub repository `fahadbhai111/jti-strangers`.
2. In Render choose **New + → Blueprint** and connect that repository, or create a Web Service.
3. If creating manually: Runtime `Node`, Build Command `npm install`, Start Command `npm start`.
4. Deploy. Render will provide the public URL.

## Important before public launch
This is a starter/demo. Matchmaking queues, lobby history, blocks, and reports are in server memory and reset when the server restarts. For a real public launch, add persistent storage (such as Redis/Postgres), stronger moderation/report review, abuse prevention, privacy policy, age safeguards, and operational monitoring. Do not collect sensitive personal information. The report feature currently records minimal report metadata in memory and does not provide an admin review dashboard.
