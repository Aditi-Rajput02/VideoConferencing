# 🎥 Conference Hub — Invite-Only Video Conferencing

A Jitsi-powered video conferencing app with **invite-only access**, **server-side identity verification**, and **host approval** for joining meetings.

---

## ✨ Features

- 🔐 **Server-side verification** — email/student ID checked on the backend (never exposed in browser)
- 👑 **Host approval** — host must admit each verified student before they can join
- 🔗 **Encrypted invite links** — room name is Base64-encoded in the URL
- 🌐 **Cross-device** — works across different browsers and devices on the same network
- 📱 **No download needed** — runs in any modern browser via Jitsi Meet

---

## 📁 Project Structure

```
videoConferencing/
├── backend/
│   ├── server.cjs       ← Node.js API server (port 8080)
│   ├── data.json        ← Hosts & allowed members list (PRIVATE — never sent to browser)
│   └── requests.json    ← Join requests storage (auto-created)
├── src/
│   ├── App.jsx          ← Main app, routing, host approval panel
│   ├── HomePage.jsx     ← Create Room / Join Room landing page
│   ├── JoinVerifyPage.jsx ← Identity verification + waiting room
│   └── meetingStore.js  ← API client for backend
├── vite.config.js       ← Vite dev server + proxy config
└── index.html
```

---

## 🚀 How to Run

### Prerequisites
- [Node.js](https://nodejs.org/) v18 or higher
- npm (comes with Node.js)

### Step 1 — Install dependencies

```bash
npm install
```

### Step 2 — Start the backend server

Open a terminal and run:

```bash
node backend/server.cjs

```

You should see:
```
✅ Meeting server running at http://localhost:8080
   Endpoints: GET /config, POST /verify, GET/POST /requests
```

> Keep this terminal open while using the app.

### Step 3 — Start the frontend (in a new terminal)

```bash
npm run dev
```

You should see:
```
VITE ready in 600ms
➜  Local: http://localhost:5173/
```

### Step 4 — Open the app

Go to **http://localhost:5173** (or whichever port Vite picks) in your browser.

---

## 👥 How to Use

### As a Host

1. Go to `http://localhost:5173`
2. Enter your name → click **Create Room** tab → enter a room name → click **Create & Join**
3. On the verify page, enter your **host ID** (e.g. `host001`) or **host email** (e.g. `smith@university.edu`)
4. Confirm your display name → click **Join Meeting**
5. Click the 🔗 **Invite** button to copy the invite link → share it with students
6. When students request to join, you'll see an **Admit / Deny** notification — click ✓ **Admit** to let them in

### As a Student

1. Open the invite link shared by the host
2. Enter your **student ID** (e.g. `STU001`) or **email** (e.g. `alice@student.edu`)
3. Confirm your display name → click **Request to Join**
4. Wait for the host to admit you — you'll be automatically redirected into the meeting

---

## 🔧 Customizing the Invite List

Edit **`backend/data.json`** to add/remove hosts and students:

```json
{
  "meeting": {
    "requireApproval": true
  },
  "hosts": [
    { "id": "host001", "name": "Prof. Smith", "email": "smith@university.edu", "role": "host" },
    { "id": "host002", "name": "Dr. Johnson", "email": "johnson@university.edu", "role": "sub-host" }
  ],
  "allowedMembers": [
    { "studentId": "STU001", "email": "alice@student.edu", "name": "Alice Johnson" },
    { "studentId": "STU002", "email": "bob@student.edu",   "name": "Bob Williams"  }
  ]
}
```

| Field | Description |
|-------|-------------|
| `requireApproval` | `true` = host must admit each student. `false` = verified students join instantly |
| `hosts[].id` | Host login ID (e.g. `host001`) |
| `hosts[].email` | Host login email |
| `hosts[].role` | `"host"` or `"sub-host"` |
| `allowedMembers[].studentId` | Student login ID (e.g. `STU001`) |
| `allowedMembers[].email` | Student login email |

---

## 🔌 Backend API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/config` | Returns `{ requireApproval: true/false }` |
| `POST` | `/verify` | Verifies a credential. Body: `{ "credential": "host001" }` |
| `GET` | `/requests?action=list` | Lists all join requests |
| `POST` | `/requests` | Add / update / clear requests |

---

## ⚠️ Notes

- The backend must be running **before** opening the app, otherwise verification will fail
- Both servers must run simultaneously: `node backend/server.cjs` + `npm run dev`
- `backend/data.json` is **never sent to the browser** — credentials are verified server-side only
- For production deployment, replace the Node.js backend with a proper server and use HTTPS
