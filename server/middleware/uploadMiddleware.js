const multer = require('multer');
const path = require('path');
const fs = require('fs');
const cloudinary = require('cloudinary').v2;

// Configure local storage options
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, `${file.fieldname}-${uniqueSuffix}${path.extname(file.originalname)}`);
  }
});

// File filter to accept image formats only
const fileFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are supported!'), false);
  }
};

// Initialize multer
const upload = multer({
  storage: storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB limit
  fileFilter: fileFilter
});

// Configure Cloudinary if credentials exist
const isCloudinaryConfigured = 
  process.env.CLOUDINARY_CLOUD_NAME && 
  process.env.CLOUDINARY_API_KEY && 
  process.env.CLOUDINARY_API_SECRET;

if (isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
  });
}

// Helper utility to upload file (either Cloudinary or fallback to local path)
const uploadToCloudOrLocal = async (file, req) => {
  if (!file) return { url: '', publicId: '' };

  if (isCloudinaryConfigured) {
    try {
      const result = await cloudinary.uploader.upload(file.path, {
        folder: 'glowtrack'
      });
      // Delete the file from local folder after successful Cloudinary upload
      fs.unlinkSync(file.path);
      return {
        url: result.secure_url,
        publicId: result.public_id
      };
    } catch (error) {
      console.error('Cloudinary upload error, falling back to local file:', error.message);
      // Fallback to local file serving on error
    }
  }

  // Fallback / Default: Local server reference
  const host = req.get('host') || 'localhost:5000';
  const protocol = req.protocol || 'http';
  const relativePath = `/uploads/${file.filename}`;
  
  return {
    url: `${protocol}://${host}${relativePath}`,
    publicId: file.filename // Use local filename as reference ID
  };
};

const deleteFromCloudOrLocal = async (publicId) => {
  if (!publicId) return;
  if (isCloudinaryConfigured && !publicId.startsWith('image-') && !publicId.startsWith('images-')) {
    try {
      await cloudinary.uploader.destroy(publicId);
      return;
    } catch (err) {
      console.error('Cloudinary delete error:', err.message);
    }
  }
  const localPath = path.join(__dirname, '../uploads', path.basename(publicId));
  if (fs.existsSync(localPath)) {
    try {
      fs.unlinkSync(localPath);
    } catch (err) {
      console.error('Local file delete error:', err.message);
    }
  }
};

module.exports = { upload, uploadToCloudOrLocal, deleteFromCloudOrLocal };
