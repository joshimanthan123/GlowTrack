const express = require('express');
const router = express.Router();
const {
  getDeveloperDashboard,
  getAllUsers,
  createUserAccount,
  updateUserAccount,
  updateUserStatus,
  updateUserRole,
  resetUserPassword,
  deleteUserAccount,
  getSystemSettings,
  updateSystemSettings,
  getRolePermissions,
  updateRolePermissions,
  getAuditLogs,
  getSystemHealth,
  getApplicationErrors,
  sendDeveloperTestEmail,
  retryDeveloperEmail,
  getClinicOverview
} = require('../controllers/developerController');
const { protect, isDeveloper } = require('../middleware/authMiddleware');

// All Developer routes strictly require authentication + developer role
router.use(protect, isDeveloper);

router.get('/dashboard', getDeveloperDashboard);
router.get('/users', getAllUsers);
router.post('/users', createUserAccount);
router.put('/users/:id', updateUserAccount);
router.put('/users/:id/status', updateUserStatus);
router.put('/users/:id/role', updateUserRole);
router.put('/users/:id/reset-password', resetUserPassword);
router.delete('/users/:id', deleteUserAccount);

router.get('/settings', getSystemSettings);
router.put('/settings', updateSystemSettings);
router.get('/permissions', getRolePermissions);
router.put('/permissions', updateRolePermissions);
router.get('/audit-logs', getAuditLogs);
router.get('/system-health', getSystemHealth);
router.get('/errors', getApplicationErrors);
router.post('/email/test', sendDeveloperTestEmail);
router.post('/email/retry/:logId', retryDeveloperEmail);
router.get('/clinic-overview', getClinicOverview);

module.exports = router;
