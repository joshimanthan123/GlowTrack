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
app.use('/admin', require('./routes/adminRoutes'));           // GET/PUT admin actions (doctors, users, broadcasts, stats)
app.use('/notifications', require('./routes/notificationRoutes')); // GET /notifications, PUT /notifications/:id/read
app.use('/cart', require('./routes/cartRoutes'));             // Cart management
app.use('/addresses', require('./routes/addressRoutes'));       // Delivery addresses
app.use('/orders', require('./routes/orderRoutes'));           // Checkout, Orders, Tracking, Returns, Refunds, Invoice
app.use('/delivery-partners', require('./routes/deliveryPartnerRoutes')); // Delivery partner management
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

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled Server Error:', err.message);
  res.status(err.status || 500).json({
    message: err.message || 'An internal server error occurred'
  });
});

module.exports = app;
