const ProductInventoryHistory = require('../models/ProductInventoryHistory');

/**
 * Computes authoritative stock status and metadata for a catalog product.
 * Never silently treats missing stockQuantity as 0 or 50.
 */
const computeProductStockInfo = (productDoc) => {
  const plain = productDoc && typeof productDoc.toObject === 'function'
    ? productDoc.toObject()
    : { ...productDoc };

  const hasStockQuantity = typeof plain.stockQuantity === 'number' && !Number.isNaN(plain.stockQuantity);
  const inventorySetupRequired = !hasStockQuantity;
  const stockQuantity = hasStockQuantity ? plain.stockQuantity : null;
  const lowStockThreshold = typeof plain.lowStockThreshold === 'number' && !Number.isNaN(plain.lowStockThreshold)
    ? plain.lowStockThreshold
    : 5;
  const isActive = plain.isActive !== false;

  let stockStatus = 'In Stock';
  if (inventorySetupRequired) {
    stockStatus = 'Inventory Setup Required';
  } else if (stockQuantity <= 0) {
    stockStatus = 'Out of Stock';
  } else if (stockQuantity <= lowStockThreshold) {
    stockStatus = 'Low Stock';
  }

  return {
    ...plain,
    stockQuantity,
    stock: stockQuantity,
    lowStockThreshold,
    isActive,
    inventorySetupRequired,
    stockStatus
  };
};

/**
 * Records an immutable inventory history entry.
 */
const recordInventoryHistory = async ({
  productId,
  productName = '',
  previousQuantity = null,
  updatedQuantity,
  reason,
  actionType = 'ADJUSTMENT',
  updatedBy = null,
  updatedByRole = 'admin',
  referenceId = ''
}) => {
  const prevNumeric = typeof previousQuantity === 'number' && !Number.isNaN(previousQuantity)
    ? previousQuantity
    : 0;
  const quantityDifference = updatedQuantity - prevNumeric;

  return ProductInventoryHistory.create({
    productId,
    productName,
    previousQuantity: typeof previousQuantity === 'number' && !Number.isNaN(previousQuantity) ? previousQuantity : null,
    updatedQuantity,
    quantityDifference,
    reason: reason || 'Inventory update',
    actionType,
    updatedBy,
    updatedByRole,
    referenceId
  });
};

module.exports = {
  computeProductStockInfo,
  recordInventoryHistory
};
