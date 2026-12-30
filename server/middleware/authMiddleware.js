const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const RevokedToken = require('../models/RevokedToken');

const hashToken = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');

const protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      // Extract token from bearer header
      token = req.headers.authorization.split(' ')[1];
      if (!token || token === 'null' || token === 'undefined') {
        return res.status(401).json({ message: 'Not authorized, invalid token' });
      }

      // Decode and verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      if (decoded.purpose) {
        return res.status(401).json({ message: 'A sign-in token is required.' });
      }

      // Reject revoked/logged-out tokens
      const tokenHash = hashToken(token);
      const revoked = await RevokedToken.exists({ tokenHash });
      if (revoked) {
        return res.status(401).json({ message: 'Session has been logged out. Please sign in again.' });
      }

      // Find user and attach to request
      req.user = await User.findById(decoded.id).select('-password');
      if (!req.user) {
        return res.status(401).json({ message: 'Not authorized, user not found' });
      }
      if ((decoded.sessionVersion ?? 0) !== req.user.sessionVersion) {
        return res.status(401).json({ message: 'Password reset. Please sign in again.' });
      }
      if (req.user.status === 'suspended') {
        return res.status(403).json({ message: 'Account suspended. Contact administration.' });
      }

      // Prevent browser caching of authenticated responses
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');

      req.authToken = token;
      req.authTokenDecoded = decoded;
      return next();
    } catch (error) {
      console.error('Auth Error:', error.message);
      return res.status(401).json({ message: 'Not authorized, token verification failed' });
    }
  }

  if (!token) {
    return res.status(401).json({ message: 'Not authorized, no token provided' });
  }
};

const isAdmin = (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    return next();
  }
  return res.status(403).json({ message: 'Access denied: Administrator privileges required' });
};

const isDoctor = (req, res, next) => {
  if (req.user && req.user.role === 'doctor') {
    return next();
  }
  return res.status(403).json({ message: 'Access denied: Medical practitioner privileges required' });
};

module.exports = { protect, isAdmin, isDoctor };
