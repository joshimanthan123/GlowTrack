require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const { migrateAdminToReceptionist, ensureDeveloperAccount } = require('../utils/systemInit');

const run = async () => {
  try {
    const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/glowtrack';
    await mongoose.connect(uri);
    console.log('Connected to MongoDB');

    const migration = await migrateAdminToReceptionist();
    console.log('Migration result:', migration);

    const devInit = await ensureDeveloperAccount();
    console.log('Developer init result:', devInit);
  } catch (err) {
    console.error('Migration/Init error:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

run();
