// Node.js backend for video conferencing app
// Run: node backend/server.cjs
// Endpoints:
//   GET  /requests?action=list   — list all join requests
//   POST /requests               — add/update/clear requests
//   POST /verify                 — verify email or student ID (server-side, credentials never sent to browser)
//   GET  /config                 — return only non-sensitive config (requireApproval flag)
//   GET  /lock                   — get current room lock state
//   POST /lock                   — set room lock state { locked: true/false }

const http = require('http');
const fs   = require('fs');
const path = require('path');

const PORT          = 8080;
const REQUESTS_FILE = path.join(__dirname, 'requests.json');
const DATA_FILE     = path.join(__dirname, 'data.json');
const LOCK_FILE     = path.join(__dirname, 'lock.json');

// Ensure requests file exists
if (!fs.existsSync(REQUESTS_FILE)) {
  fs.writeFileSync(REQUESTS_FILE, '[]', 'utf8');
}

// Ensure lock file exists (default: unlocked)
if (!fs.existsSync(LOCK_FILE)) {
  fs.writeFileSync(LOCK_FILE, JSON.stringify({ locked: false }), 'utf8');
}

function readRequests() {
  try { return JSON.parse(fs.readFileSync(REQUESTS_FILE, 'utf8')); }
  catch { return []; }
}

function writeRequests(data) {
  fs.writeFileSync(REQUESTS_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function readData() {
  try { return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); }
  catch { return null; }
}

function readLock() {
  try { return JSON.parse(fs.readFileSync(LOCK_FILE, 'utf8')); }
  catch { return { locked: false }; }
}

function writeLock(state) {
  fs.writeFileSync(LOCK_FILE, JSON.stringify(state, null, 2), 'utf8');
}

function setCORSHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Content-Type', 'application/json');
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try { resolve(JSON.parse(body)); }
      catch { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  setCORSHeaders(res);

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  const url = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = url.pathname;

  // ── GET /config — return only requireApproval (no credentials) ─────────────
  if (req.method === 'GET' && pathname === '/config') {
    const data = readData();
    res.writeHead(200);
    res.end(JSON.stringify({
      requireApproval: data?.meeting?.requireApproval ?? true,
    }));
    return;
  }

  // ── GET /lock — return current lock state ──────────────────────────────────
  if (req.method === 'GET' && pathname === '/lock') {
    const lock = readLock();
    res.writeHead(200);
    res.end(JSON.stringify(lock));
    return;
  }

  // ── POST /lock — set lock state ────────────────────────────────────────────
  if (req.method === 'POST' && pathname === '/lock') {
    let body;
    try { body = await readBody(req); }
    catch {
      res.writeHead(400);
      res.end(JSON.stringify({ error: 'Invalid JSON' }));
      return;
    }
    if (typeof body.locked !== 'boolean') {
      res.writeHead(400);
      res.end(JSON.stringify({ error: 'Missing locked boolean' }));
      return;
    }
    writeLock({ locked: body.locked });
    console.log(`🔒 Room ${body.locked ? 'LOCKED' : 'UNLOCKED'} by host`);
    res.writeHead(200);
    res.end(JSON.stringify({ success: true, locked: body.locked }));
    return;
  }

  // ── POST /verify — verify email or student ID server-side ──────────────────
  if (req.method === 'POST' && pathname === '/verify') {
    let body;
    try { body = await readBody(req); }
    catch {
      res.writeHead(400);
      res.end(JSON.stringify({ error: 'Invalid JSON' }));
      return;
    }

    const input = (body.credential || '').trim().toLowerCase();
    if (!input) {
      res.writeHead(400);
      res.end(JSON.stringify({ error: 'No credential provided' }));
      return;
    }

    const data = readData();
    if (!data) {
      res.writeHead(500);
      res.end(JSON.stringify({ error: 'Server config not found' }));
      return;
    }

    const hosts   = data.hosts   || [];
    const members = data.allowedMembers || [];

    // Check hosts first
    const matchedHost = hosts.find(h =>
      h.email.toLowerCase() === input || h.id.toLowerCase() === input
    );
    if (matchedHost) {
      res.writeHead(200);
      res.end(JSON.stringify({
        verified: true,
        isHost: true,
        role: matchedHost.role,
        name: matchedHost.name,
        email: matchedHost.email,
        id: matchedHost.id,
      }));
      return;
    }

    // Check allowed members
    const matched = members.find(m =>
      m.email.toLowerCase() === input ||
      m.studentId.toLowerCase() === input
    );
    if (matched) {
      res.writeHead(200);
      res.end(JSON.stringify({
        verified: true,
        isHost: false,
        name: matched.name,
        email: matched.email,
        studentId: matched.studentId,
      }));
      return;
    }

    // Not found
    res.writeHead(200);
    res.end(JSON.stringify({ verified: false }));
    return;
  }

  // ── GET /requests ──────────────────────────────────────────────────────────
  if (req.method === 'GET' && pathname === '/requests') {
    const action = url.searchParams.get('action') || 'list';
    if (action === 'list') {
      res.writeHead(200);
      res.end(JSON.stringify(readRequests()));
    } else if (action === 'clear') {
      writeRequests([]);
      res.writeHead(200);
      res.end(JSON.stringify({ success: true }));
    } else {
      res.writeHead(400);
      res.end(JSON.stringify({ error: 'Unknown action' }));
    }
    return;
  }

  // ── POST /requests ─────────────────────────────────────────────────────────
  if (req.method === 'POST' && pathname === '/requests') {
    let body;
    try { body = await readBody(req); }
    catch {
      res.writeHead(400);
      res.end(JSON.stringify({ error: 'Invalid JSON' }));
      return;
    }

    const { action } = body;
    const requests = readRequests();

    if (action === 'add') {
      // ── Check if room is locked before accepting new requests ──
      const lock = readLock();
      if (lock.locked) {
        res.writeHead(200);
        res.end(JSON.stringify({
          success: false,
          locked: true,
          message: 'The meeting is currently locked by the host. Please try again later.',
        }));
        return;
      }

      const request = body.request;
      if (!request || !request.id) {
        res.writeHead(400);
        res.end(JSON.stringify({ error: 'Missing request data' }));
        return;
      }
      if (requests.find(r => r.id === request.id)) {
        res.writeHead(200);
        res.end(JSON.stringify({ success: true, duplicate: true }));
        return;
      }
      requests.push(request);
      writeRequests(requests);
      res.writeHead(200);
      res.end(JSON.stringify({ success: true }));
      return;
    }

    if (action === 'update') {
      const { id, status } = body;
      if (!id || !['approved', 'denied'].includes(status)) {
        res.writeHead(400);
        res.end(JSON.stringify({ error: 'Missing id or invalid status' }));
        return;
      }
      const idx = requests.findIndex(r => r.id === id);
      if (idx === -1) {
        res.writeHead(404);
        res.end(JSON.stringify({ error: 'Request not found' }));
        return;
      }
      requests[idx].status = status;
      writeRequests(requests);
      res.writeHead(200);
      res.end(JSON.stringify({ success: true }));
      return;
    }

    if (action === 'clear') {
      writeRequests([]);
      // Also unlock the room when host clears (meeting ended)
      writeLock({ locked: false });
      res.writeHead(200);
      res.end(JSON.stringify({ success: true }));
      return;
    }

    res.writeHead(400);
    res.end(JSON.stringify({ error: 'Unknown action' }));
    return;
  }

  res.writeHead(404);
  res.end(JSON.stringify({ error: 'Not found' }));
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.log(`ℹ️  Port ${PORT} is already in use — backend is already running.`);
    console.log(`   No action needed. The existing server will handle requests.`);
    process.exit(0);
  } else {
    console.error('Server error:', err);
    process.exit(1);
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ Meeting server running at http://localhost:${PORT}`);
  console.log(`   Endpoints: GET /config, POST /verify, GET/POST /requests, GET/POST /lock`);
  console.log(`   Data file: ${DATA_FILE}`);
  console.log(`   Press Ctrl+C to stop.`);
});
