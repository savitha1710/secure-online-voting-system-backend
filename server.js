const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const app = express();

// ─────────────────────────────────────────────
// ✅ CORS (ALLOW LOCALHOST FRONTEND)
// ─────────────────────────────────────────────
app.use(cors({
  origin: "http://localhost:3000", // your React app
  methods: ["GET", "POST", "PUT", "DELETE"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true
}));

// handle preflight requests
app.options('*', cors());

// ─────────────────────────────────────────────
// ✅ MIDDLEWARE
// ─────────────────────────────────────────────
app.use(express.json());

// ─────────────────────────────────────────────
// ✅ CREATE SERVER + SOCKET.IO
// ─────────────────────────────────────────────
const httpServer = http.createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: "http://localhost:3000",
    methods: ["GET", "POST"]
  }
});

app.set('io', io);

// ─────────────────────────────────────────────
// ✅ DATABASE
// ─────────────────────────────────────────────
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB connected ✅'))
  .catch(err => console.error('MongoDB error:', err));

// ─────────────────────────────────────────────
// ✅ ROUTES
// ─────────────────────────────────────────────
const authRoutes = require('./routes/auth');
const voteRoutes = require('./routes/vote');

app.use('/api/auth', authRoutes);
app.use('/api', voteRoutes);

// ─────────────────────────────────────────────
// ✅ HEALTH CHECK
// ─────────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({ message: 'Voting API is running' });
});

// ─────────────────────────────────────────────
// ✅ SOCKET.IO EVENTS
// ─────────────────────────────────────────────
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

// ─────────────────────────────────────────────
// ✅ START SERVER
// ─────────────────────────────────────────────
const PORT = process.env.PORT || 5000;

httpServer.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log('Socket.io enabled 🚀');
});
