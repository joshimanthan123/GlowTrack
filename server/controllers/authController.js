const fs = require('fs');
const crypto = require('crypto');
const User = require('../models/User');
const RevokedToken = require('../models/RevokedToken');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { verifyGoogleToken } = require('../config/googleAuth');
const { sendEmail } = require('../services/emailService');
const emailTemplates = require('../utils/emailTemplates');
const {
  validateImageMagicBytes,
  uploadToCloudOrLocal,
  deleteFromCloudOrLocal
} = require('../middleware/uploadMiddleware');
const { recordAuditLog } = require('../utils/systemInit');

// Helper function to generate JWT
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET || 'supersecretglowtracktokenkey123!', {
    expiresIn: '30d'
  });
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

    if (['developer', 'admin', 'receptionist', 'pharmacist'].includes(role)) {
      return res.status(403).json({
        message: 'Public registration for staff or developer roles is disabled.'
      });
    }

    // Determine status (Doctors require approval)
    const userRole = role === 'doctor' ? 'doctor' : 'patient';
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
      if (user.email) {
        const tpl = emailTemplates.welcomePatient({ patientName: user.name, email: user.email });
        sendEmail({
          to: user.email,
          subject: tpl.subject,
          html: tpl.html,
          text: tpl.text,
          template: tpl.template,
          eventKey: `welcome_${user._id}`,
          metadata: { userId: user._id.toString(), role: user.role }
        }).catch((err) => console.error('Welcome email error:', err.message));
      }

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
        token: generateToken(user.id)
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

    if (!email || !password) {
      return res.status(400).json({ message: 'Please add email and password' });
    }

    // Check for user email
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Check if account is suspended or pending
    if (user.status === 'suspended') {
      return res.status(403).json({ message: 'Your account has been suspended. Please contact administration.' });
    }
    if (user.status === 'pending') {
      return res.status(403).json({ message: 'Your account is pending verification. Please wait for clinic approval.' });
    }

    // Verify password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    if (user.role === 'developer') {
      await recordAuditLog({
        req,
        actor: user,
        action: 'DEVELOPER_LOGIN',
        targetType: 'Auth',
        targetId: user._id.toString(),
        details: 'Developer authenticated via login endpoint.',
        severity: 'info'
      });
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
      token: generateToken(user.id)
    });
  } catch (error) {
    console.error('Login Error:', error.message);
    res.status(500).json({ message: 'Server error during login' });
  }
};

// @desc    Mock Forgot Password
// @route   POST /forgot-password
// @access  Public
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: 'Email is required' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ message: 'No account found with this email' });
    }

    const resetToken = jwt.sign(
      { id: user._id, purpose: 'password_reset' },
      process.env.JWT_SECRET || 'supersecretglowtracktokenkey123!',
      { expiresIn: '30m' }
    );
    const clientUrl = process.env.CLIENT_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:5173';
    const resetUrl = `${clientUrl}/reset-password?token=${resetToken}`;
    const tpl = emailTemplates.passwordReset({
      name: user.name,
      resetUrl,
      expiresInMinutes: 30
    });

    const emailResult = await sendEmail({
      to: user.email,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
      template: tpl.template,
      bypassSettings: true,
      metadata: { userId: user._id.toString() }
    });

    res.json({
      message: emailResult.sent
        ? 'Password reset instructions have been sent to your email.'
        : 'Simulated: Password reset link has been sent to your email.',
      emailSent: Boolean(emailResult.sent)
    });
  } catch (error) {
    console.error('Forgot Password Error:', error.message);
    res.status(500).json({ message: 'Server error during password reset request' });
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
      if (req.body.currentPassword !== undefined) {
        const isCurrentMatch = await bcrypt.compare(String(req.body.currentPassword), user.password || '');
        if (!isCurrentMatch) {
          return res.status(400).json({ message: 'Current password is incorrect' });
        }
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

// @desc    Register or Login with Google Identity
// @route   POST /google-auth
// @access  Public
const googleAuth = async (req, res) => {
  try {
    const { name, email, googleId, role, mobileNumber, skinType, specialization, licenseNumber } = req.body;

    if (!email || !googleId) {
      return res.status(400).json({ message: 'Google Auth requires email and googleId' });
    }

    // Find if user already exists
    let user = await User.findOne({ email });

    if (user) {
      // If user exists, check status
      if (user.status === 'suspended') {
        return res.status(403).json({ message: 'Your account has been suspended. Please contact administration.' });
      }
      if (user.status === 'pending') {
        return res.status(403).json({ message: 'Your account is pending verification. Please wait for Admin approval.' });
      }

      // If googleId is not linked, link it now
      if (!user.googleId) {
        user.googleId = googleId;
        await user.save();
      }

      return res.json({
        _id: user.id,
        name: user.name,
        email: user.email,
        mobileNumber: user.mobileNumber,
        role: user.role,
        status: user.status,
        skinType: user.skinType,
        walletBalance: user.walletBalance,
        token: generateToken(user.id)
      });
    }

    // User does not exist, so register them! (Only patient or doctor allowed publicly)
    const userRole = role === 'doctor' ? 'doctor' : 'patient';
    const status = userRole === 'doctor' ? 'pending' : 'active';

    // Generate a secure random password for Google-authenticated users
    const randomPassword = Math.random().toString(36).slice(-10) + 'A1!';
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(randomPassword, salt);

    // Create user
    user = await User.create({
      name: name || email.split('@')[0],
      email,
      password: hashedPassword,
      mobileNumber: mobileNumber || '',
      role: userRole,
      status,
      googleId,
      skinType: skinType || 'Normal',
      skinGoals: [],
      skinConcerns: userRole === 'doctor' ? [specialization || 'Dermatologist'] : [],
      allergies: userRole === 'doctor' ? [licenseNumber || 'LIC-GOOGLE-TEMP'] : []
    });

    if (user) {
      if (user.email) {
        const tpl = emailTemplates.welcomePatient({ patientName: user.name, email: user.email });
        sendEmail({
          to: user.email,
          subject: tpl.subject,
          html: tpl.html,
          text: tpl.text,
          template: tpl.template,
          eventKey: `welcome_${user._id}`,
          metadata: { userId: user._id.toString(), role: user.role }
        }).catch((err) => console.error('Welcome email error:', err.message));
      }

      res.status(201).json({
        _id: user.id,
        name: user.name,
        email: user.email,
        mobileNumber: user.mobileNumber,
        role: user.role,
        status: user.status,
        skinType: user.skinType,
        walletBalance: user.walletBalance,
        token: generateToken(user.id)
      });
    } else {
      res.status(400).json({ message: 'Invalid user data during Google Auth' });
    }

  } catch (error) {
    console.error('Google Auth Error:', error.message);
    res.status(500).json({ message: 'Server error during Google Authentication' });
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
    if (!['receptionist', 'doctor', 'developer'].includes(req.user.role)) {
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

// @desc    Front-desk walk-in patient registration (Receptionist or Developer)
// @route   POST /profile/patients/register
// @access  Private (Receptionist, Developer)
const registerWalkInPatient = async (req, res) => {
  try {
    if (!['receptionist', 'developer'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Only receptionist or developer can register walk-in patients' });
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


// @desc    Register or Login with Verified Google ID Token
// @route   POST /google-login
// @access  Public
const googleLogin = async (req, res) => {
  try {
    const { idToken, role: targetRole = 'patient' } = req.body;

    if (!idToken) {
      return res.status(400).json({ message: 'Google ID Token is required' });
    }

    // Verify token with Google's API
    const payload = await verifyGoogleToken(idToken);
    if (!payload) {
      return res.status(400).json({ message: 'Invalid ID Token payload' });
    }

    const { sub: googleId, email, name, picture, email_verified } = payload;

    // Search for existing user
    let user = await User.findOne({ email });

    if (user) {
      // Existing User Logic
      
      // If user exists, enforce targeted role validations
      if (targetRole === 'patient' && user.role !== 'patient') {
        return res.status(403).json({ message: 'This email is registered as clinic staff. Please use the Doctor or Receptionist login portal.' });
      }

      if (targetRole === 'doctor' && user.role !== 'doctor') {
        return res.status(404).json({ message: 'Doctor account not found.' });
      }

      if (targetRole === 'receptionist' && user.role !== 'receptionist') {
        return res.status(403).json({ message: 'Access Denied.' });
      }

      if (targetRole === 'developer') {
        return res.status(403).json({ message: 'Access Denied.' });
      }

      if (targetRole === 'pharmacist' && user.role !== 'pharmacist') {
        return res.status(403).json({ message: 'Access Denied: Pharmacist account required.' });
      }

      // Check status checks
      if (user.status === 'suspended') {
        return res.status(403).json({ message: 'Your account has been suspended. Please contact administration.' });
      }

      if (user.role === 'doctor') {
        // Double check approval
        if (!user.isApproved || user.status === 'pending') {
          return res.status(403).json({ message: 'Your account is awaiting admin approval.' });
        }
      }

      // Update provider to google if it was local, link googleId if missing
      let needsSave = false;
      if (user.provider !== 'google') {
        user.provider = 'google';
        needsSave = true;
      }
      if (!user.googleId) {
        user.googleId = googleId;
        needsSave = true;
      }
      if (picture && !user.profileImage) {
        user.profileImage = picture;
        needsSave = true;
      }
      if (!user.isVerified && email_verified) {
        user.isVerified = true;
        needsSave = true;
      }
      if (needsSave) {
        await user.save();
      }

      return res.json({
        _id: user.id,
        name: user.name,
        email: user.email,
        mobileNumber: user.mobileNumber || '',
        role: user.role,
        status: user.status,
        provider: user.provider,
        profileImage: user.profileImage,
        isApproved: user.isApproved,
        isVerified: user.isVerified,
        walletBalance: user.walletBalance,
        token: generateToken(user.id)
      });

    } else {
      // User does not exist in collection
      if (targetRole === 'doctor') {
        return res.status(404).json({ message: 'Doctor account not found.' });
      }

      if (targetRole === 'receptionist' || targetRole === 'developer') {
        return res.status(403).json({ message: 'Access Denied.' });
      }

      if (targetRole === 'pharmacist') {
        return res.status(403).json({ message: 'Access Denied: Pharmacist account not found. Please contact System Administration.' });
      }

      // Automatically create Patient account
      // Create user with nullable password
      const newPatient = await User.create({
        name: name || email.split('@')[0],
        email,
        googleId,
        provider: 'google',
        role: 'patient',
        profileImage: picture || '',
        isApproved: true,
        isVerified: email_verified || true,
        status: 'active'
      });

      return res.status(201).json({
        _id: newPatient.id,
        name: newPatient.name,
        email: newPatient.email,
        mobileNumber: '',
        role: newPatient.role,
        status: newPatient.status,
        provider: newPatient.provider,
        profileImage: newPatient.profileImage,
        isApproved: newPatient.isApproved,
        isVerified: newPatient.isVerified,
        walletBalance: newPatient.walletBalance,
        token: generateToken(newPatient.id)
      });
    }

  } catch (error) {
    console.error('Google login error:', error.message);
    return res.status(500).json({ message: error.message || 'Server error during Google Authentication' });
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
  forgotPassword,
  getUserProfile,
  updateUserProfile,
  googleAuth,
  googleLogin,
  getActiveDoctors,
  getActivePatients,
  registerWalkInPatient,
  uploadProfilePhoto,
  deleteProfilePhoto,
  adminUpdateUserPhoto,
  adminDeleteUserPhoto
};
