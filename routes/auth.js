// // routes/auth.js - Handles signup, login (with OTP), and OTP verification
// const express = require('express');
// const router = express.Router();
// const bcrypt = require('bcryptjs');
// const jwt = require('jsonwebtoken');
// const nodemailer = require('nodemailer');
// const User = require('../models/User');

// // Temporary in-memory OTP store: { email: { otp, expiry } }
// // In production, use Redis or a database collection
// const otpStore = {};

// // ─── Nodemailer transporter ───────────────────────────────────────────────────
// const transporter = nodemailer.createTransport({
//   service: 'gmail',
//   auth: {
//     user: process.env.EMAIL_USER,
//     pass: process.env.EMAIL_PASS  // use an App Password, not your real password
//   }
// });

// // ─── POST /api/auth/signup ────────────────────────────────────────────────────
// router.post('/signup', async (req, res) => {
//   try {
//     const { name, voterId, email, password, state, city, role } = req.body;

//     // Check for existing user
//     const existingUser = await User.findOne({ $or: [{ email }, { voterId }] });
//     if (existingUser) {
//       return res.status(400).json({ message: 'Email or Voter ID already registered.' });
//     }

//     // Hash password before saving
//     const hashedPassword = await bcrypt.hash(password, 10);

//     const user = new User({ name, voterId, email, password: hashedPassword, state, city, role });
//     await user.save();

//     res.status(201).json({ message: 'User registered successfully.' });
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ message: 'Server error during signup.' });
//   }
// });

// // ─── POST /api/auth/login ─────────────────────────────────────────────────────
// // Validates credentials, then sends OTP to email
// router.post('/login', async (req, res) => {
//   try {
//     const { email, password } = req.body;

//     // Find user by email
//     const user = await User.findOne({ email });
//     if (!user) return res.status(400).json({ message: 'Invalid email or password.' });

//     // Compare password with stored hash
//     const isMatch = await bcrypt.compare(password, user.password);
//     if (!isMatch) return res.status(400).json({ message: 'Invalid email or password.' });

//     // Generate 6-digit OTP
//     const otp = Math.floor(100000 + Math.random() * 900000).toString();
//     const expiry = Date.now() + 5 * 60 * 1000; // OTP valid for 5 minutes

//     // Store OTP temporarily
//     otpStore[email] = { otp, expiry };

//     // Send OTP via email
//     await transporter.sendMail({
//       from: process.env.EMAIL_USER,
//       to: email,
//       subject: 'Your Voting System OTP',
//       text: `Your OTP is: ${otp}. It expires in 5 minutes.`
//     });

//     res.json({ message: 'OTP sent to your email.' });
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ message: 'Server error during login.' });
//   }
// });

// // ─── POST /api/auth/verify-otp ────────────────────────────────────────────────
// // Verifies OTP and returns a JWT token if valid
// router.post('/verify-otp', async (req, res) => {
//   try {
//     const { email, otp } = req.body;

//     const stored = otpStore[email];
//     if (!stored) return res.status(400).json({ message: 'No OTP found. Please login again.' });

//     // Check expiry
//     if (Date.now() > stored.expiry) {
//       delete otpStore[email];
//       return res.status(400).json({ message: 'OTP has expired. Please login again.' });
//     }

//     // Check OTP match
//     if (stored.otp !== otp) return res.status(400).json({ message: 'Incorrect OTP.' });

//     // OTP is valid — clear it and issue JWT
//     delete otpStore[email];

//     const user = await User.findOne({ email });
//     const token = jwt.sign(
//       { id: user._id, role: user.role, email: user.email },
//       process.env.JWT_SECRET,
//       { expiresIn: '2h' }
//     );

//     res.json({ token, role: user.role, message: 'OTP verified successfully.' });
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ message: 'Server error during OTP verification.' });
//   }
// });

// module.exports = router;




















// // routes/auth.js
// const express = require('express');
// const router = express.Router();
// const bcrypt = require('bcryptjs');
// const jwt = require('jsonwebtoken');
// const nodemailer = require('nodemailer');
// const User = require('../models/User');

// // Temporary OTP store: { email: { otp, expiry } }
// const otpStore = {};

// // Nodemailer transporter
// const transporter = nodemailer.createTransport({
//   service: 'gmail',
//   auth: {
//     user: process.env.EMAIL_USER,
//     pass: process.env.EMAIL_PASS
//   },
//   tls: { rejectUnauthorized: false }
// });

// // ── POST /api/auth/signup (users only) ───────────────────────────────────────
// router.post('/signup', async (req, res) => {
//   try {
//     const { name, voterId, email, password, state, city } = req.body;

//     const existing = await User.findOne({ $or: [{ email }, { voterId }] });
//     if (existing) return res.status(400).json({ message: 'Email or Voter ID already registered.' });

//     const hashed = await bcrypt.hash(password, 10);
//     // role is always 'user' — admin cannot self-register
//     const user = new User({ name, voterId, email, password: hashed, state, city, role: 'user' });
//     await user.save();

//     res.status(201).json({ message: 'User registered successfully.' });
//   } catch (err) {
//     console.error('SIGNUP ERROR:', err.message);
//     res.status(500).json({ message: 'Server error during signup.' });
//   }
// });

// // ── POST /api/auth/login (user — sends OTP) ───────────────────────────────────
// router.post('/login', async (req, res) => {
//   try {
//     const { email, password } = req.body;

//     const user = await User.findOne({ email });
//     if (!user) return res.status(400).json({ message: 'Invalid email or password.' });

//     // Prevent admin from using user login route
//     if (user.role === 'admin') return res.status(403).json({ message: 'Use admin login instead.' });

//     const isMatch = await bcrypt.compare(password, user.password);
//     if (!isMatch) return res.status(400).json({ message: 'Invalid email or password.' });

//     // Generate and store OTP
//     const otp = Math.floor(100000 + Math.random() * 900000).toString();
//     otpStore[email] = { otp, expiry: Date.now() + 5 * 60 * 1000 };

//     await transporter.sendMail({
//       from: process.env.EMAIL_USER,
//       to: email,
//       subject: 'Your Voting System OTP',
//       text: `Your OTP is: ${otp}. It expires in 5 minutes.`
//     });

//     res.json({ message: 'OTP sent to your email.' });
//   } catch (err) {
//     console.error('LOGIN ERROR:', err.message);
//     res.status(500).json({ message: 'Server error during login.', error: err.message });
//   }
// });

// // ── POST /api/auth/verify-otp ─────────────────────────────────────────────────
// router.post('/verify-otp', async (req, res) => {
//   try {
//     const { email, otp } = req.body;

//     const stored = otpStore[email];
//     if (!stored) return res.status(400).json({ message: 'No OTP found. Please login again.' });
//     if (Date.now() > stored.expiry) {
//       delete otpStore[email];
//       return res.status(400).json({ message: 'OTP expired. Please login again.' });
//     }
//     if (stored.otp !== otp) return res.status(400).json({ message: 'Incorrect OTP.' });

//     delete otpStore[email];

//     const user = await User.findOne({ email });
//     const token = jwt.sign(
//       { id: user._id, role: user.role, email: user.email },
//       process.env.JWT_SECRET,
//       { expiresIn: '2h' }
//     );

//     res.json({ token, role: user.role, message: 'OTP verified.' });
//   } catch (err) {
//     console.error('OTP ERROR:', err.message);
//     res.status(500).json({ message: 'Server error during OTP verification.' });
//   }
// });

// // ── POST /api/auth/admin-login (no OTP, uses .env credentials) ───────────────
// router.post('/admin-login', async (req, res) => {
//   try {
//     const { adminId, adminPass } = req.body;

//     // Compare against hardcoded admin credentials stored in .env
//     if (
//       adminId !== process.env.ADMIN_ID ||
//       adminPass !== process.env.ADMIN_PASS
//     ) {
//       return res.status(401).json({ message: 'Invalid admin credentials.' });
//     }

//     // Issue JWT with admin role
//     const token = jwt.sign(
//       { id: 'admin', role: 'admin', email: 'admin' },
//       process.env.JWT_SECRET,
//       { expiresIn: '2h' }
//     );

//     res.json({ token, role: 'admin', message: 'Admin login successful.' });
//   } catch (err) {
//     console.error('ADMIN LOGIN ERROR:', err.message);
//     res.status(500).json({ message: 'Server error during admin login.' });
//   }
// });

// module.exports = router;










///////////////////////cccccccccccc










// // routes/auth.js
// const express = require('express');
// const router = express.Router();
// const bcrypt = require('bcryptjs');
// const jwt = require('jsonwebtoken');
// const nodemailer = require('nodemailer');
// const User = require('../models/User');
// const verifyToken = require('../middleware/authMiddleware');

// const otpStore = {};

// const transporter = nodemailer.createTransport({
//   service: 'gmail',
//   auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
//   tls: { rejectUnauthorized: false }
// });

// // ── POST /api/auth/signup ─────────────────────────────────────────────────────
// router.post('/signup', async (req, res) => {
//   try {
//     const { name, voterId, email, password, state, city, faceDescriptor } = req.body;

//     const existing = await User.findOne({ $or: [{ email }, { voterId }] });
//     if (existing) return res.status(400).json({ message: 'Email or Voter ID already registered.' });

//     // ── ADDED: require face descriptor ───────────────────────────────────────
//     if (!faceDescriptor || !Array.isArray(faceDescriptor) || faceDescriptor.length !== 128) {
//       return res.status(400).json({ message: 'Face data is required for registration.' });
//     }

//     const hashed = await bcrypt.hash(password, 10);
//     const user = new User({
//       name, voterId, email, password: hashed,
//       state, city, role: 'user',
//       faceDescriptor // ← stored in DB
//     });
//     await user.save();

//     res.status(201).json({ message: 'User registered successfully.' });
//   } catch (err) {
//     console.error('SIGNUP ERROR:', err.message);
//     res.status(500).json({ message: 'Server error during signup.' });
//   }
// });

// // ── POST /api/auth/login ──────────────────────────────────────────────────────
// router.post('/login', async (req, res) => {
//   try {
//     const { email, password } = req.body;
//     const user = await User.findOne({ email });
//     if (!user) return res.status(400).json({ message: 'Invalid email or password.' });
//     if (user.role === 'admin') return res.status(403).json({ message: 'Use admin login instead.' });

//     const isMatch = await bcrypt.compare(password, user.password);
//     if (!isMatch) return res.status(400).json({ message: 'Invalid email or password.' });

//     const otp = Math.floor(100000 + Math.random() * 900000).toString();
//     otpStore[email] = { otp, expiry: Date.now() + 5 * 60 * 1000 };

//     await transporter.sendMail({
//       from: process.env.EMAIL_USER,
//       to: email,
//       subject: 'Your Voting System OTP',
//       text: `Your OTP is: ${otp}. It expires in 5 minutes.`
//     });

//     res.json({ message: 'OTP sent to your email.' });
//   } catch (err) {
//     console.error('LOGIN ERROR:', err.message);
//     res.status(500).json({ message: 'Server error.', error: err.message });
//   }
// });

// // ── POST /api/auth/verify-otp ─────────────────────────────────────────────────
// router.post('/verify-otp', async (req, res) => {
//   try {
//     const { email, otp } = req.body;
//     const stored = otpStore[email];
//     if (!stored) return res.status(400).json({ message: 'No OTP found. Please login again.' });
//     if (Date.now() > stored.expiry) { delete otpStore[email]; return res.status(400).json({ message: 'OTP expired.' }); }
//     if (stored.otp !== otp) return res.status(400).json({ message: 'Incorrect OTP.' });

//     delete otpStore[email];
//     const user = await User.findOne({ email });
//     const token = jwt.sign(
//       { id: user._id, role: user.role, email: user.email },
//       process.env.JWT_SECRET,
//       { expiresIn: '2h' }
//     );
//     res.json({ token, role: user.role, message: 'OTP verified.' });
//   } catch (err) {
//     res.status(500).json({ message: 'Server error.' });
//   }
// });

// // ── POST /api/auth/admin-login ────────────────────────────────────────────────
// router.post('/admin-login', async (req, res) => {
//   try {
//     const { adminId, adminPass } = req.body;
//     if (adminId !== process.env.ADMIN_ID || adminPass !== process.env.ADMIN_PASS) {
//       return res.status(401).json({ message: 'Invalid admin credentials.' });
//     }
//     const token = jwt.sign({ id: 'admin', role: 'admin', email: 'admin' }, process.env.JWT_SECRET, { expiresIn: '2h' });
//     res.json({ token, role: 'admin', message: 'Admin login successful.' });
//   } catch (err) {
//     res.status(500).json({ message: 'Server error.' });
//   }
// });

// // ── GET /api/auth/face-descriptor ─────────────────────────────────────────────
// // ADDED: Returns stored face descriptor for the logged-in user
// router.get('/face-descriptor', verifyToken, async (req, res) => {
//   try {
//     const user = await User.findById(req.user.id).select('faceDescriptor');
//     if (!user || !user.faceDescriptor) {
//       return res.status(404).json({ message: 'No face data found.' });
//     }
//     res.json({ faceDescriptor: user.faceDescriptor });
//   } catch (err) {
//     res.status(500).json({ message: 'Error fetching face data.' });
//   }
// });

// module.exports = router;












////////////////wwwwwwwwww

// const express = require('express');
// const router = express.Router();
// const bcrypt = require('bcryptjs');
// const jwt = require('jsonwebtoken');
// const nodemailer = require('nodemailer');
// const User = require('../models/User');
// const verifyToken = require('../middleware/authMiddleware');

// const otpStore = {};

// const transporter = nodemailer.createTransport({
//   service: 'gmail',
//   auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
//   tls: { rejectUnauthorized: false }
// });

// // ── POST /api/auth/signup ─────────────────────────────────────────────────────
// router.post('/signup', async (req, res) => {
//   try {
//     const { name, voterId, email, password, state, city, faceDescriptor } = req.body;

//     // DEBUG: confirm descriptor arrived at backend
//     console.log('faceDescriptor received:', faceDescriptor ? `Array of ${faceDescriptor.length}` : 'MISSING');

//     // Validate face descriptor
//     if (!faceDescriptor || !Array.isArray(faceDescriptor) || faceDescriptor.length !== 128) {
//       return res.status(400).json({ message: 'Face data missing or invalid. Please capture your face.' });
//     }

//     const existing = await User.findOne({ $or: [{ email }, { voterId }] });
//     if (existing) return res.status(400).json({ message: 'Email or Voter ID already registered.' });

//     const hashed = await bcrypt.hash(password, 10);

//     // FIX: explicitly build the object — do not spread, name each field
//     const user = new User({
//       name,
//       voterId,
//       email,
//       password: hashed,
//       state,
//       city,
//       role: 'user',
//       faceDescriptor: faceDescriptor  // explicitly assigned
//     });

//     const saved = await user.save();

//     // DEBUG: confirm it was saved to DB
//     console.log('Saved faceDescriptor length:', saved.faceDescriptor ? saved.faceDescriptor.length : 'NULL');

//     res.status(201).json({ message: 'User registered successfully.' });
//   } catch (err) {
//     console.error('SIGNUP ERROR:', err.message);
//     res.status(500).json({ message: 'Server error during signup.', error: err.message });
//   }
// });

// // ── POST /api/auth/login ──────────────────────────────────────────────────────
// router.post('/login', async (req, res) => {
//   try {
//     const { email, password } = req.body;
//     const user = await User.findOne({ email });
//     if (!user) return res.status(400).json({ message: 'Invalid email or password.' });
//     if (user.role === 'admin') return res.status(403).json({ message: 'Use admin login instead.' });

//     const isMatch = await bcrypt.compare(password, user.password);
//     if (!isMatch) return res.status(400).json({ message: 'Invalid email or password.' });

//     const otp = Math.floor(100000 + Math.random() * 900000).toString();
//     otpStore[email] = { otp, expiry: Date.now() + 5 * 60 * 1000 };

//     await transporter.sendMail({
//       from: process.env.EMAIL_USER,
//       to: email,
//       subject: 'Your Voting System OTP',
//       text: `Your OTP is: ${otp}. It expires in 5 minutes.`
//     });

//     res.json({ message: 'OTP sent to your email.' });
//   } catch (err) {
//     console.error('LOGIN ERROR:', err.message);
//     res.status(500).json({ message: 'Server error.', error: err.message });
//   }
// });

// // ── POST /api/auth/verify-otp ─────────────────────────────────────────────────
// router.post('/verify-otp', async (req, res) => {
//   try {
//     const { email, otp } = req.body;
//     const stored = otpStore[email];
//     if (!stored) return res.status(400).json({ message: 'No OTP found. Please login again.' });
//     if (Date.now() > stored.expiry) {
//       delete otpStore[email];
//       return res.status(400).json({ message: 'OTP expired.' });
//     }
//     if (stored.otp !== otp) return res.status(400).json({ message: 'Incorrect OTP.' });

//     delete otpStore[email];
//     const user = await User.findOne({ email });
//     const token = jwt.sign(
//       { id: user._id, role: user.role, email: user.email },
//       process.env.JWT_SECRET,
//       { expiresIn: '2h' }
//     );
//     res.json({ token, role: user.role, message: 'OTP verified.' });
//   } catch (err) {
//     res.status(500).json({ message: 'Server error.' });
//   }
// });

// // ── POST /api/auth/admin-login ────────────────────────────────────────────────
// router.post('/admin-login', async (req, res) => {
//   try {
//     const { adminId, adminPass } = req.body;
//     if (adminId !== process.env.ADMIN_ID || adminPass !== process.env.ADMIN_PASS) {
//       return res.status(401).json({ message: 'Invalid admin credentials.' });
//     }
//     const token = jwt.sign(
//       { id: 'admin', role: 'admin', email: 'admin' },
//       process.env.JWT_SECRET,
//       { expiresIn: '2h' }
//     );
//     res.json({ token, role: 'admin', message: 'Admin login successful.' });
//   } catch (err) {
//     res.status(500).json({ message: 'Server error.' });
//   }
// });

// // ── GET /api/auth/face-descriptor ─────────────────────────────────────────────
// // Returns stored face descriptor for the logged-in user
// router.get('/face-descriptor', verifyToken, async (req, res) => {
//   try {
//     const user = await User.findById(req.user.id).select('faceDescriptor');

//     // DEBUG
//     console.log('Fetching face descriptor for user:', req.user.id);
//     console.log('Descriptor found:', user?.faceDescriptor ? `length ${user.faceDescriptor.length}` : 'NULL');

//     if (!user || !user.faceDescriptor || user.faceDescriptor.length === 0) {
//       return res.status(404).json({ message: 'No face data found. Please re-register.' });
//     }

//     res.json({ faceDescriptor: user.faceDescriptor });
//   } catch (err) {
//     console.error('FACE DESCRIPTOR ERROR:', err.message);
//     res.status(500).json({ message: 'Error fetching face data.' });
//   }
// });

// module.exports = router;
















//////////////////fffffffffffff









const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const User = require('../models/User');
const verifyToken = require('../middleware/authMiddleware');

const otpStore = {};

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
  tls: { rejectUnauthorized: false }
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
    console.error('LOGIN ERROR:', err.message);
    res.status(500).json({ message: 'Server error.', error: err.message });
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