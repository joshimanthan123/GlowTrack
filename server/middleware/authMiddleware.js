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
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'supersecretglowtracktokenkey123!');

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

const isReceptionist = (req, res, next) => {
  if (req.user && ['receptionist', 'developer'].includes(req.user.role)) {
    return next();
  }
  return res.status(403).json({ message: 'Access denied: Receptionist privileges required' });
};

const isDeveloper = (req, res, next) => {
  if (req.user && req.user.role === 'developer') {
    return next();
  }
  return res.status(403).json({ message: 'Access denied: Developer privileges required' });
};

const isDoctor = (req, res, next) => {
  if (req.user && req.user.role === 'doctor') {
    return next();
  }
  return res.status(403).json({ message: 'Access denied: Medical practitioner privileges required' });
};

module.exports = { protect, isReceptionist, isDeveloper, isDoctor };
