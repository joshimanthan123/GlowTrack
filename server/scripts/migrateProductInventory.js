require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const mongoose = require('mongoose');
const User = require('../models/User');
const Product = require('../models/Product');
const ProductInventoryHistory = require('../models/ProductInventoryHistory');

const runMigration = async () => {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/glowtrack';
  await mongoose.connect(mongoUri);
  console.log('Connected to MongoDB for Product Inventory Migration');

  try {
    const catalogUsers = await User.find({ role: { $in: ['admin', 'doctor'] } }).select('_id');
    const catalogUserIds = catalogUsers.map((u) => u._id);

    const products = await Product.find({
      userId: { $in: catalogUserIds },
      status: { $ne: 'Cancelled' }
    });

    let migratedCount = 0;
    let setupRequiredCount = 0;
    let alreadyMigratedCount = 0;

    for (const product of products) {
      const hasStockQty = typeof product.stockQuantity === 'number' && !Number.isNaN(product.stockQuantity);
      let changed = false;

      if (typeof product.lowStockThreshold !== 'number') {
        product.lowStockThreshold = 5;
        changed = true;
      }
      if (typeof product.isActive !== 'boolean') {
        product.isActive = true;
        changed = true;
      }

      if (hasStockQty) {
        alreadyMigratedCount += 1;
        if (changed) await product.save();
        continue;
      }

      if (typeof product.stock === 'number' && !Number.isNaN(product.stock)) {
        product.stockQuantity = product.stock;
        product.stockUpdatedAt = product.stockUpdatedAt || product.createdAt || new Date();
        await product.save();

        await ProductInventoryHistory.create({
          productId: product._id,
          productName: product.name,
          previousQuantity: null,
          updatedQuantity: product.stockQuantity,
          quantityDifference: product.stockQuantity,
          reason: 'Migrated from legacy product stock field',
          actionType: 'LEGACY_SETUP',
          updatedBy: null,
          updatedByRole: 'system'
        });

        migratedCount += 1;
      } else {
        if (changed) await product.save();
        setupRequiredCount += 1;
      }
    }

    console.log('--- Product Inventory Migration Complete ---');
    console.log(`Total catalog products scanned : ${products.length}`);
    console.log(`Already had stockQuantity      : ${alreadyMigratedCount}`);
    console.log(`Migrated from legacy stock     : ${migratedCount}`);
    console.log(`Flagged Inventory Setup Req.   : ${setupRequiredCount}`);
  } finally {
    await mongoose.disconnect();
  }
};

runMigration()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
  });
