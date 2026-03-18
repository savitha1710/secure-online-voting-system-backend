const express = require("express");
const router = express.Router();
const Candidate = require("../models/Candidate");

// Get all candidates
router.get("/", async (req, res) => {
  try {
    const candidates = await Candidate.find();
    res.json(candidates);
  } catch (err) {
    res.status(500).send("Error fetching candidates");
  }
});

module.exports = router;