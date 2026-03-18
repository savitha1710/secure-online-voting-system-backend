const express = require("express");
const router = express.Router();
// const authMiddleware = require("../middleware/authMiddleware");
const User = require("../models/User");

// Check voting status
router.get("/", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    res.json({ voted: user.votedStatus });
  } catch (err) {
    res.status(500).send("Error fetching status");
  }
});

module.exports = router;