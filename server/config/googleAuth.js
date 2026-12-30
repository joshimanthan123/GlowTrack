const { OAuth2Client } = require('google-auth-library');

const client = new OAuth2Client();

// Only a public web client ID may be returned to the browser.
const getGoogleClientId = () => {
  const id = process.env.GOOGLE_CLIENT_ID?.trim() || '';
  return /^[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(id) ? id : '';
};

/**
 * Verifies a Google ID Token received from the client.
 * @param {string} idToken The ID Token from Google Auth client.
 * @returns {Promise<object>} The decoded Google payload containing user details.
 */
const verifyGoogleToken = async (idToken) => {
  const audience = getGoogleClientId();
  if (!audience) return null;
  try {
    const ticket = await client.verifyIdToken({ idToken, audience });
    return ticket.getPayload();
  } catch {
    // The library's error can include the credential. Never log or echo it.
    return null;
  }
};

module.exports = { getGoogleClientId, verifyGoogleToken };
