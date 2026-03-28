// Meeting request store — talks to Node.js backend directly (no proxy needed)
// Node.js backend must be running: node backend/server.cjs

const BACKEND = 'http://localhost:8080';

export const API_URL = `${BACKEND}/requests`;
export const VERIFY_URL = `${BACKEND}/verify`;
export const CONFIG_URL = `${BACKEND}/config`;

// Fetch all requests from backend
export async function getRequests() {
  try {
    const res = await fetch(`${API_URL}?action=list`, { cache: 'no-store' });
    if (!res.ok) return [];
    return await res.json();
  } catch (_) {
    return [];
  }
}

// Add a new join request
export async function addRequest(request) {
  try {
    await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'add', request }),
    });
  } catch (e) {
    console.error('addRequest failed:', e);
  }
}

// Update a request status: 'approved' | 'denied'
export async function updateRequestStatus(id, status) {
  try {
    await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update', id, status }),
    });
  } catch (e) {
    console.error('updateRequestStatus failed:', e);
  }
}

// Clear all requests (called when host exits meeting)
export async function clearRequests() {
  try {
    await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'clear' }),
    });
  } catch (e) {
    console.error('clearRequests failed:', e);
  }
}
