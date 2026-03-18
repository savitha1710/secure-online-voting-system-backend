// // server.js - Main entry point for the backend
// const express = require('express');
// const mongoose = require('mongoose');
// const cors = require('cors');
// require('dotenv').config();

// const authRoutes = require('./routes/auth');
// const voteRoutes = require('./routes/vote');
// const statusRoutes = require("./routes/status");
// const candidateRoutes = require("./routes/candidate");
// const app = express();


// app.use("/api/status", statusRoutes);
// app.use("/api/candidates", candidateRoutes);

// // Middleware
// app.use(cors());
// app.use(express.json());

// // Connect to MongoDB
// mongoose.connect(process.env.MONGO_URI)
//   .then(() => console.log('MongoDB connected'))
//   .catch(err => console.error('MongoDB error:', err));

// // Routes
// app.use('/api/auth', authRoutes);
// // app.use('/api', voteRoutes);
// // app.use("/api/auth", require("./routes/auth"));

// const PORT = process.env.PORT || 5000;
// app.listen(PORT, () => console.log(`Server running on port ${PORT}`));









// // server.js - Main entry point for the backend
// const express = require('express');
// const mongoose = require('mongoose');
// const cors = require('cors');
// require('dotenv').config();

// const app = express();

// // Middleware
// app.use(cors());
// app.use(express.json());

// // Connect to MongoDB
// mongoose.connect(process.env.MONGO_URI)
//   .then(() => console.log('MongoDB connected'))
//   .catch(err => console.error('MongoDB error:', err));

// // Import routes
// const authRoutes = require('./routes/auth');
// const voteRoutes = require('./routes/vote');


// // Mount routes
// app.use('/api/auth', authRoutes);
// app.use('/api', voteRoutes);

// // Health check
// app.get('/', (req, res) => res.json({ message: 'Voting API is running' }));

// const PORT = process.env.PORT || 5000;
// app.listen(PORT, () => {
//   console.log('Server running on port ' + PORT);
//   console.log('Available routes:');
//   console.log('  POST /api/auth/signup');
//   console.log('  POST /api/auth/login');
//   console.log('  POST /api/auth/verify-otp');
//   console.log('  GET  /api/candidates');
//   console.log('  POST /api/candidates');
//   console.log('  POST /api/vote');
//   console.log('  GET  /api/status');
// });











////////////gggggggggggg







// server.js - Express + Socket.io for real-time vote updates
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const app = express();

// Create HTTP server and attach Socket.io to it
const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: 'http://localhost:3000',
    methods: ['GET', 'POST']
  }
});

// Make `io` accessible inside route files via req.app.get('io')
app.set('io', io);

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB connected'))
  .catch(err => console.error('MongoDB error:', err));

// Routes
const authRoutes = require('./routes/auth');
const voteRoutes = require('./routes/vote');
app.use('/api/auth', authRoutes);
app.use('/api', voteRoutes);

// Health check
app.get('/', (req, res) => res.json({ message: 'Voting API is running' }));

// Socket.io connection
io.on('connection', (socket) => {
  console.log('Admin connected via socket:', socket.id);
  socket.on('disconnect', () => {
    console.log('Socket disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 5000;
httpServer.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log('Socket.io enabled');
});