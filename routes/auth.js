const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const User = require('../models/User');
const verifyToken = require('../middleware/authMiddleware');

const otpStore = {};

// Brevo SMTP — works reliably on cloud servers like Render
const transporter = nodemailer.createTransport({
  host: 'smtp-relay.brevo.com',
  port: 587,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,  // your Brevo login email
    pass: process.env.EMAIL_PASS   // your Brevo SMTP key (xsmtpsib-xxx)
  }
});

// Verify transporter on startup
transporter.verify((error) => {
  if (error) {
    console.error('Email transporter error:', error.message);
  } else {
    console.log('Email server ready ✅');
  }
});

// ── Euclidean distance between two descriptor arrays ─────────────────────────
function euclideanDistance(d1, d2) {
  if (d1.length !== d2.length) return Infinity;
  let sum = 0;
  for (let i = 0; i < d1.length; i++) {
    sum += Math.pow(d1[i] - d2[i], 2);
  }
  return Math.sqrt(sum);
}

// ── POST /api/auth/signup ─────────────────────────────────────────────────────
router.post('/signup', async (req, res) => {
  try {
    const { name, voterId, email, password, state, city, faceDescriptor } = req.body;

    console.log('faceDescriptor received:', faceDescriptor ? `Array of ${faceDescriptor.length}` : 'MISSING');

    // Validate face descriptor
    if (!faceDescriptor || !Array.isArray(faceDescriptor) || faceDescriptor.length !== 128) {
      return res.status(400).json({ message: 'Face data missing or invalid. Please capture your face.' });
    }

    // ── DUPLICATE FACE CHECK: compare against ALL existing users ─────────────
    // This prevents the same person from registering multiple accounts
    const allUsers = await User.find({ faceDescriptor: { $ne: null } }).select('faceDescriptor name email');

    for (const existingUser of allUsers) {
      if (!existingUser.faceDescriptor || existingUser.faceDescriptor.length !== 128) continue;

      const distance = euclideanDistance(faceDescriptor, existingUser.faceDescriptor);
      console.log(`Face distance vs ${existingUser.email}: ${distance.toFixed(4)}`);

      // Threshold 0.45 — strict enough to catch same person, loose enough for lighting changes
      if (distance < 0.45) {
        return res.status(400).json({
          message: 'This face is already registered with another account. One person can only register once.'
        });
      }
    }
    // ── END duplicate face check ──────────────────────────────────────────────

    const existing = await User.findOne({ $or: [{ email }, { voterId }] });
    if (existing) return res.status(400).json({ message: 'Email or Voter ID already registered.' });

    const hashed = await bcrypt.hash(password, 10);

    const user = new User({
      name, voterId, email,
      password: hashed,
      state, city,
      role: 'user',
      faceDescriptor
    });

    const saved = await user.save();
    console.log('Saved faceDescriptor length:', saved.faceDescriptor ? saved.faceDescriptor.length : 'NULL');

    res.status(201).json({ message: 'User registered successfully.' });
  } catch (err) {
    console.error('SIGNUP ERROR:', err.message);
    res.status(500).json({ message: 'Server error during signup.', error: err.message });
  }
});

// ── POST /api/auth/login ──────────────────────────────────────────────────────
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ message: 'Invalid email or password.' });
    if (user.role === 'admin') return res.status(403).json({ message: 'Use admin login instead.' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ message: 'Invalid email or password.' });

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    otpStore[email] = { otp, expiry: Date.now() + 5 * 60 * 1000 };

    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: email,
      subject: 'Your Voting System OTP',
      text: `Your OTP is: ${otp}. It expires in 5 minutes.`
    });

    res.json({ message: 'OTP sent to your email.' });
  } catch (err) {
    console.error('LOGIN ERROR FULL:', err);
    console.error('LOGIN ERROR MESSAGE:', err.message);
    console.error('LOGIN ERROR CODE:', err.code);
    console.error('EMAIL_USER:', process.env.EMAIL_USER);
    console.error('EMAIL_PASS exists:', !!process.env.EMAIL_PASS);
    res.status(500).json({
      message: 'Server error during login.',
      error: err.message,
      code: err.code
    });
  }
});

// ── POST /api/auth/verify-otp ─────────────────────────────────────────────────
router.post('/verify-otp', async (req, res) => {
  try {
    const { email, otp } = req.body;
    const stored = otpStore[email];
    if (!stored) return res.status(400).json({ message: 'No OTP found. Please login again.' });
    if (Date.now() > stored.expiry) {
      delete otpStore[email];
      return res.status(400).json({ message: 'OTP expired.' });
    }
    if (stored.otp !== otp) return res.status(400).json({ message: 'Incorrect OTP.' });

    delete otpStore[email];
    const user = await User.findOne({ email });
    const token = jwt.sign(
      { id: user._id, role: user.role, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '2h' }
    );
    res.json({ token, role: user.role, message: 'OTP verified.' });
  } catch (err) {
    res.status(500).json({ message: 'Server error.' });
  }
});

// ── POST /api/auth/admin-login ────────────────────────────────────────────────
router.post('/admin-login', async (req, res) => {
  try {
    const { adminId, adminPass } = req.body;
    if (adminId !== process.env.ADMIN_ID || adminPass !== process.env.ADMIN_PASS) {
      return res.status(401).json({ message: 'Invalid admin credentials.' });
    }
    const token = jwt.sign(
      { id: 'admin', role: 'admin', email: 'admin' },
      process.env.JWT_SECRET,
      { expiresIn: '2h' }
    );
    res.json({ token, role: 'admin', message: 'Admin login successful.' });
  } catch (err) {
    res.status(500).json({ message: 'Server error.' });
  }
});

// ── GET /api/auth/face-descriptor ─────────────────────────────────────────────
router.get('/face-descriptor', verifyToken, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('faceDescriptor');
    console.log('Fetching face for user:', req.user.id, '| length:', user?.faceDescriptor?.length ?? 'NULL');

    if (!user || !user.faceDescriptor || user.faceDescriptor.length === 0) {
      return res.status(404).json({ message: 'No face data found. Please re-register.' });
    }
    res.json({ faceDescriptor: user.faceDescriptor });
  } catch (err) {
    console.error('FACE DESCRIPTOR ERROR:', err.message);
    res.status(500).json({ message: 'Error fetching face data.' });
  }
});

module.exports = router;
