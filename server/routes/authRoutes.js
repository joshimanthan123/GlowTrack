const express = require('express');
const router = express.Router();
const { 
  registerUser, 
  loginUser, 
  logoutUser,
  forgotPassword, 
  getUserProfile, 
  updateUserProfile, 
  googleAuth, 
  googleLogin, 
  getActiveDoctors, 
  getActivePatients,
  registerWalkInPatient,
  rechargeWallet,
  uploadProfilePhoto,
  deleteProfilePhoto
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const { rateLimit } = require('../middleware/rateLimitMiddleware');
const { avatarUpload } = require('../middleware/uploadMiddleware');

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 100 });

router.post('/register', authLimiter, registerUser);
router.post('/login', authLimiter, loginUser);
router.post('/logout', protect, logoutUser);
router.post('/google-auth', authLimiter, googleAuth);
router.post('/google-login', authLimiter, googleLogin);
router.post('/forgot-password', authLimiter, forgotPassword);
router.get('/profile', protect, getUserProfile);
router.put('/profile', protect, updateUserProfile);
router.post('/profile/photo', protect, avatarUpload.single('photo'), uploadProfilePhoto);
router.delete('/profile/photo', protect, deleteProfilePhoto);
router.post('/profile/wallet/recharge', protect, rechargeWallet);
router.get('/profile/doctors', protect, getActiveDoctors);
router.get('/profile/patients', protect, getActivePatients);
router.post('/profile/patients/register', protect, registerWalkInPatient);

module.exports = router;
