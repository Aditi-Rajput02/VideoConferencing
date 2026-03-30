require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 5000;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:3000';

// Configure CORS
app.use(cors({
  origin: CLIENT_URL,
  methods: ['GET', 'POST'],
  credentials: true
}));

app.use(express.json());

// Socket.io setup
const io = new Server(server, {
  cors: {
    origin: CLIENT_URL,
    methods: ['GET', 'POST'],
    credentials: true
  }
});

// In-memory store for rooms
const rooms = new Map();

// Helper: get or create room
function getOrCreateRoom(roomId) {
  if (!rooms.has(roomId)) {
    rooms.set(roomId, {
      id: roomId,
      participants: new Map(),
      messages: [],
      createdAt: new Date().toISOString()
    });
  }
  return rooms.get(roomId);
}

// REST API Routes
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/api/rooms', (req, res) => {
  const roomList = Array.from(rooms.values()).map(room => ({
    id: room.id,
    participantCount: room.participants.size,
    createdAt: room.createdAt
  }));
  res.json(roomList);
});

app.post('/api/rooms/create', (req, res) => {
  const roomId = uuidv4().substring(0, 8).toUpperCase();
  getOrCreateRoom(roomId);
  res.json({ roomId });
});

app.get('/api/rooms/:roomId', (req, res) => {
  const { roomId } = req.params;
  const room = rooms.get(roomId);
  if (!room) {
    return res.status(404).json({ error: 'Room not found' });
  }
  res.json({
    id: room.id,
    participantCount: room.participants.size,
    participants: Array.from(room.participants.values()).map(p => ({
      id: p.id,
      name: p.name,
      joinedAt: p.joinedAt
    })),
    createdAt: room.createdAt
  });
});

// Socket.io signaling
io.on('connection', (socket) => {
  console.log(`[Socket] Client connected: ${socket.id}`);

  // Join a room
  socket.on('join-room', ({ roomId, userName }) => {
    const room = getOrCreateRoom(roomId);

    const participant = {
      id: socket.id,
      name: userName || `User-${socket.id.substring(0, 4)}`,
      joinedAt: new Date().toISOString()
    };

    room.participants.set(socket.id, participant);
    socket.join(roomId);
    socket.roomId = roomId;
    socket.userName = participant.name;

    console.log(`[Room] ${participant.name} joined room ${roomId}`);

    // Send existing participants to the new user
    const existingParticipants = Array.from(room.participants.values())
      .filter(p => p.id !== socket.id);

    socket.emit('room-joined', {
      roomId,
      participants: existingParticipants,
      messages: room.messages.slice(-50) // last 50 messages
    });

    // Notify others in the room
    socket.to(roomId).emit('user-joined', {
      userId: socket.id,
      userName: participant.name
    });
  });

  // WebRTC Offer
  socket.on('offer', ({ targetId, offer }) => {
    console.log(`[WebRTC] Offer from ${socket.id} to ${targetId}`);
    io.to(targetId).emit('offer', {
      fromId: socket.id,
      fromName: socket.userName,
      offer
    });
  });

  // WebRTC Answer
  socket.on('answer', ({ targetId, answer }) => {
    console.log(`[WebRTC] Answer from ${socket.id} to ${targetId}`);
    io.to(targetId).emit('answer', {
      fromId: socket.id,
      answer
    });
  });

  // ICE Candidate
  socket.on('ice-candidate', ({ targetId, candidate }) => {
    io.to(targetId).emit('ice-candidate', {
      fromId: socket.id,
      candidate
    });
  });

  // Chat message
  socket.on('chat-message', ({ roomId, message }) => {
    const room = rooms.get(roomId);
    if (!room) return;

    const msgObj = {
      id: uuidv4(),
      userId: socket.id,
      userName: socket.userName,
      message,
      timestamp: new Date().toISOString()
    };

    room.messages.push(msgObj);
    // Keep only last 200 messages
    if (room.messages.length > 200) {
      room.messages = room.messages.slice(-200);
    }

    io.to(roomId).emit('chat-message', msgObj);
  });

  // Media state changes (mute/unmute, video on/off)
  socket.on('media-state-change', ({ roomId, audioEnabled, videoEnabled }) => {
    socket.to(roomId).emit('user-media-state-change', {
      userId: socket.id,
      audioEnabled,
      videoEnabled
    });
  });

  // Screen sharing state
  socket.on('screen-share-state', ({ roomId, isSharing }) => {
    socket.to(roomId).emit('user-screen-share-state', {
      userId: socket.id,
      isSharing
    });
  });

  // Raise hand
  socket.on('raise-hand', ({ roomId, raised }) => {
    socket.to(roomId).emit('user-raise-hand', {
      userId: socket.id,
      userName: socket.userName,
      raised
    });
  });

  // Disconnect
  socket.on('disconnect', () => {
    console.log(`[Socket] Client disconnected: ${socket.id}`);
    const roomId = socket.roomId;
    if (roomId) {
      const room = rooms.get(roomId);
      if (room) {
        room.participants.delete(socket.id);
        socket.to(roomId).emit('user-left', {
          userId: socket.id,
          userName: socket.userName
        });

        // Clean up empty rooms after 5 minutes
        if (room.participants.size === 0) {
          setTimeout(() => {
            const r = rooms.get(roomId);
            if (r && r.participants.size === 0) {
              rooms.delete(roomId);
              console.log(`[Room] Cleaned up empty room: ${roomId}`);
            }
          }, 5 * 60 * 1000);
        }
      }
    }
  });
});

server.listen(PORT, () => {
  console.log(`\n🚀 WebRTC Signaling Server running on port ${PORT}`);
  console.log(`📡 Accepting connections from: ${CLIENT_URL}`);
  console.log(`🔗 Health check: http://localhost:${PORT}/health\n`);
});
