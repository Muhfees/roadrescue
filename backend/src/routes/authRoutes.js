const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { authenticate, JWT_SECRET } = require('../middleware/auth');

const router = express.Router();
const expiresIn = 7 * 24 * 60 * 60;

function session(user) {
  const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn });
  return {
    user: { id: user._id, email: user.email, role: user.role, displayName: user.displayName },
    token, accessToken: token, tokenType: 'Bearer', expiresIn
  };
}

router.post('/register', async (req, res) => {
  const { password, role = 'traveler', displayName, phone } = req.body;
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || typeof password !== 'string' ||
      password.length < 12 || password.length > 128 || Buffer.byteLength(password) > 72 ||
      !['traveler', 'provider'].includes(role)) {
    return res.status(400).json({ code: 'BAD_REQUEST', message: 'Use a valid email, a traveler or provider role, and a password of at least 12 characters (up to 72 UTF-8 bytes).' });
  }
  try {
    const user = await User.create({ email, passwordHash: password, role, displayName, phone });
    return res.status(201).json(session(user));
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ code: 'CONFLICT', message: 'Email is already registered' });
    return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Could not register this account.' });
  }
});

router.post('/login', async (req, res) => {
  const { password } = req.body;
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  try {
    const user = email && typeof password === 'string' && await User.findOne({ email });
    if (!user || !await user.comparePassword(password)) {
      return res.status(401).json({ code: 'UNAUTHORIZED', message: 'Invalid credentials' });
    }
    if (user.accountStatus === 'suspended') {
      return res.status(403).json({ code: 'FORBIDDEN', message: 'Account is suspended' });
    }
    return res.status(200).json(session(user));
  } catch {
    return res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Could not sign in.' });
  }
});

router.get('/me', authenticate, (req, res) => res.json({ user: req.user }));
module.exports = router;
