// index.js
const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;

// In-memory store
const rooms = new Map();

// --- utils ---
function generateRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code;
  do {
    code = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
  } while (rooms.has(code));
  return code;
}

// --- routes ---

// Create room
app.post("/create-room", (req, res) => {
  const roomId = generateRoomCode();
  rooms.set(roomId, {
    events: [],
    lastActivity: Date.now()
  });
  res.json({ roomId });
});

// Get events (with incremental support)
app.get("/room/:roomId", (req, res) => {
  const room = rooms.get(req.params.roomId);
  if (!room) return res.json({ events: [], lastIndex: -1 });

  const since = parseInt(req.query.since ?? -1, 10);
  const events = room.events.slice(since + 1);

  res.json({
    events,
    lastIndex: room.events.length - 1
  });
});

// Send event
app.post("/room/:roomId/event", (req, res) => {
  const room = rooms.get(req.params.roomId);
  if (!room) return res.json(false);

  const { type, playerId, payload } = req.body;

  if (!type || !playerId) return res.status(400).json(false);

  const event = {
    type,
    playerId,
    payload: payload || {},
    timestamp: Date.now()
  };

  room.events.push(event);
  room.lastActivity = Date.now();

  // simple cap (prevents memory blowup)
  if (room.events.length > 1000) {
    room.events.shift();
  }

  res.json(true);
});

// cleanup loop (every minute)
setInterval(() => {
  const now = Date.now();
  for (const [id, room] of rooms.entries()) {
    if (now - room.lastActivity > 30 * 60 * 1000) {
      rooms.delete(id);
    }
  }
}, 60 * 1000);

app.listen(PORT, () => {
  console.log("Server running on port", PORT);
});