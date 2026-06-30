# YuGrow AI Coach Chat

A ChatGPT-style coaching frontend for the YuGrow AI Coach API. Built with plain HTML, CSS, and JavaScript — no build step required.

## Features

- Firebase login (`POST /api/v1.0/admin/login/`) with session stored in `sessionStorage`
- ChatGPT-like layout: conversation sidebar, new chat, centered message thread
- Runtime conversation endpoints (PREMIUM_USER): new, send, list, get, feedback
- Thumbs up/down on AI responses
- Logout clears the session
- YuGrow green theme

## Quick start

```bash
python3 -m http.server 5500
```

Open [http://localhost:5500/](http://localhost:5500/) and sign in with a **PREMIUM_USER** account.

The dev API defaults to `https://ai-coach-dev.yugrow.co` in `js/config.js`. Override for local backend:

```text
http://localhost:5500/?api=http://localhost:8116
```

Health check: `GET {baseUrl}/health/` → `{"status":"ok"}`

## Authentication

Login returns a Firebase ID token. The app stores it in `sessionStorage` under `yugrow_auth_session` and sends `Authorization: Bearer <token>` on every API call.

Only accounts with the **PREMIUM_USER** role can use the chat. Admin-only accounts are rejected at login.

Tokens expire after ~1 hour. Re-sign in if you get a 401.

## API endpoints used

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/health/` | GET | Connectivity check |
| `/api/v1.0/admin/login/` | POST | Sign in |
| `/api/v1.0/yugrow/conversations/new/` | POST | First message (creates conversation) |
| `/api/v1.0/yugrow/conversations/{id}/send/` | POST | Follow-up messages |
| `/api/v1.0/yugrow/conversations/` | GET | List my conversations |
| `/api/v1.0/yugrow/conversations/{id}/` | GET | Get conversation with messages |
| `/api/v1.0/yugrow/conversations/messages/{id}/feedback/` | POST | Thumbs up/down |

See `ai-coach-api.postman_collection.json` for the full API reference.

## CORS

Your backend must allow the frontend origin:

```python
CORS_ALLOWED_ORIGINS = [
    "http://localhost:5500",
]
```

## Project structure

```text
.
├── index.html
├── README.md
├── ai-coach-api.postman_collection.json
├── css/
│   └── styles.css
└── js/
    ├── config.js   — base URL
    ├── auth.js     — session storage
    ├── api.js      — HTTP client
    └── app.js      — UI logic
```
