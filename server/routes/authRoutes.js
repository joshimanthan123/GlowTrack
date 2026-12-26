const express = require('express');
const router = express.Router();
const { 
  registerUser, 
  loginUser, 
  forgotPassword, 
  getUserProfile, 
  updateUserProfile, 
  googleAuth, 
  googleLogin, 
  getActiveDoctors, 
  getActivePatients,
  registerWalkInPatient,
  rechargeWallet
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

router.post('/register', registerUser);
router.post('/login', loginUser);
router.post('/google-auth', googleAuth);
router.post('/google-login', googleLogin);
router.post('/forgot-password', forgotPassword);
router.get('/profile', protect, getUserProfile);
router.put('/profile', protect, updateUserProfile);
router.post('/profile/wallet/recharge', protect, rechargeWallet);
router.get('/profile/doctors', protect, getActiveDoctors);
router.get('/profile/patients', protect, getActivePatients);
router.post('/profile/patients/register', protect, registerWalkInPatient);

module.exports = router;
