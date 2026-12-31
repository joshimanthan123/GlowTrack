const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const clientDistPath = path.resolve(__dirname, '../client/dist');
const clientIndexPath = path.join(clientDistPath, 'index.html');

// Trust Render / reverse-proxy headers so req.protocol and req.ip are accurate
app.set('trust proxy', 1);
app.disable('x-powered-by');

// Security headers (compatible with Google OAuth popups)
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  next();
});

// CORS configuration (supports same-origin Render domain + configured origins)
const allowedOrigins = new Set(
  [
    process.env.CLIENT_URL,
    process.env.RENDER_EXTERNAL_URL,
    ...(process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim()) : []),
    ...(process.env.NODE_ENV !== 'production' ? ['http://localhost:5173', 'http://127.0.0.1:5173'] : [])
  ].filter(Boolean)
);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.size === 0 || allowedOrigins.has(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true
  })
);
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ limit: '25mb', extended: true }));

// Serve static file uploads (fallback storage)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Health-check endpoint (always returns JSON, even for browser requests)
app.get('/health', (req, res) => {
  const databaseReady = require('mongoose').connection.readyState === 1;
  res.status(databaseReady ? 200 : 503).json({
    status: databaseReady ? 'healthy' : 'unavailable',
    database: databaseReady ? 'connected' : 'disconnected',
    app: 'GlowTrack Full-Stack Clinic Portal'
  });
});

// Serve production frontend build from ../client/dist
app.use(express.static(clientDistPath));

// Serve SPA index.html for browser page navigations/refreshes on routes that share prefixes with APIs
app.use((req, res, next) => {
  if (
    req.method === 'GET' &&
    req.path !== '/health' &&
    !req.path.startsWith('/api') &&
    !req.path.startsWith('/uploads') &&
    (req.headers['sec-fetch-mode'] === 'navigate' || (req.headers.accept || '').includes('text/html')) &&
    fs.existsSync(clientIndexPath)
  ) {
    return res.sendFile(clientIndexPath);
  }
  return next();
});

// Register API Routes
// Note: Mounted to align precisely with user-requested endpoints
app.use('/', require('./routes/authRoutes'));             // POST /register, POST /login, GET /profile, POST /google-login
app.use('/routine', require('./routes/routineRoutes'));       // POST /routine, GET /routine
app.use('/product', require('./routes/productRoutes'));       // POST /product, GET /product, PUT /product, DELETE /product
app.use('/', require('./routes/skinRoutes'));             // POST /skinlog, GET /skinlog, POST /photo
app.use('/analytics', require('./routes/analyticsRoutes'));   // GET /analytics
app.use('/appointment', require('./routes/appointmentRoutes')); // POST /appointment, GET /appointment, PUT /appointment/:id
app.use('/prescription', require('./routes/prescriptionRoutes')); // POST /prescription, GET /prescription
app.use('/message', require('./routes/messageRoutes'));       // POST /message, GET /message/:peerId
app.use('/receptionist', require('./routes/receptionistRoutes')); // Receptionist clinic operations
app.use('/developer', require('./routes/developerRoutes'));       // Private Developer system administration
app.use('/notifications', require('./routes/notificationRoutes')); // GET /notifications, PUT /notifications/:id/read
app.use('/pharmacy', require('./routes/pharmacyRoutes'));       // Integrated Clinic Pharmacy Management
app.use('/medicine-reminders', require('./routes/medicineReminderRoutes')); // Smart Medicine Reminder System
app.use('/api/medicine-reminders', require('./routes/medicineReminderRoutes'));

// RESTful /api aliases reusing the exact same controllers (no duplicate logic)
const { protect } = require('./middleware/authMiddleware');
const { authorize } = require('./middleware/roleMiddleware');
const { upload } = require('./middleware/uploadMiddleware');
const productController = require('./controllers/productController');

app.get('/api/products', protect, productController.getGlobalCatalog);
app.get('/api/products/:id', protect, productController.getCatalogProductById);
app.post('/api/products', protect, authorize('receptionist', 'doctor', 'developer'), upload.single('image'), productController.addProduct);
app.put('/api/products/:id', protect, authorize('receptionist', 'doctor', 'developer'), upload.single('image'), productController.updateProduct);
app.patch('/api/products/:id/stock', protect, authorize('receptionist', 'doctor', 'developer'), productController.updateProductStock);
app.delete('/api/products/:id', protect, authorize('receptionist', 'doctor', 'developer'), productController.deleteProduct);
app.use('/api/receptionist', require('./routes/receptionistRoutes'));
app.use('/api/developer', require('./routes/developerRoutes'));

// Authenticated single-clinic settings read endpoint
const { getClinicSettings } = require('./controllers/adminController');
app.get('/clinic-settings', protect, getClinicSettings);

// React Router SPA fallback for any non-API GET route
app.get('*', (req, res, next) => {
  if (
    req.path === '/health' ||
    req.path.startsWith('/api') ||
    req.path.startsWith('/uploads')
  ) {
    return next();
  }
  if (fs.existsSync(clientIndexPath)) {
    return res.sendFile(clientIndexPath);
  }
  return next();
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled Server Error:', err.message);
  if (process.env.NODE_ENV !== 'test') {
    const { recordAuditLog } = require('./utils/systemInit');
    recordAuditLog({
      req,
      action: 'SYSTEM_ERROR',
      targetType: 'System',
      details: err.message || 'Unhandled server error',
      metadata: { path: req.originalUrl, method: req.method, status: err.status || 500 },
      severity: 'error'
    }).catch(() => {});
  }
  const statusCode = err.name === 'MulterError' ? 400 : (err.status || 500);
  const isProdInternalError = process.env.NODE_ENV === 'production' && statusCode >= 500;
  res.status(statusCode).json({
    message: isProdInternalError ? 'An internal server error occurred' : (err.message || 'An internal server error occurred')
  });
});

module.exports = app;
