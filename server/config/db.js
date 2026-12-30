const mongoose = require('mongoose');
const { migrateAdminToReceptionist, ensureDeveloperAccount } = require('../utils/systemInit');

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/glowtrack');
    console.log(`MongoDB Connected: ${conn.connection.host}`);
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
