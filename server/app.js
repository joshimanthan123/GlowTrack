const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ limit: '25mb', extended: true }));

// Serve static file uploads (fallback storage)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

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

// Base route for status check
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', app: 'GlowTrack Full-Stack Clinic Portal' });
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
  res.status(err.status || 500).json({
    message: err.message || 'An internal server error occurred'
  });
});

module.exports = app;
