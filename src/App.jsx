import React, { useState, useRef, useEffect } from 'react';

// ============== UTILITY FUNCTIONS ==============
function generateRandomString(length) {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

function extractRoomName(input) {
  const trimmed = input.trim();
  try {
    const url = new URL(trimmed);
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  } catch (_) {}
  return trimmed;
}

// ============== HOME PAGE COMPONENT ==============
function HomePage({ onJoinRoom }) {
  const [nameInput, setNameInput] = useState('');
  const [tab, setTab] = useState('new');
  const [roomInput, setRoomInput] = useState('');
  const [joinInput, setJoinInput] = useState('');
  const [nameError, setNameError] = useState('');

  const validateAndJoin = (room, name) => {
    if (!name.trim()) {
      setNameError('Name is required to join');
      return false;
    }
    setNameError('');
    onJoinRoom(room, name.trim());
    return true;
  };

  const handleNewMeeting = (e) => {
    e.preventDefault();
    const room = roomInput.trim() ? roomInput.trim() : generateRandomString(12);
    validateAndJoin(room, nameInput);
  };

  const handleJoinMeeting = (e) => {
    e.preventDefault();
    if (!joinInput.trim()) {
      setNameError('Meeting link or room name is required');
      return;
    }
    const room = extractRoomName(joinInput);
    if (!room) {
      setNameError('Invalid meeting link or room name');
      return;
    }
    validateAndJoin(room, nameInput);
  };

  return (
    <div className="min-h-[85vh] flex items-center justify-center">
      <div className="w-full max-w-6xl grid lg:grid-cols-2 gap-12 items-center">
        {/* Left Section - Marketing */}
        <div className="space-y-8 px-4">
          <div className="space-y-4">
            <div className="inline-block">
              <span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-blue-100 text-blue-700 uppercase tracking-wide">
                Crystal Clear Video Meetings
              </span>
            </div>
            <h1 className="text-5xl lg:text-6xl font-bold leading-tight text-slate-900">
              Connect with clarity, collaborate with ease
            </h1>
            <p className="text-xl text-slate-600 leading-relaxed">
              Jitsi-powered video conferencing. No signup required, no downloads needed. Start your meeting in seconds.
            </p>
          </div>

          {/* Feature Grid */}
          <div className="grid grid-cols-2 gap-4 pt-4">
            {[
              { icon: '📹', title: 'HD Video', desc: 'Crystal-clear video' },
              { icon: '🔊', title: 'Clear Audio', desc: 'Noise cancellation' },
              { icon: '🛡️', title: 'Secure', desc: 'Encrypted calls' },
              { icon: '📱', title: 'Any Device', desc: 'Desktop & mobile' },
            ].map((feature, i) => (
              <div key={i} className="flex gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-2xl flex-shrink-0">{feature.icon}</span>
                <div>
                  <h4 className="font-semibold text-slate-900 text-sm">{feature.title}</h4>
                  <p className="text-xs text-slate-600">{feature.desc}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Social Proof */}
          <div className="flex items-center gap-6 pt-4 border-t border-slate-200">
            <div className="flex -space-x-2">
              {[1,2,3].map(i => (
                <div key={i} className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-400 to-cyan-500 border-2 border-white flex items-center justify-center text-white text-xs font-bold">
                  {i}
                </div>
              ))}
            </div>
            <div className="text-sm">
              <p className="font-semibold text-slate-900">Join thousands</p>
              <p className="text-slate-600">connecting daily</p>
            </div>
          </div>
        </div>

        {/* Right Section - Form */}
        <div className="px-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-lg p-8 space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">Start a meeting</h2>
              <p className="text-slate-600 text-sm mt-1">No account needed</p>
            </div>

            {/* Name Input */}
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-900">Your Name</label>
              <input
                type="text"
                value={nameInput}
                onChange={(e) => {
                  setNameInput(e.target.value);
                  if (nameError) setNameError('');
                }}
                placeholder="Enter your name"
                className={`w-full px-4 py-3 rounded-lg border-2 text-slate-900 placeholder-slate-400 transition focus:outline-none ${
                  nameError
                    ? 'border-red-300 bg-red-50 focus:border-red-500'
                    : 'border-slate-200 bg-slate-50 focus:border-blue-500 focus:bg-white'
                }`}
              />
              {nameError && <p className="text-xs text-red-600 font-medium">{nameError}</p>}
            </div>

            {/* Tabs */}
            <div className="flex rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setTab('new')}
                className={`flex-1 py-2 px-3 rounded font-semibold text-sm transition ${
                  tab === 'new'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Create Room
              </button>
              <button
                type="button"
                onClick={() => setTab('join')}
                className={`flex-1 py-2 px-3 rounded font-semibold text-sm transition ${
                  tab === 'join'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Join Room
              </button>
            </div>

            {/* Tab Content */}
            {tab === 'new' && (
              <form onSubmit={handleNewMeeting} className="space-y-4">
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-slate-900">
                    Room Name <span className="font-normal text-slate-500">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={roomInput}
                    onChange={(e) => setRoomInput(e.target.value)}
                    placeholder="e.g. team-standup"
                    className="w-full px-4 py-3 rounded-lg border-2 border-slate-200 bg-slate-50 text-slate-900 placeholder-slate-400 transition focus:outline-none focus:border-blue-500 focus:bg-white"
                  />
                  <p className="text-xs text-slate-500">Leave blank for a random room name</p>
                </div>
                <button
                  type="submit"
                  className="w-full py-3 px-4 bg-gradient-to-r from-blue-600 to-blue-700 text-white font-semibold rounded-lg hover:from-blue-700 hover:to-blue-800 transition transform hover:scale-105 active:scale-95 shadow-md hover:shadow-lg"
                >
                  Create & Join
                </button>
              </form>
            )}

            {tab === 'join' && (
              <form onSubmit={handleJoinMeeting} className="space-y-4">
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-slate-900">Meeting Link or Room</label>
                  <input
                    type="text"
                    value={joinInput}
                    onChange={(e) => setJoinInput(e.target.value)}
                    placeholder="Paste link or enter room name"
                    className="w-full px-4 py-3 rounded-lg border-2 border-slate-200 bg-slate-50 text-slate-900 placeholder-slate-400 transition focus:outline-none focus:border-blue-500 focus:bg-white"
                  />
                  <p className="text-xs text-slate-500">Example: https://meet.jit.si/myroom or myroom</p>
                </div>
                <button
                  type="submit"
                  className="w-full py-3 px-4 bg-gradient-to-r from-cyan-600 to-cyan-700 text-white font-semibold rounded-lg hover:from-cyan-700 hover:to-cyan-800 transition transform hover:scale-105 active:scale-95 shadow-md hover:shadow-lg"
                >
                  Join Now
                </button>
              </form>
            )}

            <div className="border-t border-slate-200 pt-4">
              <p className="text-xs text-slate-500 text-center">
                ✓ No signup required · ✓ Free to use · ✓ Share link with others
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============== SHARE LINK PANEL COMPONENT ==============
function ShareLinkPanel({ roomName }) {
  const [copied, setCopied] = useState(false);
  const [showPanel, setShowPanel] = useState(false);
  const meetingLink = `https://meet.jit.si/${roomName}`;

  const copyLink = () => {
    navigator.clipboard.writeText(meetingLink).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  return (
    <div className="relative">
      <button
        onClick={() => setShowPanel((prev) => !prev)}
        className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg transition flex items-center gap-2 text-sm shadow-md hover:shadow-lg"
      >
        <span>🔗</span> Invite
      </button>

      {showPanel && (
        <div className="absolute right-0 top-12 z-50 w-96 bg-white border border-slate-200 rounded-xl shadow-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-slate-900 font-semibold text-base">Invite to meeting</h3>
            <button
              onClick={() => setShowPanel(false)}
              className="text-slate-400 hover:text-slate-600 text-xl leading-none"
            >
              ×
            </button>
          </div>

          <p className="text-slate-600 text-sm">
            Share this link with anyone you want to invite. They can join instantly.
          </p>

          <div className="bg-slate-100 border border-slate-200 rounded-lg p-3 flex items-center gap-2">
            <span className="text-blue-600 text-xs font-mono flex-1 break-all">{meetingLink}</span>
          </div>

          <div className="flex gap-2">
            <button
              onClick={copyLink}
              className={`flex-1 py-2.5 rounded-lg font-semibold text-sm transition flex items-center justify-center gap-2 ${
                copied
                  ? 'bg-green-100 text-green-700 border border-green-300'
                  : 'bg-blue-100 text-blue-700 hover:bg-blue-200 border border-blue-300'
              }`}
            >
              {copied ? '✓ Copied' : 'Copy Link'}
            </button>
            <a
              href={`mailto:?body=Join my meeting: ${meetingLink}`}
              className="flex-1 py-2.5 rounded-lg font-semibold text-sm bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-300 transition flex items-center justify-center gap-2"
            >
              📧 Email
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

// ============== MEETING PAGE COMPONENT ==============
function MeetingPage({ roomName, userName }) {
  const containerRef = useRef(null);
  const [participants, setParticipants] = useState([]);
  const [isAudioMuted, setIsAudioMuted] = useState(false);
  const [isCameraMuted, setIsCameraMuted] = useState(false);
  const [isScreenShared, setIsScreenShared] = useState(false);
  const apiRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const domain = 'meet.jit.si';
    const options = {
      roomName: roomName,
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
          'microphone', 'camera', 'closedcaptions', 'desktop',
          'fullscreen', 'fodeviceselection', 'hangup', 'profile',
          'chat', 'recording', 'etherpad', 'sharedvideo', 'settings',
          'raisehand', 'videoquality', 'filmstrip', 'invite',
          'feedback', 'stats', 'shortcuts', 'tileview', 'download',
          'help', 'mute-everyone', 'e2ee',
        ],
      },
      userInfo: {
        displayName: userName,
      },
    };

    if (window.JitsiMeetExternalAPI) {
      const api = new window.JitsiMeetExternalAPI(domain, options);
      apiRef.current = api;

      api.addEventListener('videoConferenceJoined', () => {
        api.executeCommand('displayName', userName);
      });

      api.addEventListener('participantJoined', (participant) => {
        setParticipants((prev) => [...prev, participant.id]);
      });

      api.addEventListener('participantLeft', (participant) => {
        setParticipants((prev) => prev.filter((p) => p !== participant.id));
      });
    }

    return () => {
      if (apiRef.current) {
        apiRef.current.dispose();
        apiRef.current = null;
      }
    };
  }, [roomName, userName]);

  const toggleAudio = () => {
    if (apiRef.current) {
      apiRef.current.executeCommand('toggleAudio');
      setIsAudioMuted((prev) => !prev);
    }
  };

  const toggleVideo = () => {
    if (apiRef.current) {
      apiRef.current.executeCommand('toggleVideo');
      setIsCameraMuted((prev) => !prev);
    }
  };

  const toggleScreenShare = () => {
    if (apiRef.current) {
      apiRef.current.executeCommand('toggleShareScreen');
      setIsScreenShared((prev) => !prev);
    }
  };

  const hangUp = () => {
    if (apiRef.current) {
      apiRef.current.executeCommand('hangup');
    }
  };

  return (
    <div className="space-y-4">
      {/* Info Bar */}
      <div className="flex items-center justify-between bg-white border border-slate-200 rounded-lg px-6 py-4 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3">
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse inline-block"></span>
            <span className="text-slate-600 text-sm">
              Room: <span className="text-slate-900 font-semibold">{roomName}</span>
            </span>
          </div>
          <div className="w-px h-6 bg-slate-200"></div>
          <div className="flex items-center gap-2 text-slate-600 text-sm">
            <span>👤</span>
            <span className="font-semibold">
              {participants.length + 1} {participants.length === 0 ? 'participant' : 'participants'}
            </span>
          </div>
        </div>
        <ShareLinkPanel roomName={roomName} />
      </div>

      {/* Video Container */}
      <div
        ref={containerRef}
        className="w-full rounded-lg overflow-hidden bg-slate-950 border border-slate-300 shadow-lg"
        style={{ height: '70vh', minHeight: '480px' }}
      />
    </div>
  );
}

// ============== MAIN APP COMPONENT ==============
export default function VideoConferencingApp() {
  const [currentPage, setCurrentPage] = useState('home');
  const [roomName, setRoomName] = useState('');
  const [userName, setUserName] = useState('');
  const [meetingActive, setMeetingActive] = useState(false);

  return (
    <div className="min-h-screen bg-white">
      {/* Navigation */}
      <nav className="border-b border-slate-200 bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-cyan-600 rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-lg">VC</span>
              </div>
              <h1 className="text-xl font-bold text-slate-900">Conference Hub</h1>
            </div>
            {meetingActive && (
              <button
                onClick={() => {
                  setMeetingActive(false);
                  setCurrentPage('home');
                }}
                className="px-4 py-2 bg-red-100 text-red-700 font-semibold rounded-lg hover:bg-red-200 transition border border-red-300"
              >
                Exit Meeting
              </button>
            )}
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-12">
        {currentPage === 'home' ? (
          <HomePage
            onJoinRoom={(room, name) => {
              setRoomName(room);
              setUserName(name);
              setCurrentPage('meeting');
              setMeetingActive(true);
            }}
          />
        ) : (
          <MeetingPage roomName={roomName} userName={userName} />
        )}
      </main>
    </div>
  );
}