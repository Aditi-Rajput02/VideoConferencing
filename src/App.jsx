import React, { useState, useRef, useEffect } from 'react';
import { Routes, Route, useNavigate } from 'react-router-dom';
import HomePage from './HomePage.jsx';
import JoinVerifyPage from './JoinVerifyPage.jsx';
import { getRequests, updateRequestStatus, clearRequests } from './meetingStore.js';

// ── Helpers ───────────────────────────────────────────────────────────────────
function encodeRoom(roomName) {
  return btoa(roomName).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// ── Navbar ────────────────────────────────────────────────────────────────────
function Navbar({ showExit, onExit, isHost, pendingCount }) {
  return (
    <nav className="navbar navbar-light bg-white border-bottom shadow-sm">
      <div className="container-xl">
        <div className="d-flex align-items-center gap-3">
          <div className="rounded-3 d-flex align-items-center justify-content-center text-white fw-bold"
            style={{ width:'2.5rem', height:'2.5rem', fontSize:'1.1rem', background:'linear-gradient(135deg,#2563eb,#0891b2)' }}>
            VC
          </div>
          <span className="navbar-brand mb-0 fw-bold fs-5 text-dark">Conference Hub</span>
        </div>
        <div className="d-flex align-items-center gap-2">
          {isHost && pendingCount > 0 && (
            <span className="badge bg-warning text-dark fw-semibold">
              {pendingCount} pending {pendingCount === 1 ? 'request' : 'requests'}
            </span>
          )}
          {showExit && (
            <button onClick={onExit} className="btn btn-outline-danger btn-sm fw-semibold">
              Exit Meeting
            </button>
          )}
        </div>
      </div>
    </nav>
  );
}

// ── Host Approval Panel ───────────────────────────────────────────────────────
function ApprovalPanel({ requests, onApprove, onDeny }) {
  const pending = requests.filter(r => r.status === 'pending');
  if (pending.length === 0) return null;

  return (
    <div className="position-fixed bottom-0 end-0 p-3" style={{ zIndex: 2000, maxWidth: '380px', width: '100%' }}>
      {pending.map(req => (
        <div key={req.id} className="card border-0 shadow-lg rounded-4 mb-2 overflow-hidden">
          <div style={{ height: '3px', background: 'linear-gradient(90deg,#f59e0b,#ef4444)' }} />
          <div className="card-body p-3">
            <div className="d-flex align-items-start gap-3">
              <div className="rounded-circle bg-warning bg-opacity-10 d-flex align-items-center justify-content-center flex-shrink-0"
                style={{ width:'2.5rem', height:'2.5rem', fontSize:'1.2rem' }}>
                👤
              </div>
              <div className="flex-grow-1 min-w-0">
                <div className="fw-semibold text-dark">{req.memberName}</div>
                <div className="text-secondary small text-truncate">{req.email}</div>
                {req.studentId && (
                  <span className="badge bg-light text-secondary border mt-1" style={{ fontSize:'0.7rem' }}>
                    ID: {req.studentId}
                  </span>
                )}
              </div>
            </div>
            <p className="text-secondary small mt-2 mb-3">
              Wants to join <strong>••••••••</strong> (encrypted room)
            </p>
            <div className="d-flex gap-2">
              <button onClick={() => onApprove(req.id)}
                className="btn btn-success btn-sm flex-fill fw-semibold">
                ✓ Admit
              </button>
              <button onClick={() => onDeny(req.id)}
                className="btn btn-outline-danger btn-sm flex-fill fw-semibold">
                ✕ Deny
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Share Link Panel ──────────────────────────────────────────────────────────
function ShareLinkPanel({ roomName, openUpward = false }) {
  const [copied, setCopied] = useState(false);
  const [showPanel, setShowPanel] = useState(false);
  const encoded = encodeRoom(roomName);
  const inviteLink = `${window.location.origin}/join/${encoded}`;

  const copyLink = () => {
    navigator.clipboard.writeText(inviteLink).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  const panelStyle = openUpward
    ? { bottom: '3rem', left: '50%', transform: 'translateX(-50%)', top: 'auto' }
    : { top: '2.75rem' };

  return (
    <div className="position-relative">
      <button onClick={() => setShowPanel(p => !p)}
        className="btn btn-primary fw-semibold d-flex align-items-center gap-2"
        style={{ borderRadius: '2rem', padding: '0.5rem 1.25rem', fontSize: '0.9rem' }}>
        <span>🔗</span> Invite
      </button>
      {showPanel && (
        <div className="position-absolute bg-white border rounded-3 shadow-lg p-4"
          style={{ ...panelStyle, width:'22rem', zIndex:2000 }}>
          <div className="d-flex align-items-center justify-content-between mb-2">
            <h6 className="fw-semibold text-dark mb-0">Invite to meeting</h6>
            <button onClick={() => setShowPanel(false)} className="btn-close" aria-label="Close" />
          </div>
          <p className="text-secondary small mb-3">
            Room name is encrypted in the link — guests cannot see it.
          </p>
          <div className="bg-light border rounded-3 p-2 mb-3">
            <code className="text-primary small" style={{ wordBreak:'break-all' }}>{inviteLink}</code>
          </div>
          <div className="d-flex gap-2">
            <button onClick={copyLink}
              className={`btn flex-fill btn-sm fw-semibold ${copied ? 'btn-success' : 'btn-outline-primary'}`}>
              {copied ? '✓ Copied' : 'Copy Link'}
            </button>
            <a href={`mailto:?subject=Join my meeting&body=Click to join: ${inviteLink}`}
              className="btn btn-outline-secondary btn-sm flex-fill fw-semibold">
              📧 Email
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Meeting Page ──────────────────────────────────────────────────────────────
function MeetingPage({ roomName, userName, isHost, pendingRequests, onApprove, onDeny, onExit }) {
  const containerRef = useRef(null);
  const apiRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const options = {
      roomName,
      width: '100%',
      height: '100%',
      parentNode: containerRef.current,
      configOverwrite: {
        startAudioMuted: false,
        startVideoMuted: false,
        enableWelcomePage: false,
        enableNoiseSuppression: true,
        defaultLanguage: 'en',
        disableDeepLinking: true,
      },
      interfaceConfigOverwrite: {
        SHOW_JITSI_WATERMARK: false,
        SHOW_WATERMARK_FOR_GUESTS: false,
        MOBILE_APP_PROMO: false,
        TOOLBAR_BUTTONS: [
          'microphone','camera','closedcaptions','desktop','fullscreen',
          'fodeviceselection','hangup','profile','chat','recording',
          'etherpad','sharedvideo','settings','raisehand','videoquality',
          'filmstrip','feedback','stats','shortcuts','tileview',
          'download','help','mute-everyone','e2ee',
        ],
      },
      userInfo: { displayName: userName },
    };
    if (window.JitsiMeetExternalAPI) {
      const api = new window.JitsiMeetExternalAPI('meet.jit.si', options);
      apiRef.current = api;
      api.addEventListener('videoConferenceJoined', () => api.executeCommand('displayName', userName));
    }
    return () => { if (apiRef.current) { apiRef.current.dispose(); apiRef.current = null; } };
  }, [roomName, userName]);

  const pendingCount = pendingRequests.filter(r => r.status === 'pending').length;

  return (
    /* Full-screen: covers entire viewport, split into video + bottom bar */
    <div style={{ position:'fixed', inset:0, background:'#020617', zIndex:50, display:'flex', flexDirection:'column' }}>

      {/* Jitsi fills all space above the bottom bar */}
      <div ref={containerRef} style={{ flex:1, minHeight:0 }} />

      {/* ── Always-visible bottom bar ── */}
      <div style={{
        flexShrink:0, height:'3.5rem',
        background:'rgba(2,6,23,0.95)',
        borderTop:'1px solid rgba(255,255,255,0.08)',
        display:'flex', alignItems:'center',
        padding:'0 1.25rem',
        gap:'0.75rem',
      }}>
        {/* Left side: Invite + pending badge (host only) */}
        <div style={{ display:'flex', alignItems:'center', gap:'0.75rem', flex:1 }}>
          {isHost && (
            <>
              <ShareLinkPanel roomName={roomName} openUpward />
              {pendingCount > 0 && (
                <span style={{
                  background:'#f59e0b', color:'#1c1917', fontWeight:600,
                  padding:'0.25rem 0.85rem', borderRadius:'2rem', fontSize:'0.78rem',
                }}>
                  ⏳ {pendingCount} waiting
                </span>
              )}
            </>
          )}
        </div>

        {/* Right side: Exit button */}
        <button onClick={onExit} style={{
          background:'#ef4444', color:'#fff', border:'none', fontWeight:600,
          padding:'0.4rem 1.1rem', borderRadius:'2rem', fontSize:'0.88rem',
          cursor:'pointer', display:'flex', alignItems:'center', gap:'0.4rem',
          flexShrink:0,
        }}>
          🚪 Exit
        </button>
      </div>

      {/* Approval toasts (host only) — bottom-right, above the bar */}
      {isHost && (
        <div style={{ position:'absolute', bottom:'4rem', right:0 }}>
          <ApprovalPanel requests={pendingRequests} onApprove={onApprove} onDeny={onDeny} />
        </div>
      )}
    </div>
  );
}

// ── Root App ──────────────────────────────────────────────────────────────────
export default function VideoConferencingApp() {
  const [meeting, setMeeting] = useState(null);   // { roomName, userName, isHost }
  const [pendingRequests, setPendingRequests] = useState([]);
  const navigate = useNavigate();

  // ── Poll backend every 2 seconds ONLY while in a meeting ──
  useEffect(() => {
    if (!meeting) return;
    const sync = async () => {
      const reqs = await getRequests();
      setPendingRequests(reqs);
    };
    sync();
    const interval = setInterval(sync, 2000);
    return () => clearInterval(interval);
  }, [meeting]);

  const handleJoin = (roomName, userName, isHost = false) => {
    setMeeting({ roomName, userName, isHost });
    navigate('/meeting');
  };

  // Host approves → update PHP backend
  const handleApprove = async (id) => {
    await updateRequestStatus(id, 'approved');
    const reqs = await getRequests();
    setPendingRequests(reqs);
  };

  // Host denies → update PHP backend
  const handleDeny = async (id) => {
    await updateRequestStatus(id, 'denied');
    const reqs = await getRequests();
    setPendingRequests(reqs);
  };

  const handleExit = async () => {
    await clearRequests();
    setMeeting(null);
    setPendingRequests([]);
    navigate('/');
  };

  const pendingCount = pendingRequests.filter(r => r.status === 'pending').length;

  const inMeeting = !!meeting;

  return (
    <div className="min-vh-100 bg-white">
      {/* Hide navbar completely during meeting */}
      {!inMeeting && (
        <Navbar
          showExit={false}
          onExit={handleExit}
          isHost={meeting?.isHost}
          pendingCount={pendingCount}
        />
      )}

      {/* No padding/container during meeting — MeetingPage is fixed-position */}
      <main className={inMeeting ? '' : 'container-xl px-4 py-4'}>
        <Routes>
          <Route path="/" element={<HomePage />} />

          <Route path="/join/:encodedRoom" element={
            <JoinVerifyPage
              onJoin={(roomName, userName, isHost) => handleJoin(roomName, userName, isHost)}
              pendingRequests={pendingRequests}
            />
          } />

          <Route path="/meeting" element={
            meeting
              ? <MeetingPage
                  roomName={meeting.roomName}
                  userName={meeting.userName}
                  isHost={meeting.isHost}
                  pendingRequests={pendingRequests}
                  onApprove={handleApprove}
                  onDeny={handleDeny}
                  onExit={handleExit}
                />
              : <RedirectHome />
          } />

          <Route path="*" element={<RedirectHome />} />
        </Routes>
      </main>
    </div>
  );
}

function RedirectHome() {
  const navigate = useNavigate();
  useEffect(() => { navigate('/'); }, []);
  return null;
}
