import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { addRequest, getRequests, VERIFY_URL, CONFIG_URL, LOCK_URL } from './meetingStore.js';

function decodeRoom(encoded) {
  try {
    return atob(encoded.replace(/-/g, '+').replace(/_/g, '/'));
  } catch (_) { return null; }
}

// Steps: 'verify' → 'waiting' → (approved) → calls onJoin
// If requireApproval=false and verified → calls onJoin directly

export default function JoinVerifyPage({ onJoin, onRequestJoin, pendingRequests }) {
  const { encodedRoom } = useParams();
  const navigate = useNavigate();
  const roomName = decodeRoom(encodedRoom);

  const [step, setStep] = useState('verify'); // 'verify' | 'name' | 'waiting' | 'denied' | 'locked'
  const [idInput, setIdInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [idError, setIdError] = useState('');
  const [nameError, setNameError] = useState('');
  const [verifiedMember, setVerifiedMember] = useState(null); // matched member from data.json
  const [config, setConfig] = useState(null); // { requireApproval }
  const [requestId, setRequestId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);

  // Load config from backend (requireApproval flag only — no credentials exposed)
  useEffect(() => {
    fetch(CONFIG_URL)
      .then(r => r.json())
      .then(data => setConfig(data))
      .catch(() => setConfig({ requireApproval: true }))
      .finally(() => setLoading(false));
  }, []);

  // Poll PHP backend every 2 seconds to detect host approval/denial (works cross-device)
  useEffect(() => {
    if (step !== 'waiting' || !requestId) return;
    const check = async () => {
      const all = await getRequests();
      const req = all.find(r => r.id === requestId);
      if (req?.status === 'approved') {
        onJoin(roomName, verifiedMember.name, false);
      } else if (req?.status === 'denied') {
        setStep('denied');
      }
    };
    check();
    const interval = setInterval(check, 2000);
    return () => clearInterval(interval);
  }, [step, requestId]);

  if (!roomName) {
    return (
      <div className="min-vh-100 d-flex align-items-center justify-content-center bg-light">
        <div className="text-center p-5">
          <div style={{ fontSize: '4rem' }}>🔗</div>
          <h2 className="fw-bold text-dark mt-3">Invalid Meeting Link</h2>
          <p className="text-secondary mb-4">This link appears to be broken or expired.</p>
          <button className="btn btn-primary px-4" onClick={() => navigate('/')}>Go to Home</button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-vh-100 d-flex align-items-center justify-content-center">
        <div className="text-center">
          <div className="spinner-border text-primary mb-3" role="status" />
          <p className="text-secondary">Loading meeting info…</p>
        </div>
      </div>
    );
  }

  // ── STEP 1: Verify email or student ID via backend API ──────────────────────
  const handleVerify = async (e) => {
    e.preventDefault();
    if (!idInput.trim()) { setIdError('Please enter your email or student ID'); return; }
    setVerifying(true);
    setIdError('');
    try {
      const res = await fetch(VERIFY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential: idInput.trim() }),
      });
      const data = await res.json();
      if (data.verified) {
        setVerifiedMember(data);
        setNameInput(data.name || '');
        setStep('name');
      } else {
        setIdError('Access denied. Your email or student ID is not on the invite list.');
      }
    } catch {
      setIdError('Could not reach the server. Please try again.');
    } finally {
      setVerifying(false);
    }
  };

  // ── STEP 2: Confirm name & submit join request ───────────────────────────────
  const handleSubmitName = async (e) => {
    e.preventDefault();
    if (!nameInput.trim()) { setNameError('Please enter your display name'); return; }

    const requireApproval = config?.requireApproval ?? true;

    if (!requireApproval || verifiedMember?.isHost) {
      // Instant join for hosts or when approval is off
      onJoin(roomName, nameInput.trim(), verifiedMember?.isHost || false);
    } else {
      // Check if room is locked before submitting request
      const id = `req_${Date.now()}`;
      try {
        const res = await fetch('http://localhost:8080/requests', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'add',
            request: {
              id,
              roomName,
              memberName: nameInput.trim(),
              studentId: verifiedMember.studentId || verifiedMember.id,
              email: verifiedMember.email,
              status: 'pending',
            },
          }),
        });
        const data = await res.json();
        if (data.locked) {
          // Room is locked — show locked message
          setStep('locked');
          return;
        }
      } catch {
        // fallback: proceed to waiting
      }
      setRequestId(id);
      setStep('waiting');
    }
  };

  // ── Shared card wrapper ──────────────────────────────────────────────────────
  const Card = ({ children }) => (
    <div className="min-vh-100 d-flex align-items-center justify-content-center"
      style={{ background: 'linear-gradient(135deg,#eff6ff 0%,#ecfeff 100%)' }}>
      <div className="container" style={{ maxWidth: '480px' }}>
        <div className="card border-0 shadow-lg rounded-4 overflow-hidden">
          <div style={{ height: '4px', background: 'linear-gradient(90deg,#2563eb,#0891b2)' }} />
          <div className="card-body p-5">{children}</div>
        </div>
      </div>
    </div>
  );

  // ── DENIED ──────────────────────────────────────────────────────────────────
  if (step === 'denied') {
    return (
      <Card>
        <div className="text-center">
          <div style={{ fontSize: '3.5rem' }}>🚫</div>
          <h3 className="fw-bold text-danger mt-3">Access Denied</h3>
          <p className="text-secondary mb-4">The host has declined your request to join this meeting.</p>
          <button className="btn btn-outline-secondary px-4" onClick={() => navigate('/')}>← Back to Home</button>
        </div>
      </Card>
    );
  }

  // ── LOCKED ──────────────────────────────────────────────────────────────────
  if (step === 'locked') {
    return (
      <Card>
        <div className="text-center">
          <div style={{ fontSize: '3.5rem' }}>🔒</div>
          <h3 className="fw-bold text-warning mt-3">Meeting is Locked</h3>
          <p className="text-secondary mb-3">
            Hi <strong>{nameInput}</strong>, the host has locked this meeting.<br />
            New participants cannot join at this time.
          </p>
          <div className="alert alert-warning border-0 rounded-3 text-start small mb-4">
            <div className="d-flex gap-2 align-items-center">
              <span>⏳</span>
              <span>Please try again later when the host unlocks the meeting.</span>
            </div>
          </div>
          <div className="d-flex gap-2 justify-content-center">
            <button
              className="btn btn-outline-primary px-4"
              onClick={() => setStep('name')}
            >
              ↩ Try Again
            </button>
            <button
              className="btn btn-outline-secondary px-4"
              onClick={() => navigate('/')}
            >
              ← Back to Home
            </button>
          </div>
        </div>
      </Card>
    );
  }

  // ── WAITING ─────────────────────────────────────────────────────────────────
  if (step === 'waiting') {
    return (
      <Card>
        <div className="text-center">
          <div className="spinner-border text-primary mb-3" style={{ width: '3rem', height: '3rem' }} role="status" />
          <h3 className="fw-bold text-dark mt-2">Waiting for host approval</h3>
          <p className="text-secondary mb-3">
            Hi <strong>{nameInput}</strong>, your request has been sent to the host.<br />
            Please wait while they review it.
          </p>
          <div className="alert alert-light border rounded-3 text-start small">
            <div className="d-flex gap-2 align-items-center mb-1">
              <span>✅</span>
              <span>Identity verified</span>
            </div>
            <div className="d-flex gap-2 align-items-center">
              <span className="spinner-border spinner-border-sm text-warning" role="status" />
              <span>Waiting for host to admit you…</span>
            </div>
          </div>
          <button className="btn btn-link btn-sm text-secondary text-decoration-none mt-2" onClick={() => navigate('/')}>
            Cancel
          </button>
        </div>
      </Card>
    );
  }

  // ── STEP 2: Name confirmation ────────────────────────────────────────────────
  if (step === 'name') {
    const requireApproval = config?.requireApproval ?? true;
    return (
      <Card>
        {/* Header */}
        <div className="text-center mb-4">
          <div className="rounded-circle d-inline-flex align-items-center justify-content-center mb-3"
            style={{ width:'4rem', height:'4rem', background:'linear-gradient(135deg,#2563eb,#0891b2)' }}>
            <span style={{ fontSize:'1.75rem' }}>✅</span>
          </div>
          <h2 className="fw-bold text-dark mb-1">Identity Verified!</h2>
          <p className="text-secondary small">Confirm your display name to continue</p>
        </div>

        {/* Verified badge */}
        <div className="alert alert-success border-0 rounded-3 d-flex align-items-center gap-3 mb-4 py-2">
         
          <div>
            <div className="fw-semibold small">
              {verifiedMember.isHost ? `${verifiedMember.role === 'host' ? 'Host' : 'Sub-Host'}` : ' Student'}
              &nbsp;— {verifiedMember.email}
            </div>
            {verifiedMember.studentId && (
              <div className="text-muted" style={{ fontSize:'0.78rem' }}>ID: {verifiedMember.studentId}</div>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmitName}>
          <div className="mb-4">
            <label className="form-label fw-semibold text-dark">Your Display Name</label>
            <input
              type="text"
              value={nameInput}
              onChange={(e) => { setNameInput(e.target.value); if (nameError) setNameError(''); }}
              className={`form-control form-control-lg ${nameError ? 'is-invalid' : ''}`}
            />
            {nameError && <div className="invalid-feedback">{nameError}</div>}
            <div className="form-text">This name will be shown to other participants</div>
          </div>

          <button type="submit"
            className="btn btn-lg w-100 fw-semibold text-white d-flex align-items-center justify-content-center gap-2"
            style={{ background:'linear-gradient(135deg,#2563eb,#0891b2)', border:'none' }}>
            {requireApproval && !verifiedMember?.isHost
              ? <><span></span> Request to Join</>
              : <><span></span> Join Meeting</>
            }
          </button>

          {requireApproval && !verifiedMember?.isHost && (
            <p className="text-center text-secondary mt-2 small">
              The host will be notified and must approve your request.
            </p>
          )}
        </form>

        <div className="text-center mt-3">
          <button className="btn btn-link btn-sm text-secondary text-decoration-none" onClick={() => navigate('/')}>
            ← Back to Home
          </button>
        </div>
      </Card>
    );
  }

  // ── STEP 1: Email / Student ID entry ────────────────────────────────────────
  return (
    <Card>
      {/* Header */}
      <div className="text-center mb-4">
        <div className="rounded-circle d-inline-flex align-items-center justify-content-center mb-3"
          style={{ width:'4rem', height:'4rem', background:'linear-gradient(135deg,#2563eb,#0891b2)' }}>
          <span style={{ fontSize:'1.75rem' }}>🔐</span>
        </div>
        <h2 className="fw-bold text-dark mb-1">Verify Your Identity</h2>
        <p className="text-secondary small">Only invited members can join this meeting</p>
      </div>

      {/* Info badge */}
      <div className="alert alert-light border d-flex align-items-center gap-3 mb-4 rounded-3">
        <span style={{ fontSize:'1.25rem' }}>🛡️</span>
        <div>
          <div className="fw-semibold text-dark small">Invite-Only Meeting</div>
          <div className="text-secondary" style={{ fontSize:'0.78rem' }}>
            Enter the email or student ID you were invited with
          </div>
        </div>
      </div>

      <form onSubmit={handleVerify}>
        <div className="mb-4">
          <label className="form-label fw-semibold text-dark">Email or Student ID</label>
          <input
            type="text"
            value={idInput}
            onChange={(e) => { setIdInput(e.target.value); if (idError) setIdError(''); }}
            placeholder="e.g. alice@student.edu or STU001"
            className={`form-control form-control-lg ${idError ? 'is-invalid' : ''}`}
            autoFocus
            disabled={verifying}
          />
          {idError && <div className="invalid-feedback">{idError}</div>}
        </div>

        <button type="submit" disabled={verifying}
          className="btn btn-lg w-100 fw-semibold text-white d-flex align-items-center justify-content-center gap-2"
          style={{ background:'linear-gradient(135deg,#2563eb,#0891b2)', border:'none' }}>
          {verifying
            ? <><span className="spinner-border spinner-border-sm" role="status" /> Verifying…</>
            : <><span>🔍</span> Verify &amp; Continue</>
          }
        </button>
      </form>

      <div className="text-center mt-4 pt-3 border-top">
        <small className="text-secondary">✓ Encrypted room · ✓ Invite-only · ✓ Host-approved</small>
      </div>

      <div className="text-center mt-2">
        <button className="btn btn-link btn-sm text-secondary text-decoration-none" onClick={() => navigate('/')}>
          ← Back to Home
        </button>
      </div>
    </Card>
  );
}
