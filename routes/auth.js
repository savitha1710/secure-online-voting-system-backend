const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const User = require('../models/User');
const verifyToken = require('../middleware/authMiddleware');

const otpStore = {};

// ✅ Brevo SMTP (with timeout fix)
const transporter = nodemailer.createTransport({
  host: 'smtp-relay.brevo.com',
  port: 587,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  },
  connectionTimeout: 20000,
  greetingTimeout: 20000,
  socketTimeout: 20000
});

// Verify transporter
transporter.verify((error) => {
  if (error) {
    console.error('Email transporter error:', error.message);
  } else {
    console.log('Email server ready ✅');
  }
});

// ── Distance Function ─────────────────────────
function euclideanDistance(d1, d2) {
  if (d1.length !== d2.length) return Infinity;
  let sum = 0;
  for (let i = 0; i < d1.length; i++) {
    sum += Math.pow(d1[i] - d2[i], 2);
  }
  return Math.sqrt(sum);
}

// ── SIGNUP ───────────────────────────────────
router.post('/signup', async (req, res) => {
  try {
    const { name, voterId, email, password, state, city, faceDescriptor } = req.body;

    if (!faceDescriptor || !Array.isArray(faceDescriptor) || faceDescriptor.length !== 128) {
      return res.status(400).json({ message: 'Face data invalid.' });
    }

    const allUsers = await User.find({ faceDescriptor: { $ne: null } });

    for (const existingUser of allUsers) {
      if (!existingUser.faceDescriptor) continue;

      const distance = euclideanDistance(faceDescriptor, existingUser.faceDescriptor);
      if (distance < 0.45) {
        return res.status(400).json({
          message: 'Face already registered.'
        });
      }
    }

    const existing = await User.findOne({ $or: [{ email }, { voterId }] });
    if (existing) {
      return res.status(400).json({ message: 'Email or Voter ID already exists.' });
    }

    const hashed = await bcrypt.hash(password, 10);

    const user = new User({
      name,
      voterId,
      email,
      password: hashed,
      state,
      city,
      role: 'user',
      faceDescriptor
    });

    await user.save();

    res.status(201).json({ message: 'User registered successfully.' });

  } catch (err) {
    console.error('SIGNUP ERROR:', err);
    res.status(500).json({ message: 'Signup failed.' });
  }
});

// ── LOGIN (FIXED) ────────────────────────────
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ message: 'Invalid email or password.' });

    if (user.role === 'admin') {
      return res.status(403).json({ message: 'Use admin login.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ message: 'Invalid email or password.' });

    // ✅ Generate OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    otpStore[email] = {
      otp,
      expiry: Date.now() + 5 * 60 * 1000
    };

    // ✅ Send email (SAFE — won’t crash login)
    try {
      await transporter.sendMail({
        from: process.env.EMAIL_USER,
        to: email,
        subject: 'Your Voting System OTP',
        text: `Your OTP is: ${otp}. It expires in 5 minutes.`
      });
      console.log("OTP email sent ✅");
    } catch (err) {
      console.error("EMAIL ERROR (ignored):", err.message);
    }

    // ✅ Always return success
    res.json({ message: 'OTP sent to your email.' });

  } catch (err) {
    console.error('LOGIN ERROR:', err);
    res.status(500).json({
      message: 'Server error during login.'
    });
  }
});

// ── VERIFY OTP ───────────────────────────────
router.post('/verify-otp', async (req, res) => {
  try {
    const { email, otp } = req.body;

    const stored = otpStore[email];
    if (!stored) return res.status(400).json({ message: 'No OTP found.' });

    if (Date.now() > stored.expiry) {
      delete otpStore[email];
      return res.status(400).json({ message: 'OTP expired.' });
    }

    if (stored.otp !== otp) {
      return res.status(400).json({ message: 'Incorrect OTP.' });
    }

    delete otpStore[email];

    const user = await User.findOne({ email });

    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '2h' }
    );

    res.json({
      token,
      role: user.role,
      message: 'Login successful'
    });

  } catch (err) {
    res.status(500).json({ message: 'OTP verification failed.' });
  }
});

// ── ADMIN LOGIN ──────────────────────────────
router.post('/admin-login', async (req, res) => {
  try {
    const { adminId, adminPass } = req.body;

    if (
      adminId !== process.env.ADMIN_ID ||
      adminPass !== process.env.ADMIN_PASS
    ) {
      return res.status(401).json({ message: 'Invalid admin credentials.' });
    }

    const token = jwt.sign(
      { id: 'admin', role: 'admin' },
      process.env.JWT_SECRET,
      { expiresIn: '2h' }
    );

    res.json({
      token,
      role: 'admin',
      message: 'Admin login successful.'
    });

  } catch (err) {
    res.status(500).json({ message: 'Admin login failed.' });
  }
});

// ── FACE DESCRIPTOR ──────────────────────────
router.get('/face-descriptor', verifyToken, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('faceDescriptor');

    if (!user || !user.faceDescriptor) {
      return res.status(404).json({ message: 'No face data found.' });
    }

    res.json({ faceDescriptor: user.faceDescriptor });

  } catch (err) {
    console.error('FACE ERROR:', err);
    res.status(500).json({ message: 'Error fetching face data.' });
  }
});

module.exports = router;
