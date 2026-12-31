const mongoose = require('mongoose');
const { migrateAdminToReceptionist, ensureDeveloperAccount } = require('../utils/systemInit');

const connectDB = async () => {
  const mongoUri = process.env.MONGODB_URI || (process.env.NODE_ENV === 'production' ? '' : 'mongodb://localhost:27017/glowtrack');
  if (!mongoUri) {
    console.error('MongoDB Connection Error: MONGODB_URI is required in production.');
    process.exit(1);
  }

  try {
    const conn = await mongoose.connect(mongoUri);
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
    console.error(`MongoDB Connection Error: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
