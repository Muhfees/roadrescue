const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { authenticate, JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

// Register new user (traveler, provider, admin)
router.post('/register', async (req, res) => {
  try {
    const { email, password, role = 'traveler', displayName, phone } = req.body;
    if (!email || !password) {
      return res.status(400).json({ code: 'BAD_REQUEST', message: 'Email and password are required' });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ code: 'CONFLICT', message: 'Email is already registered' });
    }

    const user = new User({
      email,
      passwordHash: password,
      role,
      displayName,
      phone
    });

    await user.save();

    const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });

    res.status(201).json({
      user: {
        id: user._id,
        email: user.email,
        role: user.role,
        displayName: user.displayName
      },
      token
    });
  } catch (err) {
    res.status(500).json({ code: 'INTERNAL_ERROR', message: err.message });
  }
});

// Login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ code: 'UNAUTHORIZED', message: 'Invalid credentials' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ code: 'UNAUTHORIZED', message: 'Invalid credentials' });
    }

    const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });

    res.status(200).json({
      user: {
        id: user._id,
        email: user.email,
        role: user.role,
        displayName: user.displayName
      },
      token
    });
  } catch (err) {
    res.status(500).json({ code: 'INTERNAL_ERROR', message: err.message });
  }
});

// Get current user profile
router.get('/me', authenticate, (req, res) => {
  res.status(200).json({ user: req.user });
});

module.exports = router;
