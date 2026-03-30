import { useEffect, useRef, useState, useCallback } from 'react'
import { getSocket, disconnectSocket } from '../services/socket.js'

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
}

const useWebRTC = (roomId, userName) => {
  const [localStream, setLocalStream] = useState(null)
  const [remoteStreams, setRemoteStreams] = useState({})
  const [participants, setParticipants] = useState([])
  const [messages, setMessages] = useState([])
  const [audioEnabled, setAudioEnabled] = useState(true)
  const [videoEnabled, setVideoEnabled] = useState(true)
  const [isScreenSharing, setIsScreenSharing] = useState(false)
  const [handRaised, setHandRaised] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [connectionStatus, setConnectionStatus] = useState('connecting')

  const localStreamRef = useRef(null)
  const screenStreamRef = useRef(null)
  const cameraTrackRef = useRef(null)  // Keep reference to original camera track
  const peerConnectionsRef = useRef({})
  const socketRef = useRef(null)
  const notifIdRef = useRef(0)

  const addNotification = useCallback((message, type = 'info') => {
    const id = ++notifIdRef.current
    setNotifications(prev => [...prev, { id, message, type }])
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id))
    }, 4000)
  }, [])

  const createPeerConnection = useCallback((peerId) => {
    const pc = new RTCPeerConnection(ICE_SERVERS)

    // Add local tracks
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => {
        pc.addTrack(track, localStreamRef.current)
      })
    }

    // Handle remote stream - fires for new tracks AND replaced tracks
    pc.ontrack = (event) => {
      const [remoteStream] = event.streams

      // Always update with the latest stream to capture track replacements
      setRemoteStreams(prev => {
        // If we already have a stream for this peer, update it in place
        // by creating a new MediaStream with the updated tracks
        if (prev[peerId]) {
          const existingStream = prev[peerId]
          // Remove old tracks of same kind and add new one
          event.streams[0].getTracks().forEach(track => {
            const oldTrack = existingStream.getTracks().find(t => t.kind === track.kind)
            if (oldTrack && oldTrack.id !== track.id) {
              existingStream.removeTrack(oldTrack)
              existingStream.addTrack(track)
            } else if (!oldTrack) {
              existingStream.addTrack(track)
            }
          })
          // Return new reference to trigger re-render
          return { ...prev, [peerId]: new MediaStream(existingStream.getTracks()) }
        }
        return { ...prev, [peerId]: remoteStream }
      })
    }

    // Handle ICE candidates
    pc.onicecandidate = (event) => {
      if (event.candidate && socketRef.current) {
        socketRef.current.emit('ice-candidate', {
          targetId: peerId,
          candidate: event.candidate,
        })
      }
    }

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
        setRemoteStreams(prev => {
          const updated = { ...prev }
          delete updated[peerId]
          return updated
        })
      }
    }

    peerConnectionsRef.current[peerId] = pc
    return pc
  }, [])

  const closePeerConnection = useCallback((peerId) => {
    if (peerConnectionsRef.current[peerId]) {
      peerConnectionsRef.current[peerId].close()
      delete peerConnectionsRef.current[peerId]
    }
    setRemoteStreams(prev => {
      const updated = { ...prev }
      delete updated[peerId]
      return updated
    })
  }, [])

  // Initialize media and socket
  useEffect(() => {
    if (!roomId || !userName) return

    let mounted = true

    const init = async () => {
      try {
        // Get user media
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: { echoCancellation: true, noiseSuppression: true },
        })

        if (!mounted) {
          stream.getTracks().forEach(t => t.stop())
          return
        }

        localStreamRef.current = stream
        // Store camera track reference for screen share restore
        cameraTrackRef.current = stream.getVideoTracks()[0] || null
        setLocalStream(stream)
        setConnectionStatus('connected')

        // Connect socket
        const socket = getSocket()
        socketRef.current = socket

        socket.on('connect', () => {
          socket.emit('join-room', { roomId, userName })
        })

        if (socket.connected) {
          socket.emit('join-room', { roomId, userName })
        }

        // Room joined - existing participants
        socket.on('room-joined', async ({ participants: existingParticipants, chatHistory }) => {
          if (!mounted) return
          setParticipants(existingParticipants)
          setMessages(chatHistory || [])

          // Create offers for all existing participants
          for (const participant of existingParticipants) {
            const pc = createPeerConnection(participant.id)
            try {
              const offer = await pc.createOffer()
              await pc.setLocalDescription(offer)
              socket.emit('offer', { targetId: participant.id, offer })
            } catch (err) {
              console.error('Error creating offer:', err)
            }
          }
        })

        // New user joined
        socket.on('user-joined', ({ userId, userName: newUserName }) => {
          if (!mounted) return
          setParticipants(prev => [...prev, { id: userId, name: newUserName }])
          addNotification(`${newUserName} joined the meeting`, 'success')
        })

        // User left
        socket.on('user-left', ({ userId, userName: leftUserName }) => {
          if (!mounted) return
          closePeerConnection(userId)
          setParticipants(prev => prev.filter(p => p.id !== userId))
          addNotification(`${leftUserName} left the meeting`, 'info')
        })

        // Receive offer
        socket.on('offer', async ({ fromId, offer }) => {
          if (!mounted) return
          const pc = createPeerConnection(fromId)
          try {
            await pc.setRemoteDescription(new RTCSessionDescription(offer))
            const answer = await pc.createAnswer()
            await pc.setLocalDescription(answer)
            socket.emit('answer', { targetId: fromId, answer })
          } catch (err) {
            console.error('Error handling offer:', err)
          }
        })

        // Receive answer
        socket.on('answer', async ({ fromId, answer }) => {
          if (!mounted) return
          const pc = peerConnectionsRef.current[fromId]
          if (pc) {
            try {
              await pc.setRemoteDescription(new RTCSessionDescription(answer))
            } catch (err) {
              console.error('Error handling answer:', err)
            }
          }
        })

        // Receive ICE candidate
        socket.on('ice-candidate', async ({ fromId, candidate }) => {
          if (!mounted) return
          const pc = peerConnectionsRef.current[fromId]
          if (pc) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(candidate))
            } catch (err) {
              console.error('Error adding ICE candidate:', err)
            }
          }
        })

        // Chat message
        socket.on('chat-message', (msg) => {
          if (!mounted) return
          setMessages(prev => [...prev, msg])
        })

        // Media state change
        socket.on('user-media-state-change', ({ userId, audioEnabled: audio, videoEnabled: video }) => {
          if (!mounted) return
          setParticipants(prev =>
            prev.map(p => p.id === userId ? { ...p, audioEnabled: audio, videoEnabled: video } : p)
          )
        })

        // Screen share state
        socket.on('user-screen-share-state', ({ userId, isSharing }) => {
          if (!mounted) return
          setParticipants(prev =>
            prev.map(p => p.id === userId ? { ...p, isScreenSharing: isSharing } : p)
          )
        })

        // Raise hand
        socket.on('user-raise-hand', ({ userId, raised }) => {
          if (!mounted) return
          setParticipants(prev =>
            prev.map(p => p.id === userId ? { ...p, handRaised: raised } : p)
          )
          if (raised) {
            const participant = participants.find(p => p.id === userId)
            if (participant) addNotification(`${participant.name} raised their hand ✋`, 'info')
          }
        })

      } catch (err) {
        console.error('Media error:', err)
        setConnectionStatus('error')
        addNotification('Could not access camera/microphone', 'error')
      }
    }

    init()

    return () => {
      mounted = false
      // Cleanup peer connections
      Object.values(peerConnectionsRef.current).forEach(pc => pc.close())
      peerConnectionsRef.current = {}
      // Stop local stream
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach(t => t.stop())
      }
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach(t => t.stop())
      }
      disconnectSocket()
    }
  }, [roomId, userName])

  // Toggle audio
  const toggleAudio = useCallback(() => {
    if (!localStreamRef.current) return
    const audioTrack = localStreamRef.current.getAudioTracks()[0]
    if (audioTrack) {
      audioTrack.enabled = !audioTrack.enabled
      setAudioEnabled(audioTrack.enabled)
      socketRef.current?.emit('media-state-change', {
        roomId,
        audioEnabled: audioTrack.enabled,
        videoEnabled,
      })
    }
  }, [roomId, videoEnabled])

  // Toggle video - properly stops/starts camera hardware (turns off camera light)
  const toggleVideo = useCallback(async () => {
    if (!localStreamRef.current) return
    const videoTrack = localStreamRef.current.getVideoTracks()[0]

    if (videoEnabled) {
      // TURN OFF: Stop the track completely to turn off camera hardware light
      if (videoTrack) {
        videoTrack.stop() // This turns off the camera light
        localStreamRef.current.removeTrack(videoTrack)
      }

      // Send a null/black track to peers so connection stays alive
      Object.values(peerConnectionsRef.current).forEach(pc => {
        const sender = pc.getSenders().find(s => s.track?.kind === 'video')
        if (sender) {
          // Replace with a silent black track to keep the connection
          sender.replaceTrack(null).catch(() => {})
        }
      })

      setVideoEnabled(false)
      setLocalStream(new MediaStream(localStreamRef.current.getTracks()))
      socketRef.current?.emit('media-state-change', { roomId, audioEnabled, videoEnabled: false })
    } else {
      // TURN ON: Request camera access again
      try {
        const newStream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        })
        const newVideoTrack = newStream.getVideoTracks()[0]

        // Add new track to local stream
        localStreamRef.current.addTrack(newVideoTrack)
        // Update camera track reference
        cameraTrackRef.current = newVideoTrack

        // Replace null/old sender with new track in all peer connections
        const replacePromises = Object.values(peerConnectionsRef.current).map(pc => {
          const sender = pc.getSenders().find(s => s.track?.kind === 'video' || s.track === null)
          if (sender) {
            return sender.replaceTrack(newVideoTrack)
          } else {
            pc.addTrack(newVideoTrack, localStreamRef.current)
            return Promise.resolve()
          }
        })
        await Promise.all(replacePromises)

        setVideoEnabled(true)
        setLocalStream(new MediaStream(localStreamRef.current.getTracks()))
        socketRef.current?.emit('media-state-change', { roomId, audioEnabled, videoEnabled: true })
      } catch (err) {
        console.error('Error enabling video:', err)
      }
    }
  }, [roomId, audioEnabled, videoEnabled])

  // Helper to restore camera after screen share ends
  const restoreCameraAfterScreenShare = useCallback(async () => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach(t => t.stop())
      screenStreamRef.current = null
    }

    // Use stored camera track ref, or get current video track from localStream
    const cameraTrack = cameraTrackRef.current && cameraTrackRef.current.readyState !== 'ended'
      ? cameraTrackRef.current
      : localStreamRef.current?.getVideoTracks()[0]

    if (cameraTrack) {
      // Make sure it's in the local stream
      if (!localStreamRef.current.getTracks().includes(cameraTrack)) {
        localStreamRef.current.addTrack(cameraTrack)
      }
      // Restore in all peer connections
      const restorePromises = Object.values(peerConnectionsRef.current).map(pc => {
        const sender = pc.getSenders().find(s => s.track?.kind === 'video' || s.track === null)
        if (sender) return sender.replaceTrack(cameraTrack)
        return Promise.resolve()
      })
      await Promise.all(restorePromises)
    }

    setLocalStream(new MediaStream(localStreamRef.current.getTracks()))
    setIsScreenSharing(false)
    socketRef.current?.emit('screen-share-state', { roomId, isSharing: false })
    addNotification('Screen sharing stopped', 'info')
  }, [roomId, addNotification])

  // Toggle screen share
  const toggleScreenShare = useCallback(async () => {
    if (isScreenSharing) {
      await restoreCameraAfterScreenShare()
    } else {
      try {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({
          video: { cursor: 'always', width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        })
        screenStreamRef.current = screenStream
        const screenTrack = screenStream.getVideoTracks()[0]

        // Replace video track in ALL existing peer connections
        const replacePromises = Object.values(peerConnectionsRef.current).map(pc => {
          const sender = pc.getSenders().find(s => s.track?.kind === 'video' || s.track === null)
          if (sender) {
            return sender.replaceTrack(screenTrack)
          } else {
            // No video sender yet - add the track
            pc.addTrack(screenTrack, localStreamRef.current)
            return Promise.resolve()
          }
        })
        await Promise.all(replacePromises)

        // Update local stream display to show screen share preview
        const displayStream = new MediaStream([
          ...localStreamRef.current.getAudioTracks(),
          screenTrack,
        ])
        setLocalStream(displayStream)
        setIsScreenSharing(true)
        socketRef.current?.emit('screen-share-state', { roomId, isSharing: true })
        addNotification('Screen sharing started', 'success')

        // Handle user stopping screen share via browser's built-in "Stop sharing" button
        screenTrack.onended = () => {
          restoreCameraAfterScreenShare()
        }
      } catch (err) {
        if (err.name !== 'NotAllowedError') {
          console.error('Screen share error:', err)
          addNotification('Could not start screen sharing', 'error')
        }
      }
    }
  }, [isScreenSharing, roomId, addNotification, restoreCameraAfterScreenShare])

  // Toggle raise hand
  const toggleRaiseHand = useCallback(() => {
    const newState = !handRaised
    setHandRaised(newState)
    socketRef.current?.emit('raise-hand', { roomId, raised: newState })
    if (newState) addNotification('You raised your hand ✋', 'info')
  }, [handRaised, roomId, addNotification])

  // Send chat message
  const sendMessage = useCallback((message) => {
    if (!socketRef.current || !message.trim()) return
    socketRef.current.emit('chat-message', { roomId, message })
  }, [roomId])

  // Leave room
  const leaveRoom = useCallback(() => {
    Object.values(peerConnectionsRef.current).forEach(pc => pc.close())
    peerConnectionsRef.current = {}
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(t => t.stop())
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach(t => t.stop())
    }
    disconnectSocket()
  }, [])

  return {
    localStream,
    remoteStreams,
    participants,
    messages,
    audioEnabled,
    videoEnabled,
    isScreenSharing,
    handRaised,
    notifications,
    connectionStatus,
    toggleAudio,
    toggleVideo,
    toggleScreenShare,
    toggleRaiseHand,
    sendMessage,
    leaveRoom,
  }
}

export default useWebRTC
