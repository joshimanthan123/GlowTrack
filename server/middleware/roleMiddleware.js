/**
 * Role-Based Access Control (RBAC) middleware.
 * Restricts access to routes based on user role.
 * 
 * @param {...string} roles Allowed roles for the endpoint (e.g. 'admin', 'doctor', 'patient')
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Not authorized, login required' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ 
        message: `Access Denied: Restrictive role validation failed. Authorized roles: [${roles.join(', ')}]` 
      });
    }

    next();
  };
};

module.exports = { authorize };
