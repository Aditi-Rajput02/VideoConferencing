# WebRTC Video Conferencing — Architecture & Flow

## System Overview

This application uses a **Mesh/SFU hybrid WebRTC architecture** with a Node.js WebSocket signaling server. Users connect to a shared room, exchange signaling data through the server, and stream media directly (or via SFU).

---

## Sequence Diagram — Multi-User Video Conference Flow

```mermaid
sequenceDiagram
    participant U1 as User A
    participant U2 as User B
    participant U3 as User C
    participant S as WebSocket Server
    participant SFU as Media Server (SFU)

    %% Join Room
    U1->>S: Join Room
    U2->>S: Join Room
    U3->>S: Join Room

    S->>U1: Users in room (B, C)
    S->>U2: Users in room (A, C)
    S->>U3: Users in room (A, B)

    %% Transport Setup
    U1->>SFU: Create Transport
    U2->>SFU: Create Transport
    U3->>SFU: Create Transport

    %% Produce Streams
    U1->>SFU: Send Video/Audio (Producer)
    U2->>SFU: Send Video/Audio (Producer)
    U3->>SFU: Send Video/Audio (Producer)

    %% Consume Streams
    SFU->>U1: Streams from B & C
    SFU->>U2: Streams from A & C
    SFU->>U3: Streams from A & B

    %% ICE Candidates
    U1->>S: ICE Candidates
    S->>SFU: Forward ICE

    U2->>S: ICE Candidates
    S->>SFU: Forward ICE

    U3->>S: ICE Candidates
    S->>SFU: Forward ICE

    %% Connected
    SFU->>U1: Connection Established 🎥
    SFU->>U2: Connection Established 🎥
    SFU->>U3: Connection Established 🎥
```

---

## Component Architecture

```mermaid
graph TD
    subgraph Frontend ["🖥️ React Frontend (Vite)"]
        HP[HomePage]
        RP[RoomPage]
        SP[SchedulePage]
        WH[useWebRTC Hook]
        VG[VideoGrid]
        CT[Controls]
        CP[ChatPanel]
        PL[ParticipantsList]
    end

    subgraph Backend ["⚙️ Node.js Backend"]
        WS[WebSocket Server\nSocket.IO]
        RM[Room Manager]
        SIG[Signaling Handler]
    end

    subgraph Media ["📡 WebRTC Media"]
        PC[RTCPeerConnection]
        ICE[ICE / STUN / TURN]
        STREAM[MediaStream\nVideo + Audio]
    end

    HP -->|navigate /room/:id| RP
    HP -->|navigate /schedule| SP
    SP -->|join meeting| RP
    RP --> WH
    WH --> VG
    WH --> CT
    WH --> CP
    WH --> PL

    WH <-->|Socket.IO events| WS
    WS --> RM
    WS --> SIG

    WH <-->|offer/answer/ICE| PC
    PC <-->|STUN/TURN| ICE
    PC <-->|streams| STREAM
```

---

## Signaling Flow — Peer-to-Peer Connection Setup

```mermaid
sequenceDiagram
    participant A as User A (Caller)
    participant S as Signaling Server
    participant B as User B (Callee)

    A->>S: join-room { roomId, userName }
    S->>B: user-joined { userId, userName }

    Note over A,B: A initiates offer to B

    A->>A: getUserMedia() → localStream
    A->>A: createOffer()
    A->>S: offer { to: B, sdp }
    S->>B: offer { from: A, sdp }

    B->>B: getUserMedia() → localStream
    B->>B: createAnswer()
    B->>S: answer { to: A, sdp }
    S->>A: answer { from: B, sdp }

    loop ICE Candidate Exchange
        A->>S: ice-candidate { to: B, candidate }
        S->>B: ice-candidate { from: A, candidate }
        B->>S: ice-candidate { to: A, candidate }
        S->>A: ice-candidate { from: B, candidate }
    end

    Note over A,B: ✅ P2P Connection Established
    A-->>B: Video + Audio Stream 🎥
    B-->>A: Video + Audio Stream 🎥
```

---

## Room Lifecycle

```mermaid
stateDiagram-v2
    [*] --> HomePage : App loads
    HomePage --> NamePrompt : Enter room URL directly
    HomePage --> RoomPage : Create / Join meeting
    NamePrompt --> RoomPage : Enter display name
    HomePage --> SchedulePage : Schedule a Meeting

    SchedulePage --> NamePrompt : Click Join on scheduled meeting
    NamePrompt --> RoomPage : Enter display name

    RoomPage --> Connecting : WebSocket + WebRTC init
    Connecting --> Connected : ICE handshake complete ✅
    Connected --> Connected : Chat / Screen Share / Raise Hand
    Connected --> HomePage : Leave Room

    RoomPage --> [*] : Browser closed
```

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 18, Vite, React Router v6 |
| **Styling** | Pure CSS (dark theme, glassmorphism) |
| **Real-time** | Socket.IO (WebSocket) |
| **Media** | WebRTC (`RTCPeerConnection`, `getUserMedia`) |
| **Backend** | Node.js + Express + Socket.IO |
| **Scheduling** | localStorage (client-side persistence) |
| **Signaling** | Socket.IO rooms + events |

---

## Socket.IO Events Reference

| Event | Direction | Description |
|-------|-----------|-------------|
| `join-room` | Client → Server | User joins a room with name |
| `user-joined` | Server → Client | Notify existing users of new joiner |
| `offer` | Client → Server → Client | WebRTC SDP offer |
| `answer` | Client → Server → Client | WebRTC SDP answer |
| `ice-candidate` | Client → Server → Client | ICE candidate exchange |
| `user-left` | Server → Client | Notify when a user disconnects |
| `chat-message` | Client → Server → Client | Broadcast chat message to room |
| `raise-hand` | Client → Server → Client | Toggle raise hand status |
| `screen-share` | Client → Server → Client | Notify screen share start/stop |
