








// routes/vote.js
const express = require('express');
const router = express.Router();
const verifyToken = require('../middleware/authMiddleware');
const Candidate = require('../models/Candidate');
const User = require('../models/User');

// GET /api/candidates
router.get('/candidates', verifyToken, async (req, res) => {
  try {
    const candidates = await Candidate.find();
    res.json(candidates);
  } catch (err) {
    res.status(500).json({ message: 'Error fetching candidates.' });
  }
});

// POST /api/vote — cast a vote and emit real-time update via Socket.io
router.post('/vote', verifyToken, async (req, res) => {
  try {
    // Debug: log the decoded token role
    console.log('Vote attempt — decoded role:', req.user.role, '| id:', req.user.id);

    if (req.user.role !== 'user') {
      return res.status(403).json({
        message: `Access denied. Your account role is "${req.user.role}". Only voters can cast votes. Please log out and log in again with a voter account.`
      });
    }

    const { candidateId } = req.body;
    const userId = req.user.id;

    const user = await User.findById(userId);
    if (user.votedStatus) {
      return res.status(400).json({ message: 'You have already voted.' });
    }

    const candidate = await Candidate.findByIdAndUpdate(
      candidateId,
      { $inc: { voteCount: 1 } },
      { new: true }
    );
    if (!candidate) return res.status(404).json({ message: 'Candidate not found.' });

    await User.findByIdAndUpdate(userId, { votedStatus: true });

    // ── Emit real-time update to all connected admin sockets ─────────────
    const allCandidates = await Candidate.find();
    const io = req.app.get('io');
    if (io) {
      io.emit('voteUpdate', allCandidates); // push fresh data to all listeners
    }
    // ─────────────────────────────────────────────────────────────────────

    res.json({ message: `Vote cast successfully for ${candidate.name}.` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error casting vote.' });
  }
});

// GET /api/status
router.get('/status', verifyToken, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('votedStatus name');
    res.json({ votedStatus: user.votedStatus, name: user.name });
  } catch (err) {
    res.status(500).json({ message: 'Error fetching status.' });
  }
});

// POST /api/candidates (admin only)
router.post('/candidates', verifyToken, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only admins can add candidates.' });
    }

    const { name, party } = req.body;

    if (!name || !party) {
      return res.status(400).json({ message: 'Candidate name and party are required.' });
    }

    // ── LOCK: prevent adding candidates once voting has started ──────────────
    const totalVotesCast = await User.countDocuments({ votedStatus: true });
    if (totalVotesCast > 0) {
      return res.status(403).json({
        message: `Election is in progress (${totalVotesCast} vote(s) cast). Candidates cannot be added after voting has started.`
      });
    }

    // Check if this party already has a candidate
    const existingParty = await Candidate.findOne({
      party: { $regex: new RegExp(`^${party.trim()}$`, 'i') } // case-insensitive
    });
    if (existingParty) {
      return res.status(400).json({
        message: `Party "${party}" already has a candidate: ${existingParty.name}. Each party can only have one candidate.`
      });
    }

    // Check if this candidate name already exists
    const existingName = await Candidate.findOne({
      name: { $regex: new RegExp(`^${name.trim()}$`, 'i') }
    });
    if (existingName) {
      return res.status(400).json({
        message: `Candidate "${name}" is already registered.`
      });
    }

    const candidate = new Candidate({ name: name.trim(), party: party.trim() });
    await candidate.save();
    res.status(201).json({ message: 'Candidate added successfully.', candidate });
  } catch (err) {
    // Handle MongoDB duplicate key error (unique index fallback)
    if (err.code === 11000) {
      return res.status(400).json({ message: 'This party already has a registered candidate.' });
    }
    console.error(err);
    res.status(500).json({ message: 'Error adding candidate.' });
  }
});

// GET /api/analytics — returns full stats for dashboard (no auth so admin can call freely)
router.get('/analytics', verifyToken, async (req, res) => {
  try {
    const candidates = await Candidate.find().sort({ voteCount: -1 });
    const totalVotes = candidates.reduce((sum, c) => sum + c.voteCount, 0);
    const leader = candidates[0] || null;

    res.json({
      candidates,
      totalVotes,
      leader: leader ? { name: leader.name, party: leader.party, voteCount: leader.voteCount } : null
    });
  } catch (err) {
    res.status(500).json({ message: 'Error fetching analytics.' });
  }
});

module.exports = router;