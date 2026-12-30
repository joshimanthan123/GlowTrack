const buckets = new Map();

/**
 * Lightweight in-memory rate limiter for sensitive auth endpoints.
 */
const rateLimit = ({ windowMs = 15 * 60 * 1000, max = 60, message = 'Too many requests, please try again later.' } = {}) => {
  return (req, res, next) => {
    if (process.env.NODE_ENV === 'test') return next();
    const key = `${req.ip || 'unknown'}:${req.path}`;
    const now = Date.now();
    let entry = buckets.get(key);
    if (!entry || now > entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs };
      buckets.set(key, entry);
    }
    entry.count += 1;
    if (entry.count > max) {
      return res.status(429).json({ message });
    }
    return next();
  };
};

module.exports = { rateLimit };
