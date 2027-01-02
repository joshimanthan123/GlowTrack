const mongoose = require('mongoose');
const { migrateAdminToReceptionist, ensureDeveloperAccount } = require('../utils/systemInit');

const connectDB = async () => {
  const mongoUri = process.env.MONGODB_URI || (process.env.NODE_ENV === 'production' ? '' : 'mongodb://localhost:27017/glowtrack');
  if (!mongoUri) {
    console.log('[Startup Error] MongoDB Connection Error: MONGODB_URI is required in production.');
    console.error('MongoDB Connection Error: MONGODB_URI is required in production.');
    setTimeout(() => process.exit(1), 150);
    return;
  }

  try {
    const scheme = mongoUri.startsWith('mongodb+srv://') ? 'mongodb+srv' : 'mongodb';
    const hostMatch = mongoUri.match(/@([^/?]+)/) || mongoUri.match(/mongodb:\/\/([^/?]+)/);
    console.log(`[Startup] Connecting to MongoDB (${scheme}://${hostMatch ? hostMatch[1] : 'unknown'})...`);
    const conn = await mongoose.connect(mongoUri, {
      maxPoolSize: 10,
      minPoolSize: 2,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000
    });
    console.log(`MongoDB Connected: ${conn.connection.host}`);

    mongoose.connection.on('error', (err) => {
      console.error(`MongoDB Runtime Error: ${err.message}`);
    });
    mongoose.connection.on('disconnected', () => {
      console.warn('MongoDB disconnected. Attempting automatic reconnect...');
    });

    if (process.env.NODE_ENV !== 'test') {
      await migrateAdminToReceptionist();
      await ensureDeveloperAccount();
    }
  } catch (error) {
    console.log(`[Startup Error] MongoDB Connection Error: ${error.message}`);
    console.error(`MongoDB Connection Error: ${error.message}`);
    setTimeout(() => process.exit(1), 150);
  }
};

module.exports = connectDB;
