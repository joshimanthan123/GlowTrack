const Address = require('../models/Address');

// @desc    Get user's saved addresses
// @route   GET /addresses
// @access  Private
const getAddresses = async (req, res) => {
  try {
    const addresses = await Address.find({ userId: req.user.id }).sort({ isDefault: -1, updatedAt: -1 });
    res.json(addresses);
  } catch (error) {
    console.error('Get Addresses Error:', error.message);
    res.status(500).json({ message: 'Server error retrieving addresses' });
  }
};

// @desc    Add new delivery address
// @route   POST /addresses
// @access  Private
const addAddress = async (req, res) => {
  try {
    const {
      fullName,
      mobileNumber,
      houseFlat,
      streetArea,
      landmark,
      city,
      state,
      pinCode,
      deliveryInstructions,
      addressType,
      isDefault
    } = req.body;

    if (!fullName || !mobileNumber || !houseFlat || !streetArea || !city || !state || !pinCode) {
      return res.status(400).json({ message: 'All required address fields must be provided' });
    }

    const existingCount = await Address.countDocuments({ userId: req.user.id });
    const makeDefault = Boolean(isDefault) || existingCount === 0;

    if (makeDefault) {
      await Address.updateMany({ userId: req.user.id }, { $set: { isDefault: false } });
    }

    const address = await Address.create({
      userId: req.user.id,
      fullName: fullName.trim(),
      mobileNumber: mobileNumber.trim(),
      houseFlat: houseFlat.trim(),
      streetArea: streetArea.trim(),
      landmark: (landmark || '').trim(),
      city: city.trim(),
      state: state.trim(),
      pinCode: pinCode.trim(),
      deliveryInstructions: (deliveryInstructions || '').trim(),
      addressType: ['Home', 'Work', 'Other'].includes(addressType) ? addressType : 'Home',
      isDefault: makeDefault
    });

    res.status(201).json(address);
  } catch (error) {
    console.error('Add Address Error:', error.message);
    res.status(500).json({ message: 'Server error saving address' });
  }
};

// @desc    Update delivery address
// @route   PUT /addresses/:id
// @access  Private
const updateAddress = async (req, res) => {
  try {
    const address = await Address.findById(req.params.id);
    if (!address) {
      return res.status(404).json({ message: 'Address not found' });
    }

    if (address.userId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to modify this address' });
    }

    const fields = [
      'fullName',
      'mobileNumber',
      'houseFlat',
      'streetArea',
      'landmark',
      'city',
      'state',
      'pinCode',
      'deliveryInstructions',
      'addressType'
    ];

    fields.forEach((field) => {
      if (req.body[field] !== undefined) {
        address[field] = typeof req.body[field] === 'string' ? req.body[field].trim() : req.body[field];
      }
    });

    if (req.body.isDefault) {
      await Address.updateMany({ userId: req.user.id }, { $set: { isDefault: false } });
      address.isDefault = true;
    }

    const updated = await address.save();
    res.json(updated);
  } catch (error) {
    console.error('Update Address Error:', error.message);
    res.status(500).json({ message: 'Server error updating address' });
  }
};

// @desc    Delete delivery address
// @route   DELETE /addresses/:id
// @access  Private
const deleteAddress = async (req, res) => {
  try {
    const address = await Address.findById(req.params.id);
    if (!address) {
      return res.status(404).json({ message: 'Address not found' });
    }

    if (address.userId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to delete this address' });
    }

    const wasDefault = address.isDefault;
    await Address.deleteOne({ _id: address._id });

    if (wasDefault) {
      const next = await Address.findOne({ userId: req.user.id }).sort({ updatedAt: -1 });
      if (next) {
        next.isDefault = true;
        await next.save();
      }
    }

    res.json({ message: 'Address deleted', id: req.params.id });
  } catch (error) {
    console.error('Delete Address Error:', error.message);
    res.status(500).json({ message: 'Server error deleting address' });
  }
};

// @desc    Set default address
// @route   PUT /addresses/:id/default
// @access  Private
const setDefaultAddress = async (req, res) => {
  try {
    const address = await Address.findById(req.params.id);
    if (!address) {
      return res.status(404).json({ message: 'Address not found' });
    }

    if (address.userId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    await Address.updateMany({ userId: req.user.id }, { $set: { isDefault: false } });
    address.isDefault = true;
    await address.save();

    res.json(address);
  } catch (error) {
    console.error('Set Default Address Error:', error.message);
    res.status(500).json({ message: 'Server error setting default address' });
  }
};

module.exports = {
  getAddresses,
  addAddress,
  updateAddress,
  deleteAddress,
  setDefaultAddress
};
