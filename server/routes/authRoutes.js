const express = require('express');
const router = express.Router();
const { 
  registerUser, 
  loginUser, 
  logoutUser,
  getUserProfile, 
  updateUserProfile, 
  googleLogin, 
  getActiveDoctors, 
  getActivePatients,
  registerWalkInPatient,
  uploadProfilePhoto,
  deleteProfilePhoto
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const { forgotPassword, resetPassword } = require('../controllers/passwordResetController');
const { rateLimit } = require('../middleware/rateLimitMiddleware');
const { getGoogleClientId } = require('../config/googleAuth');
const { avatarUpload } = require('../middleware/uploadMiddleware');

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 100 });

router.post('/register', authLimiter, registerUser);
router.post('/login', authLimiter, loginUser);
router.post('/logout', protect, logoutUser);
router.get('/api/auth/google-config', (req, res) => {
  res.set('Cache-Control', 'no-store').json({ clientId: getGoogleClientId() });
});
router.post('/google-auth', authLimiter, googleLogin);
router.post('/google-login', authLimiter, googleLogin);
router.post('/forgot-password', rateLimit({ max: 10 }), forgotPassword);
router.post('/reset-password', rateLimit({ max: 30 }), resetPassword);
router.get('/profile', protect, getUserProfile);
router.put('/profile', protect, updateUserProfile);
router.post('/profile/photo', protect, avatarUpload.single('photo'), uploadProfilePhoto);
router.delete('/profile/photo', protect, deleteProfilePhoto);
router.get('/profile/doctors', protect, getActiveDoctors);
router.get('/profile/patients', protect, getActivePatients);
router.post('/profile/patients/register', protect, registerWalkInPatient);

module.exports = router;
