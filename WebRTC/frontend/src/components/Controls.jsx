import React from 'react'
import './Controls.css'

const ControlBtn = ({ onClick, active, danger, label, children, badge }) => (
  <button
    className={`ctrl-btn ${active ? 'active' : ''} ${danger ? 'danger' : ''}`}
    onClick={onClick}
    title={label}
  >
    <span className="ctrl-icon">{children}</span>
    {badge > 0 && <span className="ctrl-badge">{badge}</span>}
    <span className="ctrl-label">{label}</span>
  </button>
)

const Controls = ({
  audioEnabled, videoEnabled, isScreenSharing, handRaised,
  showChat, showParticipants, unreadMessages, participantCount,
  onToggleAudio, onToggleVideo, onToggleScreenShare, onToggleRaiseHand,
  onToggleChat, onToggleParticipants, onLeave,
}) => {
  return (
    <div className="controls-bar">
      <div className="controls-left">
        <ControlBtn onClick={onToggleAudio} active={!audioEnabled} label={audioEnabled ? 'Mute' : 'Unmute'}>
          {audioEnabled ? '🎙️' : '🔇'}
        </ControlBtn>
        <ControlBtn onClick={onToggleVideo} active={!videoEnabled} label={videoEnabled ? 'Stop Video' : 'Start Video'}>
          {videoEnabled ? '📹' : '📷'}
        </ControlBtn>
      </div>

      <div className="controls-center">
        <ControlBtn onClick={onToggleScreenShare} active={isScreenSharing} label={isScreenSharing ? 'Stop Share' : 'Share Screen'}>
          🖥️
        </ControlBtn>
        <ControlBtn onClick={onToggleRaiseHand} active={handRaised} label={handRaised ? 'Lower Hand' : 'Raise Hand'}>
          ✋
        </ControlBtn>
        <ControlBtn onClick={onToggleChat} active={showChat} label="Chat" badge={!showChat ? unreadMessages : 0}>
          💬
        </ControlBtn>
        <ControlBtn onClick={onToggleParticipants} active={showParticipants} label={`People (${participantCount})`}>
          👥
        </ControlBtn>
      </div>

      <div className="controls-right">
        <button className="ctrl-btn leave" onClick={onLeave} title="Leave meeting">
          <span className="ctrl-icon">📞</span>
          <span className="ctrl-label">Leave</span>
        </button>
      </div>
    </div>
  )
}

export default Controls
