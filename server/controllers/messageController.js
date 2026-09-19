const Message = require('../models/Message');
const User = require('../models/User');

// Mock auto-responder replies for demo purposes
const getMockReply = (messageText, patientName) => {
  const text = messageText.toLowerCase();
  if (text.includes('hi') || text.includes('hello')) {
    return `Hello ${patientName}! How is your skin feeling today? Let me know if you are experiencing any irritation with your routine.`;
  }
  if (text.includes('retinol') || text.includes('vitamin c') || text.includes('acid')) {
    return "It's best to apply Vitamin C in the morning for antioxidant protection and Retinol at night. Combining them in the same routine can cause redness and dryness.";
  }
  if (text.includes('acne') || text.includes('breakout') || text.includes('pimple')) {
    return "For active breakouts, try a Salicylic Acid cleanser. Avoid picking at the skin, and make sure your moisturizer is non-comedogenic.";
  }
  if (text.includes('dry') || text.includes('peel')) {
    return "Dryness or peeling is common when starting treatments. Reduce usage to twice a week, and follow up with a rich Ceramide moisturizer.";
  }
  return "Thank you for updating me. I have reviewed your skin logs and progress photos. Please make sure to follow the updated routine listed in your prescription tab.";
};

// @desc    Send a message (and trigger simulated reply if patient-to-doctor)
// @route   POST /message
// @access  Private
const sendMessage = async (req, res) => {
  try {
    const { receiverId, text } = req.body;

    if (!receiverId || !text) {
      return res.status(400).json({ message: 'Receiver ID and message text are required' });
    }

    // Save user's message
    const message = await Message.create({
      senderId: req.user.id,
      receiverId,
      text
    });

    // Check if the sender is a patient sending to a doctor
    const receiver = await User.findById(receiverId);
    if (req.user.role === 'patient' && receiver && receiver.role === 'doctor') {
      // Trigger a mock doctor reply inside the chat stream after a tiny timeout
      // In a real database we just write the message. Here we write the reply directly so it appears next fetch.
      setTimeout(async () => {
        try {
          await Message.create({
            senderId: receiverId,
            receiverId: req.user.id,
            text: getMockReply(text, req.user.name)
          });
        } catch (e) {
          console.error('Failed to create mock doctor reply:', e.message);
        }
      }, 1000);
    }

    res.status(201).json(message);
  } catch (error) {
    console.error('Send Message Error:', error.message);
    res.status(500).json({ message: 'Server error sending message' });
  }
};

// @desc    Get chat history between current user and peer
// @route   GET /message/:peerId
// @access  Private
const getChatHistory = async (req, res) => {
  try {
    const peerId = req.params.peerId;
    const userId = req.user.id;

    // Fetch messages sent between current user and peer
    const messages = await Message.find({
      $or: [
        { senderId: userId, receiverId: peerId },
        { senderId: peerId, receiverId: userId }
      ]
    }).sort({ createdAt: 1 });

    res.json(messages);
  } catch (error) {
    console.error('Get Chat History Error:', error.message);
    res.status(500).json({ message: 'Server error fetching chat logs' });
  }
};

module.exports = {
  sendMessage,
  getChatHistory
};
