const fs = require('fs');
const crypto = require('crypto');
const User = require('../models/User');
const RevokedToken = require('../models/RevokedToken');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getGoogleClientId, verifyGoogleToken } = require('../config/googleAuth');
const { sendEmail } = require('../services/emailService');
const emailTemplates = require('../utils/emailTemplates');
const {
  validateImageMagicBytes,
  uploadToCloudOrLocal,
  deleteFromCloudOrLocal
} = require('../middleware/uploadMiddleware');

// Helper function to generate JWT
const generateToken = ({ id, sessionVersion }) => {
  return jwt.sign({ id, sessionVersion }, process.env.JWT_SECRET, {
    expiresIn: '30d',
    jwtid: crypto.randomUUID()
  });
};

const sendWelcome = user => {
  const tpl = emailTemplates.welcomePatient({ patientName: user.name, email: user.email });
  sendEmail({
    ...tpl,
    to: user.email,
    eventKey: 'welcome_' + user.id,
    metadata: { userId: user.id, role: user.role }
  }).catch(err => console.error('Welcome email error:', err.message));
};

// @desc    Register a new user
// @route   POST /register
// @access  Public
const registerUser = async (req, res) => {
  try {
    const { name, email, password, mobileNumber, role, age, gender, skinType, skinGoals, skinConcerns, allergies } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Please add all required fields' });
    }

    // Check if user exists
    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({ message: 'User already exists' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    if (role === 'pharmacist') {
      return res.status(403).json({
        message: 'Public pharmacist registration is disabled. Pharmacist accounts are created by Clinic Administration.'
      });
    }

    // Determine status (Doctors require admin approval)
    const userRole = ['doctor', 'admin'].includes(role) ? role : 'patient';
    const status = userRole === 'doctor' ? 'pending' : 'active';

    // Create user
    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      mobileNumber: mobileNumber || '',
      role: userRole,
      status,
      age: age ? Number(age) : undefined,
      gender,
      skinType: skinType || 'Normal',
      skinGoals: skinGoals || [],
      skinConcerns: skinConcerns || [],
      allergies: allergies || []
    });

    if (user) {
      sendWelcome(user);

      res.status(201).json({
        _id: user.id,
        name: user.name,
        email: user.email,
        mobileNumber: user.mobileNumber,
        role: user.role,
        status: user.status,
        skinType: user.skinType,
        skinGoals: user.skinGoals,
        profileImage: user.profileImage || '',
        walletBalance: user.walletBalance,
        token: generateToken(user)
      });
    } else {
      res.status(400).json({ message: 'Invalid user data' });
    }
  } catch (error) {
    console.error('Register Error:', error.message);
    res.status(500).json({ message: 'Server error during registration' });
  }
};

// @desc    Authenticate a user
// @route   POST /login
// @access  Public
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
      return res.status(400).json({ message: 'Please add email and password' });
    }

    // Check for user email
    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user?.password || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: 'Incorrect email or password.' });
    }

    // Check if account is suspended or pending
    if (user.status === 'suspended') {
      return res.status(403).json({ message: 'Your account has been suspended. Please contact administration.' });
    }
    if (user.status === 'pending') {
      return res.status(403).json({ message: 'Your account is pending verification. Please wait for Admin approval.' });
    }

    res.json({
      _id: user.id,
      name: user.name,
      email: user.email,
      mobileNumber: user.mobileNumber,
      role: user.role,
      status: user.status,
      mustChangePassword: Boolean(user.mustChangePassword),
      skinType: user.skinType,
      skinGoals: user.skinGoals,
      profileImage: user.profileImage || '',
      walletBalance: user.walletBalance,
      token: generateToken(user)
    });
  } catch (error) {
    console.error('Login Error:', error.message);
    res.status(500).json({ message: 'Server error during login' });
  }
};

// @desc    Get user profile data
// @route   GET /profile
// @access  Private
const getUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json(user);
  } catch (error) {
    console.error('Get Profile Error:', error.message);
    res.status(500).json({ message: 'Server error fetching profile' });
  }
};

// @desc    Update user profile data
// @route   PUT /profile
// @access  Private
const updateUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    user.name = req.body.name || user.name;
    user.mobileNumber = req.body.mobileNumber || user.mobileNumber;
    user.age = req.body.age ? Number(req.body.age) : user.age;
    user.gender = req.body.gender || user.gender;
    user.skinType = req.body.skinType || user.skinType;
    user.skinGoals = req.body.skinGoals || user.skinGoals;
    user.skinConcerns = req.body.skinConcerns || user.skinConcerns;
    user.allergies = req.body.allergies || user.allergies;

    if (req.body.emailPreferences && typeof req.body.emailPreferences === 'object') {
      const currentPrefs = user.emailPreferences || {};
      user.emailPreferences = {
        enabled: req.body.emailPreferences.enabled !== undefined ? Boolean(req.body.emailPreferences.enabled) : currentPrefs.enabled !== false,
        appointments: req.body.emailPreferences.appointments !== undefined ? Boolean(req.body.emailPreferences.appointments) : currentPrefs.appointments !== false,
        orders: req.body.emailPreferences.orders !== undefined ? Boolean(req.body.emailPreferences.orders) : currentPrefs.orders !== false,
        prescriptions: req.body.emailPreferences.prescriptions !== undefined ? Boolean(req.body.emailPreferences.prescriptions) : currentPrefs.prescriptions !== false
      };
    }

    if (req.body.password) {
      if (String(req.body.password).length < 6) {
        return res.status(400).json({ message: 'Password must be at least 6 characters' });
      }
      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(req.body.password, salt);
      user.mustChangePassword = false;
    }

    const updatedUser = await user.save();

    res.json({
      _id: updatedUser.id,
      name: updatedUser.name,
      email: updatedUser.email,
      mobileNumber: updatedUser.mobileNumber,
      role: updatedUser.role,
      mustChangePassword: Boolean(updatedUser.mustChangePassword),
      age: updatedUser.age,
      gender: updatedUser.gender,
      skinType: updatedUser.skinType,
      skinGoals: updatedUser.skinGoals,
      skinConcerns: updatedUser.skinConcerns,
      allergies: updatedUser.allergies,
      profileImage: updatedUser.profileImage || '',
      walletBalance: updatedUser.walletBalance,
      emailPreferences: updatedUser.emailPreferences
    });
  } catch (error) {
    console.error('Update Profile Error:', error.message);
    res.status(500).json({ message: 'Server error updating profile' });
  }
};

// @desc    Get active doctors list for patients
// @route   GET /profile/doctors
// @access  Private (Authenticated)
const getActiveDoctors = async (req, res) => {
  try {
    const doctors = await User.find({ role: 'doctor', status: 'active' })
      .select('name email mobileNumber skinConcerns allergies status');
    res.json(doctors);
  } catch (error) {
    res.status(500).json({ message: 'Server error fetching doctors' });
  }
};

// @desc    Get active patients list for doctors
// @route   GET /profile/patients
// @access  Private (Authenticated)
const getActivePatients = async (req, res) => {
  try {
    if (!['admin', 'doctor', 'receptionist'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Not authorized to view patients' });
    }
    const selectFields =
      req.user.role === 'receptionist'
        ? 'name email mobileNumber age gender status'
        : 'name email mobileNumber age gender skinType skinGoals skinConcerns allergies status';
    const patients = await User.find({ role: 'patient' }).select(selectFields).sort({ createdAt: -1 });
    res.json(patients);
  } catch (error) {
    res.status(500).json({ message: 'Server error fetching patients' });
  }
};

// @desc    Front-desk walk-in patient registration (Admin or Receptionist)
// @route   POST /profile/patients/register
// @access  Private (Admin, Receptionist)
const registerWalkInPatient = async (req, res) => {
  try {
    if (!['admin', 'receptionist'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Only admin or receptionist can register walk-in patients' });
    }
    const { name, email, password, mobileNumber = '', age, gender } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and temporary password are required' });
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    const exists = await User.findOne({ email: normalizedEmail });
    if (exists) {
      return res.status(400).json({ message: 'A user with this email already exists' });
    }
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(String(password), salt);

    const patient = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      password: hashedPassword,
      mobileNumber: String(mobileNumber).trim(),
      role: 'patient',
      status: 'active',
      age: age ? Number(age) : undefined,
      gender
    });

    res.status(201).json({
      _id: patient._id,
      name: patient.name,
      email: patient.email,
      mobileNumber: patient.mobileNumber,
      age: patient.age,
      gender: patient.gender,
      status: patient.status
    });
  } catch (error) {
    console.error('Walk-in Register Error:', error.message);
    res.status(500).json({ message: 'Server error registering walk-in patient' });
  }
};


// Both Google buttons and One Tap submit a Google-signed ID token.
const googleLogin = async (req, res) => {
  const { idToken, role = 'patient' } = req.body;
  if (typeof idToken !== 'string' || !idToken || idToken.length > 16384 ||
      !['patient', 'doctor', 'admin', 'pharmacist'].includes(role)) {
    return res.status(400).json({ message: 'A Google credential and a valid portal are required.' });
  }
  if (!getGoogleClientId()) {
    return res.status(503).json({ message: 'Google sign-in is unavailable.' });
  }

  try {
    const payload = await verifyGoogleToken(idToken);
    if (payload?.email_verified !== true || typeof payload.email !== 'string' ||
        typeof payload.sub !== 'string' || !payload.sub) {
      return res.status(401).json({ message: 'Google could not verify this sign-in. Please try again.' });
    }

    const { sub: googleId, name, picture, hd } = payload;
    const email = payload.email.trim().toLowerCase();
    const conflict = () => res.status(409).json({
      message: 'This Google identity and email do not match the linked account. Contact the clinic for help.'
    });
    // Google's subject is stable even when a Google Workspace address changes.
    let user = await User.findOne({ provider: 'google', googleId });
    if (user && user.email !== email) return conflict();
    if (!user) user = await User.findOne({ email });

    let created = false;
    if (!user && role === 'patient') {
      try {
        user = await User.create({
          name: name || email.split('@')[0],
          email,
          googleId,
          provider: 'google',
          role: 'patient',
          profileImage: picture || '',
          isVerified: true
        });
        created = true;
        sendWelcome(user);
      } catch (error) {
        // Concurrent callbacks for the same sign-in must share one account.
        if (error.code !== 11000) throw error;
        user = await User.findOne({ email, googleId, provider: 'google' });
        if (!user) return conflict();
      }
    }

    if (!user || user.role !== role) {
      return res.status(403).json({ message: 'Use the sign-in page for your registered role. Only patient accounts can be created with Google.' });
    }
    if (user.status !== 'active' || (user.role === 'doctor' && !user.isApproved)) {
      return res.status(403).json({ message: 'Your account is suspended or awaiting approval. Please contact the clinic.' });
    }

    if (user.googleId !== googleId || user.provider !== 'google') {
      const legacy = user.provider === 'local' && user.googleId?.startsWith('google_');
      if (user.googleId && !legacy && user.googleId !== googleId) return conflict();
      // Only Gmail and Google-hosted Workspace addresses prove current mailbox ownership.
      if (!email.endsWith('@gmail.com') && !hd) {
        return res.status(403).json({ message: 'Sign in with your existing email and password. This address cannot be linked automatically.' });
      }
      const link = { googleId, provider: 'google', isVerified: true };
      if (picture && !user.profileImage) link.profileImage = picture;
      user = await User.findOneAndUpdate({
        _id: user._id, email, role, status: 'active',
        googleId: { $in: [user.googleId, googleId, null] }
      }, { $set: link }, { new: true });
      if (!user) return conflict();
    }

    return res.status(created ? 201 : 200).json({
      _id: user.id,
      name: user.name,
      email: user.email,
      mobileNumber: user.mobileNumber || '',
      role: user.role,
      status: user.status,
      provider: user.provider,
      skinType: user.skinType,
      skinGoals: user.skinGoals,
      profileImage: user.profileImage,
      isApproved: user.isApproved,
      isVerified: user.isVerified,
      mustChangePassword: Boolean(user.mustChangePassword),
      walletBalance: user.walletBalance,
      token: generateToken(user)
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'This Google account is already linked.' });
    }
    console.error('Google login error:', error.name);
    return res.status(500).json({ message: 'Could not complete Google sign-in. Please try again.' });
  }
};

// @desc    Recharge user wallet balance
// @route   POST /profile/wallet/recharge
// @access  Private
const rechargeWallet = async (req, res) => {
  try {
    const { amount } = req.body;
    if (amount === undefined || isNaN(amount) || Number(amount) <= 0) {
      return res.status(400).json({ message: 'Please enter a valid positive amount' });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    user.walletBalance = Number((user.walletBalance + Number(amount)).toFixed(2));
    await user.save();

    res.json({
      message: `Successfully recharged wallet with ₹${Number(amount).toFixed(2)}`,
      walletBalance: user.walletBalance
    });
  } catch (error) {
    console.error('Recharge Wallet Error:', error.message);
    res.status(500).json({ message: 'Server error during wallet recharge' });
  }
};

const safeUnlinkTemp = (filePath) => {
  if (filePath && fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch {
      // ignore
    }
  }
};

const handleUserPhotoUpload = async (targetUserId, req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'Please select an image file (JPG, PNG, or WebP)' });
  }

  if (!validateImageMagicBytes(req.file.path)) {
    safeUnlinkTemp(req.file.path);
    return res.status(400).json({ message: 'Invalid image file content. Only valid JPG, PNG, and WebP images are allowed.' });
  }

  const user = await User.findById(targetUserId);
  if (!user) {
    safeUnlinkTemp(req.file.path);
    return res.status(404).json({ message: 'User not found' });
  }

  const oldPublicId = user.profileImagePublicId;
  const uploadResult = await uploadToCloudOrLocal(req.file, req);

  if (!uploadResult.url) {
    return res.status(500).json({ message: 'Failed to store profile photo' });
  }

  user.profileImage = uploadResult.url;
  user.profileImagePublicId = uploadResult.publicId || '';
  await user.save();

  if (oldPublicId && oldPublicId !== user.profileImagePublicId) {
    await deleteFromCloudOrLocal(oldPublicId);
  }

  res.json({
    message: 'Profile photo updated successfully',
    profileImage: user.profileImage,
    profileImagePublicId: user.profileImagePublicId
  });
};

const handleUserPhotoDelete = async (targetUserId, res) => {
  const user = await User.findById(targetUserId);
  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }

  if (user.profileImagePublicId) {
    await deleteFromCloudOrLocal(user.profileImagePublicId);
  }

  user.profileImage = '';
  user.profileImagePublicId = '';
  await user.save();

  res.json({
    message: 'Profile photo removed successfully',
    profileImage: '',
    profileImagePublicId: ''
  });
};

// @desc    Upload or replace current user's profile photo
// @route   POST /profile/photo
// @access  Private
const uploadProfilePhoto = async (req, res) => {
  try {
    await handleUserPhotoUpload(req.user.id, req, res);
  } catch (error) {
    safeUnlinkTemp(req.file?.path);
    console.error('Upload Profile Photo Error:', error.message);
    res.status(500).json({ message: 'Server error uploading profile photo' });
  }
};

// @desc    Delete current user's profile photo
// @route   DELETE /profile/photo
// @access  Private
const deleteProfilePhoto = async (req, res) => {
  try {
    await handleUserPhotoDelete(req.user.id, res);
  } catch (error) {
    console.error('Delete Profile Photo Error:', error.message);
    res.status(500).json({ message: 'Server error removing profile photo' });
  }
};

// @desc    Admin updates a user's profile photo
// @route   PUT /admin/users/:id/photo
// @access  Private (Admin only)
const adminUpdateUserPhoto = async (req, res) => {
  try {
    await handleUserPhotoUpload(req.params.id, req, res);
  } catch (error) {
    safeUnlinkTemp(req.file?.path);
    console.error('Admin Update User Photo Error:', error.message);
    res.status(500).json({ message: 'Server error updating user profile photo' });
  }
};

// @desc    Admin deletes a user's profile photo
// @route   DELETE /admin/users/:id/photo
// @access  Private (Admin only)
const adminDeleteUserPhoto = async (req, res) => {
  try {
    await handleUserPhotoDelete(req.params.id, res);
  } catch (error) {
    console.error('Admin Delete User Photo Error:', error.message);
    res.status(500).json({ message: 'Server error deleting user profile photo' });
  }
};

// @desc    Logout user and revoke current JWT session
// @route   POST /logout
// @access  Private
const logoutUser = async (req, res) => {
  try {
    const token = req.authToken;
    const decoded = req.authTokenDecoded;
    if (token) {
      const tokenHash = crypto.createHash('sha256').update(String(token)).digest('hex');
      const expiresAt = decoded?.exp
        ? new Date(decoded.exp * 1000)
        : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

      await RevokedToken.updateOne(
        { tokenHash },
        { $setOnInsert: { tokenHash, userId: req.user._id, expiresAt } },
        { upsert: true }
      );
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout Error:', error.message);
    res.status(500).json({ message: 'Server error during logout' });
  }
};

module.exports = {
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
  deleteProfilePhoto,
  adminUpdateUserPhoto,
  adminDeleteUserPhoto
};
