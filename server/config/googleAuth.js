const { OAuth2Client } = require('google-auth-library');

// We initialize the client. We do not pass Client ID here if it varies, but we will pass it inside verifyIdToken.
// To be production-grade, we retrieve client ID from environment variables.
const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

/**
 * Verifies a Google ID Token received from the client.
 * @param {string} idToken The ID Token from Google Auth client.
 * @returns {Promise<object>} The decoded Google payload containing user details.
 */
const verifyGoogleToken = async (idToken) => {
  try {
    const ticket = await client.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    return payload;
  } catch (error) {
    console.error('Google ID Token verification failed:', error.message);
    throw new Error('Google authentication failed: Invalid token');
  }
};

module.exports = { verifyGoogleToken };
