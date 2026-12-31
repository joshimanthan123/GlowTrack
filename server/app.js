const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();

// Trust the first reverse proxy hop (Render, Railway, Heroku, Nginx) so req.ip and req.protocol are accurate
app.set('trust proxy', 1);

// Optional comma-separated CORS allowlist for split-origin deployments (e.g. CORS_ORIGINS=https://app.example.com)
const allowedOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const corsOptions = allowedOrigins.length
  ? {
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin.replace(/\/+$/, ''))) {
          return callback(null, true);
        }
        return callback(new Error(`Origin not allowed by CORS: ${origin}`));
      }
    }
  : undefined;

// Middleware
app.use(cors(corsOptions));
app.use(
  express.json({
    limit: '25mb',
    verify: (req, res, buf) => {
      // Preserve raw bytes for HMAC webhook signature verification (e.g. Razorpay)
      req.rawBody = buf;
    }
  })
);
app.use(express.urlencoded({ limit: '25mb', extended: true }));

// Serve static file uploads (fallback storage)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// When serving the built Vite client from this same Express server, handle static assets and
// browser HTML navigations before API routes to avoid SPA/API path collisions (/profile, /routine, /admin/*, /pharmacy/*).
const clientDistDir = path.resolve(__dirname, '../client/dist');
const clientIndexHtml = path.join(clientDistDir, 'index.html');
const hasBuiltClient = fs.existsSync(clientIndexHtml);
const isReservedApiPath = (reqPath) =>
  reqPath === '/health' ||
  reqPath === '/api' ||
  reqPath.startsWith('/api/') ||
  reqPath === '/uploads' ||
  reqPath.startsWith('/uploads/');

if (hasBuiltClient) {
  app.use(express.static(clientDistDir, { index: false }));
  app.use((req, res, next) => {
    if (
      req.method === 'GET' &&
      String(req.headers.accept || '').includes('text/html') &&
      !isReservedApiPath(req.path) &&
      !path.extname(req.path)
    ) {
      return res.sendFile(clientIndexHtml);
    }
    return next();
  });
}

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
app.use('/admin', require('./routes/adminRoutes'));           // GET/PUT admin actions (doctors, users, broadcasts, stats)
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
app.post('/api/products', protect, authorize('admin', 'doctor'), upload.single('image'), productController.addProduct);
app.put('/api/products/:id', protect, authorize('admin', 'doctor'), upload.single('image'), productController.updateProduct);
app.patch('/api/products/:id/stock', protect, authorize('admin', 'doctor'), productController.updateProductStock);
app.delete('/api/products/:id', protect, authorize('admin', 'doctor'), productController.deleteProduct);
app.use('/api/admin', require('./routes/adminRoutes'));

// Authenticated single-clinic settings read endpoint
const { getClinicSettings } = require('./controllers/adminController');
app.get('/clinic-settings', protect, getClinicSettings);

// Base route for status check
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', app: 'GlowTrack Full-Stack Clinic Portal' });
});

// SPA fallback for any remaining non-API GET routes in single-server deployments
if (hasBuiltClient) {
  app.get('*', (req, res, next) => {
    if (isReservedApiPath(req.path)) return next();
    return res.sendFile(clientIndexHtml);
  });
}

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled Server Error:', err.message);
  res.status(err.status || 500).json({
    message: err.message || 'An internal server error occurred'
  });
});

module.exports = app;
