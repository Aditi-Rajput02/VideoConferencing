import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

function generateRandomString(length) {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

function encodeRoom(roomName) {
  return btoa(roomName).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeRoom(encoded) {
  try {
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
    return atob(base64);
  } catch (_) {
    return null;
  }
}

export default function HomePage() {
  const navigate = useNavigate();
  const [nameInput, setNameInput] = useState('');
  const [tab, setTab] = useState('new');
  const [roomInput, setRoomInput] = useState('');
  const [joinInput, setJoinInput] = useState('');
  const [nameError, setNameError] = useState('');

  const validateName = () => {
    if (!nameInput.trim()) {
      setNameError('Name is required to join');
      return false;
    }
    setNameError('');
    return true;
  };

  const handleNewMeeting = (e) => {
    e.preventDefault();
    if (!validateName()) return;
    const room = roomInput.trim() ? roomInput.trim() : generateRandomString(12);
    const encoded = encodeRoom(room);
    // Navigate to join page with name pre-filled and autoJoin flag
    navigate(`/join/${encoded}`, { state: { userName: nameInput.trim(), autoJoin: true } });
  };

  const handleJoinMeeting = (e) => {
    e.preventDefault();
    if (!joinInput.trim()) {
      setNameError('Meeting link or room name is required');
      return;
    }

    let room;
    try {
      const url = new URL(joinInput.trim());
      const parts = url.pathname.split('/').filter(Boolean);
      // Our own app link: /join/<encoded>
      if (parts[0] === 'join' && parts[1]) {
        const decoded = decodeRoom(parts[1]);
        room = decoded || parts[1];
      } else {
        // External jitsi link
        room = parts[parts.length - 1];
      }
    } catch (_) {
      // Plain room name — try decoding first, else use as-is
      const decoded = decodeRoom(joinInput.trim());
      room = decoded || joinInput.trim();
    }

    if (!room) {
      setNameError('Invalid meeting link or room name');
      return;
    }
    if (!validateName()) return;

    const encoded = encodeRoom(room);
    navigate(`/join/${encoded}`, { state: { userName: nameInput.trim(), autoJoin: true } });
  };

  return (
    <div className="d-flex align-items-center justify-content-center py-5">
      <div className="container">
        <div className="row align-items-center g-5">

          {/* ── Left: Marketing ── */}
          <div className="col-lg-6">
            <span
              className="badge fw-semibold px-3 py-2 mb-3 d-inline-block"
              style={{ fontSize: '0.75rem', letterSpacing: '0.05em', background: '#dbeafe', color: '#1d4ed8' }}
            >
              Crystal Clear Video Meetings
            </span>

            <h1 className="display-5 fw-bold text-dark mb-3 lh-sm">
              Connect with clarity,<br />collaborate with ease
            </h1>

            <p className="lead text-secondary mb-4">
              Jitsi-powered video conferencing. No signup required, no downloads needed.
              Start your meeting in seconds.
            </p>

            {/* Feature cards */}
            <div className="row g-3 mb-4">
              {[
                { icon: '📹', title: 'HD Video',    desc: 'Crystal-clear video' },
                { icon: '🔊', title: 'Clear Audio', desc: 'Noise cancellation'  },
                { icon: '🛡️', title: 'Secure',      desc: 'Encrypted calls'     },
                { icon: '📱', title: 'Any Device',  desc: 'Desktop & mobile'    },
              ].map((f, i) => (
                <div key={i} className="col-6">
                  <div className="d-flex align-items-start gap-3 p-3 rounded-3 bg-light border">
                    <span style={{ fontSize: '1.5rem' }}>{f.icon}</span>
                    <div>
                      <h6 className="fw-semibold text-dark mb-0">{f.title}</h6>
                      <small className="text-secondary">{f.desc}</small>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Social proof */}
            <div className="d-flex align-items-center gap-4 pt-3 border-top">
              <div className="d-flex">
                {[1, 2, 3].map(i => (
                  <div
                    key={i}
                    className="rounded-circle border border-2 border-white d-flex align-items-center justify-content-center text-white fw-bold"
                    style={{
                      width: '2rem', height: '2rem', fontSize: '0.75rem',
                      background: 'linear-gradient(135deg, #3b82f6, #06b6d4)',
                      marginLeft: i > 1 ? '-0.5rem' : '0',
                    }}
                  >
                    {i}
                  </div>
                ))}
              </div>
              <div>
                <p className="fw-semibold text-dark mb-0" style={{ fontSize: '0.875rem' }}>Join thousands</p>
                <p className="text-secondary mb-0"       style={{ fontSize: '0.875rem' }}>connecting daily</p>
              </div>
            </div>
          </div>

          {/* ── Right: Form ── */}
          <div className="col-lg-6">
            <div className="card shadow border-0 rounded-4 p-4">
              <div className="card-body">
                <h2 className="fw-bold text-dark mb-1">Start a meeting</h2>
                <p className="text-secondary small mb-4">No account needed</p>

                {/* Name input */}
                <div className="mb-3">
                  <label className="form-label fw-semibold text-dark">Your Name</label>
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => { setNameInput(e.target.value); if (nameError) setNameError(''); }}
                    placeholder="Enter your name"
                    className={`form-control form-control-lg ${nameError ? 'is-invalid' : ''}`}
                  />
                  {nameError && <div className="invalid-feedback">{nameError}</div>}
                </div>

                {/* Tabs */}
                <ul className="nav nav-pills nav-fill bg-light rounded-3 p-1 mb-4">
                  {[['new', 'Create Room'], ['join', 'Join Room']].map(([key, label]) => (
                    <li key={key} className="nav-item">
                      <button
                        type="button"
                        onClick={() => setTab(key)}
                        className={`nav-link fw-semibold ${tab === key ? 'active bg-white text-dark shadow-sm' : 'text-secondary'}`}
                      >
                        {label}
                      </button>
                    </li>
                  ))}
                </ul>

                {/* Create Room tab */}
                {tab === 'new' && (
                  <form onSubmit={handleNewMeeting}>
                    <div className="mb-3">
                      <label className="form-label fw-semibold text-dark">
                        Room Name <span className="fw-normal text-secondary">(optional)</span>
                      </label>
                      <input
                        type="text"
                        value={roomInput}
                        onChange={(e) => setRoomInput(e.target.value)}
                        placeholder="e.g. team-standup"
                        className="form-control form-control-lg"
                      />
                      <div className="form-text">Leave blank for a random room name</div>
                    </div>
                    <button type="submit" className="btn btn-primary btn-lg w-100 fw-semibold">
                      Create &amp; Join
                    </button>
                  </form>
                )}

                {/* Join Room tab */}
                {tab === 'join' && (
                  <form onSubmit={handleJoinMeeting}>
                    <div className="mb-3">
                      <label className="form-label fw-semibold text-dark">Meeting Link or Room</label>
                      <input
                        type="text"
                        value={joinInput}
                        onChange={(e) => setJoinInput(e.target.value)}
                        placeholder="Paste invite link or room name"
                        className="form-control form-control-lg"
                      />
                      <div className="form-text">Paste the invite link you received</div>
                    </div>
                    <button type="submit" className="btn btn-info btn-lg w-100 fw-semibold text-white">
                      Join Now
                    </button>
                  </form>
                )}

                <div className="border-top mt-4 pt-3 text-center">
                  <small className="text-secondary">
                    ✓ No signup required · ✓ Free to use · ✓ Share link with others
                  </small>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
