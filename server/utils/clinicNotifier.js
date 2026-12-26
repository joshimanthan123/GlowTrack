const ClinicSettings = require('../models/ClinicSettings');
const { sendEmail } = require('../services/emailService');

const sendEmailNotification = async ({ to, subject, text, html, template, eventKey, metadata }) => {
  return sendEmail({
    to,
    subject,
    text,
    html,
    template: template || 'clinic_notifier',
    eventKey,
    metadata
  });
};

const sendWhatsAppNotification = async ({ to, message }) => {
  try {
    const settings = await ClinicSettings.getSingleton().catch(() => null);
    if (settings && settings.whatsappNotificationsEnabled === false) {
      return { sent: false, reason: 'disabled_in_clinic_settings' };
    }

    const apiUrl = process.env.WHATSAPP_API_URL;
    const token = process.env.WHATSAPP_ACCESS_TOKEN;
    if (!apiUrl || !token || !to) {
      return { sent: false, reason: 'whatsapp_not_configured' };
    }

    const cleanPhone = String(to).replace(/[^\d]/g, '');
    if (!cleanPhone) {
      return { sent: false, reason: 'invalid_phone' };
    }

    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: cleanPhone,
        type: 'text',
        text: { body: message }
      })
    });

    if (!res.ok) {
      return { sent: false, reason: `whatsapp_http_${res.status}` };
    }
    return { sent: true };
  } catch (err) {
    return { sent: false, reason: err.message };
  }
};

/**
 * Dispatches optional Email and WhatsApp notifications without blocking the caller.
 */
const notifyPatientExternal = async ({ email, mobileNumber, subject, message }) => {
  const [emailRes, whatsappRes] = await Promise.all([
    sendEmailNotification({ to: email, subject, text: message }),
    sendWhatsAppNotification({ to: mobileNumber, message: `${subject}\n${message}` })
  ]);
  return { email: emailRes, whatsapp: whatsappRes };
};

module.exports = {
  sendEmailNotification,
  sendWhatsAppNotification,
  notifyPatientExternal
};
