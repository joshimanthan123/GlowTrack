const getClientUrl = () => process.env.CLIENT_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:5173';
const isLocalClientUrl = () => /localhost|127\.0\.0\.1/i.test(getClientUrl());

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const formatCurrency = (amount) => {
  const num = Number(amount || 0);
  return `₹${num.toFixed(2)}`;
};

const formatDoctorName = (name = '') => {
  const cleaned = String(name || '').trim().replace(/^dr\.?\s+/i, '');
  return cleaned ? `Dr. ${cleaned}` : 'your Dermatologist';
};

const renderBadge = (label, tone = 'blue') => {
  const tones = {
    blue: { bg: '#e0f2fe', text: '#0369a1', border: '#bae6fd' },
    green: { bg: '#dcfce7', text: '#15803d', border: '#bbf7d0' },
    amber: { bg: '#fef3c7', text: '#b45309', border: '#fde68a' },
    red: { bg: '#fee2e2', text: '#b91c1c', border: '#fecaca' }
  };
  const t = tones[tone] || tones.blue;
  return `<span style="display:inline-block;padding:4px 12px;border-radius:999px;font-size:12px;font-weight:700;background:${t.bg};color:${t.text};border:1px solid ${t.border};letter-spacing:0.3px;">${escapeHtml(label)}</span>`;
};

const renderDetailsTable = (rows = []) => {
  const validRows = rows.filter((r) => r && r.value !== undefined && r.value !== null && r.value !== '');
  if (!validRows.length) return '';
  return `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin:18px 0;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">
      ${validRows
        .map(
          (row, idx) => `
        <tr>
          <td style="padding:10px 14px;font-size:13px;color:#475569;font-weight:600;border-bottom:${idx === validRows.length - 1 ? 'none' : '1px solid #e2e8f0'};width:42%;">
            ${escapeHtml(row.label)}
          </td>
          <td style="padding:10px 14px;font-size:13px;color:#0f172a;font-weight:500;border-bottom:${idx === validRows.length - 1 ? 'none' : '1px solid #e2e8f0'};">
            ${row.rawHtml ? row.value : escapeHtml(String(row.value))}
          </td>
        </tr>`
        )
        .join('')}
    </table>
  `;
};

const renderButton = (label, url) => {
  if (!url || isLocalClientUrl()) return '';
  return `
    <div style="margin:24px 0 8px;">
      <a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:#0284c7;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 24px;border-radius:8px;">
        ${escapeHtml(label)}
      </a>
    </div>
  `;
};

const wrapLayout = ({ heading, badgeHtml = '', bodyHtml, footerNote = '' }) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(heading)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f1f5f9;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#0284c7 0%,#059669 100%);padding:22px 28px;text-align:left;">
              <div style="font-size:11px;font-weight:700;color:#e0f2fe;letter-spacing:0.6px;text-transform:uppercase;margin-bottom:4px;">
                Clinical Skincare &amp; Dermatology
              </div>
              <div style="font-size:22px;font-weight:800;color:#ffffff;letter-spacing:-0.3px;">
                GlowTrack
              </div>
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding:28px 28px 24px;background-color:#ffffff;">
              ${badgeHtml ? `<div style="margin-bottom:12px;">${badgeHtml}</div>` : ''}
              <h1 style="margin:0 0 14px;font-size:20px;line-height:1.3;color:#0f172a;font-weight:700;">
                ${escapeHtml(heading)}
              </h1>
              <div style="font-size:15px;line-height:1.6;color:#334155;">
                ${bodyHtml}
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#f8fafc;padding:18px 28px;border-top:1px solid #e2e8f0;font-size:12px;line-height:1.5;color:#64748b;">
              ${footerNote ? `<p style="margin:0 0 6px;">${escapeHtml(footerNote)}</p>` : ''}
              <p style="margin:0;"><strong>GlowTrack</strong> &bull; Clinical Skincare Portal</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;

// 1. Patient Registration Welcome Email
const welcomePatient = ({ patientName, email }) => {
  const subject = 'Welcome to GlowTrack';
  const html = wrapLayout({
    heading: `Welcome to GlowTrack, ${patientName}`,
    badgeHtml: renderBadge('Account Created', 'green'),
    bodyHtml: `
      <p style="margin:0 0 12px;">Thank you for registering with <strong>GlowTrack</strong>. Your personal skincare and dermatology portal is now active.</p>
      <p style="margin:0 0 12px;">With your account, you can:</p>
      <ul style="margin:0 0 16px;padding-left:20px;color:#334155;">
        <li style="margin-bottom:6px;">Book video or in-clinic consultations with verified dermatologists</li>
        <li style="margin-bottom:6px;">Track your daily AM/PM skincare routine and skin progress photos</li>
        <li style="margin-bottom:6px;">Access doctor prescriptions and order clinical skincare products</li>
      </ul>
      ${renderDetailsTable([
        { label: 'Patient Name', value: patientName },
        { label: 'Registered Email', value: email }
      ])}
      ${renderButton('Open GlowTrack Dashboard', `${getClientUrl()}/dashboard`)}
    `
  });
  const text = `Welcome to GlowTrack, ${patientName}!\n\nYour GlowTrack patient account (${email}) is now active. Visit ${getClientUrl()}/dashboard to book consultations, track your skincare routine, and view prescriptions.`;
  return { subject, html, text, template: 'welcome_patient' };
};

// 2. Password Reset Email
const passwordReset = ({ name, resetUrl, expiresInMinutes = 30 }) => {
  const subject = 'GlowTrack Password Reset Request';
  const html = wrapLayout({
    preheader: 'Reset your GlowTrack account password.',
    heading: 'Reset Your GlowTrack Password',
    badgeHtml: renderBadge('Security Notice', 'blue'),
    bodyHtml: `
      <p style="margin:0 0 12px;">Hello ${escapeHtml(name || 'there')},</p>
      <p style="margin:0 0 12px;">We received a request to reset the password for your GlowTrack account. Click the button below to choose a new password:</p>
      ${renderButton('Reset Password', resetUrl)}
      <p style="margin:14px 0 10px;font-size:13px;color:#64748b;">This link will expire in <strong>${expiresInMinutes} minutes</strong>. If you did not request a password reset, you can safely ignore this email.</p>
    `
  });
  const text = `Hello ${name || 'there'},\n\nWe received a request to reset your GlowTrack password. Use the link below within ${expiresInMinutes} minutes:\n${resetUrl}\n\nIf you did not request this, please ignore this email.`;
  return { subject, html, text, template: 'password_reset' };
};

// 3. Appointment Request Received (NOT confirmation)
const appointmentRequestReceived = ({ patientName, doctorName, date, time, consultationType, fee }) => {
  const subject = `Appointment Request Received — ${formatDoctorName(doctorName)}`;
  const html = wrapLayout({
    preheader: `Your appointment request for ${date} at ${time} is awaiting doctor approval.`,
    heading: 'Appointment Request Received',
    badgeHtml: renderBadge('Pending Doctor Approval', 'amber'),
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi ${escapeHtml(patientName)},</p>
      <p style="margin:0 0 12px;">We have received your consultation request. <strong>Please note that this is not yet a confirmed booking</strong> — ${escapeHtml(formatDoctorName(doctorName))} will review your request shortly.</p>
      ${renderDetailsTable([
        { label: 'Dermatologist', value: formatDoctorName(doctorName) },
        { label: 'Requested Date', value: date },
        { label: 'Requested Time', value: time },
        { label: 'Consultation Type', value: consultationType },
        { label: 'Consultation Fee', value: formatCurrency(fee) },
        { label: 'Current Status', value: 'Pending Approval' }
      ])}
      <p style="margin:0 0 8px;">You will receive another email once the doctor approves your slot so you can complete payment and confirm your appointment.</p>
      ${renderButton('View My Appointments', `${getClientUrl()}/consultation?tab=appointments`)}
    `
  });
  const text = `Hi ${patientName},\n\nYour appointment request with ${formatDoctorName(doctorName)} on ${date} at ${time} (${consultationType}) has been received and is pending doctor approval. This is not a confirmed booking yet.`;
  return { subject, html, text, template: 'appointment_request_received' };
};

// 4. Appointment Approved (Action required: choose payment method)
const appointmentApproved = ({ patientName, doctorName, date, time, consultationType, fee }) => {
  const subject = `Appointment Approved — Complete Payment to Confirm (${formatDoctorName(doctorName)})`;
  const html = wrapLayout({
    preheader: `${formatDoctorName(doctorName)} approved your ${date} (${time}) slot. Choose Pay Online or Pay at Clinic.`,
    heading: 'Appointment Approved — Payment Required',
    badgeHtml: renderBadge('Approved • Action Required', 'blue'),
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi ${escapeHtml(patientName)},</p>
      <p style="margin:0 0 12px;">Good news! <strong>${escapeHtml(formatDoctorName(doctorName))}</strong> has approved your consultation request. To confirm your slot, please choose <strong>Pay Online</strong> or <strong>Pay at Clinic</strong> in your portal.</p>
      ${renderDetailsTable([
        { label: 'Dermatologist', value: formatDoctorName(doctorName) },
        { label: 'Date & Time', value: `${date} at ${time}` },
        { label: 'Consultation Type', value: consultationType },
        { label: 'Consultation Fee', value: formatCurrency(fee) },
        { label: 'Status', value: 'Approved (Awaiting Payment Selection)' }
      ])}
      ${renderButton('Confirm & Select Payment Method', `${getClientUrl()}/consultation?tab=appointments`)}
    `
  });
  const text = `Hi ${patientName},\n\n${formatDoctorName(doctorName)} approved your appointment on ${date} at ${time} (${consultationType}). Consultation fee: ${formatCurrency(fee)}. Please visit ${getClientUrl()}/consultation?tab=appointments to Pay Online or select Pay at Clinic to confirm your booking.`;
  return { subject, html, text, template: 'appointment_approved' };
};

// 5. Appointment Confirmed
const appointmentConfirmed = ({
  patientName,
  doctorName,
  clinicName = 'GlowTrack Clinical Skincare',
  date,
  time,
  consultationType = 'Consultation',
  amount,
  receiptNumber,
  instructions = '',
  clinicEmail = 'support@glowtrack.clinic',
  clinicPhone = ''
}) => {
  const subject = 'Your GlowTrack Appointment Has Been Confirmed!';
  const contactLine = [clinicEmail, clinicPhone].filter(Boolean).join(' • ');
  const detailsRows = [
    { label: 'Patient Name', value: patientName },
    { label: 'Doctor', value: formatDoctorName(doctorName) },
    { label: 'Clinic Name', value: clinicName },
    { label: 'Appointment Date', value: date },
    { label: 'Appointment Time', value: time },
    { label: 'Appointment Type', value: consultationType },
    { label: 'Appointment Status', value: 'Confirmed' }
  ];
  if (amount !== undefined && amount !== null && Number(amount) > 0) {
    detailsRows.push({ label: 'Amount Paid', value: formatCurrency(amount) });
  }
  if (receiptNumber) {
    detailsRows.push({ label: 'Receipt Number', value: receiptNumber });
  }
  if (instructions) {
    detailsRows.push({ label: 'Instructions', value: instructions });
  }
  if (contactLine) {
    detailsRows.push({ label: 'Clinic Contact', value: contactLine });
  }

  const html = wrapLayout({
    preheader: `Your consultation with ${formatDoctorName(doctorName)} on ${date} at ${time} is confirmed.`,
    heading: 'Appointment Confirmed',
    badgeHtml: renderBadge(receiptNumber ? 'Confirmed • Paid Online' : 'Confirmed', 'green'),
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi ${escapeHtml(patientName)},</p>
      <p style="margin:0 0 12px;">Your consultation with <strong>${escapeHtml(formatDoctorName(doctorName))}</strong> at <strong>${escapeHtml(clinicName)}</strong> has been officially <strong>Confirmed</strong>.</p>
      ${renderDetailsTable(detailsRows)}
      ${renderButton('View Appointment Details', `${getClientUrl()}/consultation?tab=appointments`)}
    `,
    footerNote: contactLine ? `Need to reschedule or have questions? Contact us at ${contactLine}.` : ''
  });
  const text = `Hi ${patientName},\n\nYour appointment with ${formatDoctorName(doctorName)} at ${clinicName} on ${date} at ${time} (${consultationType}) is Confirmed.${instructions ? ` Instructions: ${instructions}.` : ''}${receiptNumber ? ` Receipt: ${receiptNumber}.` : ''}${contactLine ? ` Contact: ${contactLine}` : ''}`;
  return { subject, html, text, template: 'appointment_confirmed' };
};

// 5b. Doctor New Appointment Request Notification
const doctorNewAppointmentRequest = ({ doctorName, patientName, date, time, consultationType, reason = '' }) => {
  const subject = `New Appointment Request — ${patientName} (${date})`;
  const html = wrapLayout({
    preheader: `${patientName} requested a ${consultationType} on ${date} at ${time}.`,
    heading: 'New Appointment Request',
    badgeHtml: renderBadge('Pending Review', 'blue'),
    bodyHtml: `
      <p style="margin:0 0 12px;">Hello ${escapeHtml(formatDoctorName(doctorName))},</p>
      <p style="margin:0 0 12px;"><strong>${escapeHtml(patientName)}</strong> has requested a consultation slot and is awaiting your review.</p>
      ${renderDetailsTable([
        { label: 'Patient', value: patientName },
        { label: 'Date & Time', value: `${date} at ${time}` },
        { label: 'Consultation Type', value: consultationType },
        ...(reason ? [{ label: 'Notes / Reason', value: reason }] : [])
      ])}
      ${renderButton('Review Appointment Request', `${getClientUrl()}/doctor/appointments`)}
    `
  });
  const text = `Hello ${formatDoctorName(doctorName)},\n\n${patientName} requested a ${consultationType} on ${date} at ${time}.${reason ? ` Reason: ${reason}.` : ''} Please review it in your Doctor Hub.`;
  return { subject, html, text, template: 'appointment_doctor_request' };
};

// 6. Pay-at-Clinic Booking Confirmation (Payment Pending)
const payAtClinicConfirmation = ({ patientName, doctorName, date, time, consultationType, fee }) => {
  const subject = `Appointment Confirmed (Pay at Clinic) — ${formatDoctorName(doctorName)}`;
  const html = wrapLayout({
    preheader: `Your appointment is confirmed. Payment of ${formatCurrency(fee)} is pending and due at the clinic.`,
    heading: 'Appointment Confirmed — Pay at Clinic',
    badgeHtml: renderBadge('Confirmed • Payment Pending', 'amber'),
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi ${escapeHtml(patientName)},</p>
      <p style="margin:0 0 12px;">Your appointment with <strong>${escapeHtml(formatDoctorName(doctorName))}</strong> is <strong>CONFIRMED</strong> with the <strong>Pay at Clinic</strong> option.</p>
      <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:12px 14px;margin:14px 0;color:#92400e;font-size:14px;">
        <strong>Payment Pending:</strong> Please pay <strong>${escapeHtml(formatCurrency(fee))}</strong> at the GlowTrack clinic reception desk (Cash, UPI, or Card) 15 minutes before your scheduled visit.
      </div>
      ${renderDetailsTable([
        { label: 'Dermatologist', value: formatDoctorName(doctorName) },
        { label: 'Date & Time', value: `${date} at ${time}` },
        { label: 'Consultation Type', value: consultationType },
        { label: 'Amount Due at Clinic', value: formatCurrency(fee) },
        { label: 'Payment Status', value: 'Pending (Pay at Clinic)' }
      ])}
      ${renderButton('View Appointment Details', `${getClientUrl()}/consultation?tab=appointments`)}
    `
  });
  const text = `Hi ${patientName},\n\nYour appointment with ${formatDoctorName(doctorName)} on ${date} at ${time} (${consultationType}) is CONFIRMED. Payment Status: PENDING. Please pay ${formatCurrency(fee)} at the clinic reception desk before your visit.`;
  return { subject, html, text, template: 'pay_at_clinic_confirmation' };
};

// 7. Payment Received at Clinic
const clinicPaymentReceived = ({ patientName, doctorName, date, time, amount, collectionMethod, receiptNumber }) => {
  const subject = `Clinic Payment Receipt (${receiptNumber}) — GlowTrack`;
  const html = wrapLayout({
    preheader: `We received your clinic payment of ${formatCurrency(amount)}.`,
    heading: 'Clinic Payment Received',
    badgeHtml: renderBadge('Paid at Clinic', 'green'),
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi ${escapeHtml(patientName)},</p>
      <p style="margin:0 0 12px;">Thank you! Your consultation payment has been received at the GlowTrack clinic reception.</p>
      ${renderDetailsTable([
        { label: 'Receipt Number', value: receiptNumber },
        { label: 'Dermatologist', value: formatDoctorName(doctorName) },
        { label: 'Appointment', value: `${date} at ${time}` },
        { label: 'Amount Paid', value: formatCurrency(amount) },
        { label: 'Collection Method', value: collectionMethod },
        { label: 'Payment Status', value: 'Paid at Clinic' }
      ])}
      ${renderButton('View Receipt in Portal', `${getClientUrl()}/consultation?tab=appointments`)}
    `
  });
  const text = `Hi ${patientName},\n\nYour clinic payment of ${formatCurrency(amount)} via ${collectionMethod} (Receipt: ${receiptNumber}) for your appointment with ${formatDoctorName(doctorName)} on ${date} at ${time} has been recorded.`;
  return { subject, html, text, template: 'clinic_payment_received' };
};

// 8. Appointment Cancelled / Rejected
const appointmentCancelled = ({ patientName, doctorName, date, time, reason, refundPending = false, isRejected = false }) => {
  const title = isRejected ? 'Appointment Request Declined' : 'Appointment Cancelled';
  const subject = `${title} — ${formatDoctorName(doctorName)} (${date})`;
  const html = wrapLayout({
    preheader: `Your appointment on ${date} at ${time} has been ${isRejected ? 'declined' : 'cancelled'}.`,
    heading: title,
    badgeHtml: renderBadge(isRejected ? 'Declined' : 'Cancelled', 'red'),
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi ${escapeHtml(patientName)},</p>
      <p style="margin:0 0 12px;">Your consultation with <strong>${escapeHtml(formatDoctorName(doctorName))}</strong> scheduled for <strong>${escapeHtml(date)} at ${escapeHtml(time)}</strong> has been ${isRejected ? 'declined by the doctor' : 'cancelled'}.</p>
      ${renderDetailsTable([
        { label: 'Dermatologist', value: formatDoctorName(doctorName) },
        { label: 'Scheduled Slot', value: `${date} at ${time}` },
        { label: 'Reason', value: reason || 'Not specified' },
        { label: 'Refund Status', value: refundPending ? 'Refund Pending' : 'No refund applicable' }
      ])}
      ${refundPending ? '<p style="margin:0 0 12px;color:#0369a1;">Your online consultation payment has been marked for refund and will be processed shortly.</p>' : ''}
      ${renderButton('Book Another Consultation', `${getClientUrl()}/consultation`)}
    `
  });
  const text = `Hi ${patientName},\n\nYour appointment with ${formatDoctorName(doctorName)} on ${date} at ${time} has been ${isRejected ? 'declined' : 'cancelled'}.${reason ? ` Reason: ${reason}` : ''}${refundPending ? ' Your consultation fee refund is pending.' : ''}`;
  return { subject, html, text, template: 'appointment_cancelled' };
};

// 9. Appointment Rescheduled
const appointmentRescheduled = ({ patientName, doctorName, date, time, consultationType }) => {
  const subject = `Appointment Rescheduled — ${formatDoctorName(doctorName)} (${date})`;
  const html = wrapLayout({
    preheader: `Your appointment has been rescheduled to ${date} at ${time}.`,
    heading: 'Appointment Rescheduled',
    badgeHtml: renderBadge('Rescheduled', 'blue'),
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi ${escapeHtml(patientName)},</p>
      <p style="margin:0 0 12px;">Your consultation with <strong>${escapeHtml(formatDoctorName(doctorName))}</strong> has been updated to a new date and time:</p>
      ${renderDetailsTable([
        { label: 'Dermatologist', value: formatDoctorName(doctorName) },
        { label: 'New Date & Time', value: `${date} at ${time}` },
        { label: 'Consultation Type', value: consultationType }
      ])}
      ${renderButton('View Updated Appointment', `${getClientUrl()}/consultation?tab=appointments`)}
    `
  });
  const text = `Hi ${patientName},\n\nYour appointment with ${formatDoctorName(doctorName)} (${consultationType}) has been rescheduled to ${date} at ${time}.`;
  return { subject, html, text, template: 'appointment_rescheduled' };
};

// 10. Online Payment Successful (General / Order / Appointment)
const onlinePaymentSuccess = ({ customerName, referenceId, description, amount, paymentMethod = 'Online Payment' }) => {
  const subject = `Payment Confirmation (${referenceId}) — GlowTrack`;
  const html = wrapLayout({
    preheader: `Payment of ${formatCurrency(amount)} received for ${referenceId}.`,
    heading: 'Online Payment Successful',
    badgeHtml: renderBadge('Payment Verified', 'green'),
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi ${escapeHtml(customerName)},</p>
      <p style="margin:0 0 12px;">We have successfully verified your payment. Here are your transaction details:</p>
      ${renderDetailsTable([
        { label: 'Reference / Receipt ID', value: referenceId },
        { label: 'Description', value: description },
        { label: 'Payment Method', value: paymentMethod },
        { label: 'Amount Paid', value: formatCurrency(amount) },
        { label: 'Status', value: 'Paid' }
      ])}
    `
  });
  const text = `Hi ${customerName},\n\nYour payment of ${formatCurrency(amount)} (${paymentMethod}) for ${description} (Ref: ${referenceId}) has been verified.`;
  return { subject, html, text, template: 'online_payment_success' };
};

// 11. Product Order Placed
const orderPlaced = ({ customerName, orderId, items = [], pricing = {}, paymentMethod, paymentStatus, shippingAddress = {} }) => {
  const subject = `Order Placed (${orderId}) — GlowTrack Apothecary`;
  const itemsHtml = items
    .map(
      (item) => `
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#0f172a;">
          ${escapeHtml(item.name)} <span style="color:#64748b;">&times; ${item.quantity}</span>
        </td>
        <td align="right" style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#0f172a;font-weight:600;">
          ${formatCurrency(item.itemTotal || item.unitPrice * item.quantity)}
        </td>
      </tr>`
    )
    .join('');

  const addrLine = [shippingAddress.houseFlat, shippingAddress.streetArea, shippingAddress.city, shippingAddress.state, shippingAddress.pinCode]
    .filter(Boolean)
    .join(', ');

  const html = wrapLayout({
    preheader: `Thank you for your GlowTrack order ${orderId}.`,
    heading: `Order Placed — ${orderId}`,
    badgeHtml: renderBadge(paymentStatus === 'Paid' ? 'Order Placed • Paid' : 'Order Placed • COD', paymentStatus === 'Paid' ? 'green' : 'blue'),
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi ${escapeHtml(customerName)},</p>
      <p style="margin:0 0 12px;">Thank you for ordering from <strong>GlowTrack Apothecary</strong>! We have received your order and will notify you as it progresses.</p>
      ${renderDetailsTable([
        { label: 'Order ID', value: orderId },
        { label: 'Payment Method', value: paymentMethod === 'COD' ? 'Cash on Delivery' : paymentMethod === 'WALLET' ? 'GlowTrack Wallet' : 'Online Payment' },
        { label: 'Payment Status', value: paymentStatus },
        { label: 'Delivery Address', value: addrLine }
      ])}
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin:14px 0;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">
        <thead>
          <tr style="background:#f8fafc;">
            <th align="left" style="padding:8px 10px;font-size:12px;color:#475569;border-bottom:1px solid #e2e8f0;">Item</th>
            <th align="right" style="padding:8px 10px;font-size:12px;color:#475569;border-bottom:1px solid #e2e8f0;">Total</th>
          </tr>
        </thead>
        <tbody>
          ${itemsHtml}
          <tr style="background:#f8fafc;">
            <td style="padding:10px;font-size:14px;font-weight:700;color:#0f172a;">Grand Total</td>
            <td align="right" style="padding:10px;font-size:14px;font-weight:700;color:#059669;">${formatCurrency(pricing.totalAmount)}</td>
          </tr>
        </tbody>
      </table>
      ${renderButton('Track Your Order', `${getClientUrl()}/orders/${orderId}/track`)}
    `
  });
  const text = `Hi ${customerName},\n\nYour GlowTrack order ${orderId} has been placed. Total: ${formatCurrency(pricing.totalAmount)} (${paymentMethod} - ${paymentStatus}). Track your order at ${getClientUrl()}/orders/${orderId}/track.`;
  return { subject, html, text, template: 'order_placed' };
};

// 12. Product Order Status Updates (Processing, Shipped, Out for Delivery, Delivered, Cancelled, Refunded)
const orderStatusUpdate = ({ customerName, orderId, status, description = '', courierName = '', trackingNumber = '', trackingUrl = '' }) => {
  const toneMap = {
    'Order Confirmed': 'blue',
    'Seller Processing': 'blue',
    'Packed': 'blue',
    'Shipped': 'blue',
    'In Transit': 'blue',
    'Reached Nearest Delivery Hub': 'blue',
    'Out for Delivery': 'amber',
    'Delivered': 'green',
    'Cancelled': 'red',
    'Returned': 'amber',
    'Refund Initiated': 'amber',
    'Refunded': 'green'
  };
  const badgeTone = toneMap[status] || 'blue';
  const subject = `Order ${orderId} Update: ${status} — GlowTrack`;

  const html = wrapLayout({
    preheader: `Your GlowTrack order ${orderId} is now: ${status}.`,
    heading: `Order ${status}`,
    badgeHtml: renderBadge(status, badgeTone),
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi ${escapeHtml(customerName)},</p>
      <p style="margin:0 0 12px;">${escapeHtml(description || `Your GlowTrack order (${orderId}) status has been updated to ${status}.`)}</p>
      ${renderDetailsTable([
        { label: 'Order ID', value: orderId },
        { label: 'Current Status', value: status },
        { label: 'Courier Partner', value: courierName },
        { label: 'Tracking Number', value: trackingNumber }
      ])}
      ${trackingUrl ? renderButton('Track Shipment', trackingUrl) : renderButton('View Order Timeline', `${getClientUrl()}/orders/${orderId}/track`)}
    `
  });
  const text = `Hi ${customerName},\n\nYour GlowTrack order ${orderId} status is now: ${status}. ${description}${trackingNumber ? ` Tracking #: ${trackingNumber}` : ''} View timeline: ${getClientUrl()}/orders/${orderId}/track`;
  return { subject, html, text, template: 'order_status_update' };
};

// 13. Prescription Available
const prescriptionAvailable = ({ patientName, doctorName, diagnosis, generalAdvice = '' }) => {
  const subject = `New Prescription Available from ${formatDoctorName(doctorName)} — GlowTrack`;
  const html = wrapLayout({
    preheader: `${formatDoctorName(doctorName)} has issued a new skincare prescription for you.`,
    heading: 'Your Prescription Is Ready',
    badgeHtml: renderBadge('Prescription Available', 'green'),
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi ${escapeHtml(patientName)},</p>
      <p style="margin:0 0 12px;"><strong>${escapeHtml(formatDoctorName(doctorName))}</strong> has issued a new clinical skincare prescription and routine recommendations for your account.</p>
      ${renderDetailsTable([
        { label: 'Prescribing Doctor', value: formatDoctorName(doctorName) },
        { label: 'Diagnosis', value: diagnosis },
        { label: 'Doctor Advice', value: generalAdvice }
      ])}
      <p style="margin:0 0 8px;">Your recommended AM/PM skincare products have also been added to your GlowTrack shelf.</p>
      ${renderButton('View Full Prescription', `${getClientUrl()}/consultation?tab=prescriptions`)}
    `
  });
  const text = `Hi ${patientName},\n\n${formatDoctorName(doctorName)} has issued a new prescription (Diagnosis: ${diagnosis}). View your full prescription and routine at ${getClientUrl()}/consultation?tab=prescriptions.`;
  return { subject, html, text, template: 'prescription_available' };
};

// 14. Pharmacy Notifications
const pharmacyNewPrescription = ({ pharmacistName, prescriptionCode, doctorName, patientName, itemCount }) => {
  const subject = `New Prescription (${prescriptionCode}) — GlowTrack Pharmacy`;
  const html = wrapLayout({
    heading: `New Prescription Received (${prescriptionCode})`,
    badgeHtml: renderBadge('Pharmacy Queue', 'blue'),
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi ${escapeHtml(pharmacistName || 'Pharmacist')},</p>
      <p style="margin:0 0 12px;">A finalized prescription has been sent to the clinic pharmacy for review and dispensing.</p>
      ${renderDetailsTable([
        { label: 'Prescription Code', value: prescriptionCode },
        { label: 'Prescribing Doctor', value: formatDoctorName(doctorName) },
        { label: 'Patient', value: patientName },
        { label: 'Prescribed Items', value: String(itemCount || 1) }
      ])}
    `
  });
  const text = `New Prescription ${prescriptionCode} from ${formatDoctorName(doctorName)} for ${patientName} (${itemCount || 1} item(s)) is ready in the pharmacy queue.`;
  return { subject, html, text, template: 'pharmacy_new_prescription' };
};

const pharmacyReadyForCollection = ({ patientName, prescriptionCode, billNumber, totalAmount }) => {
  const subject = `Medicines Ready for Collection (${prescriptionCode}) — GlowTrack`;
  const html = wrapLayout({
    heading: 'Your Medicines Are Ready',
    badgeHtml: renderBadge('Ready for Collection', 'green'),
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi ${escapeHtml(patientName)},</p>
      <p style="margin:0 0 12px;">Your prescribed medicines for <strong>${escapeHtml(prescriptionCode)}</strong> have been prepared at the GlowTrack clinic pharmacy.</p>
      ${renderDetailsTable([
        { label: 'Prescription Code', value: prescriptionCode },
        { label: 'Bill Number', value: billNumber },
        { label: 'Total Amount', value: formatCurrency(totalAmount) }
      ])}
    `
  });
  const text = `Hi ${patientName},\n\nYour medicines for prescription ${prescriptionCode} (Bill: ${billNumber}, Total: ${formatCurrency(totalAmount)}) are ready for collection at the GlowTrack clinic pharmacy.`;
  return { subject, html, text, template: 'pharmacy_ready_for_collection' };
};

const pharmacyPartialDispense = ({ patientName, prescriptionCode, dispensedSummary, pendingSummary }) => {
  const subject = `Partial Dispensing Update (${prescriptionCode}) — GlowTrack`;
  const html = wrapLayout({
    heading: 'Partial Medicine Dispensing Update',
    badgeHtml: renderBadge('Partially Dispensed', 'amber'),
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi ${escapeHtml(patientName)},</p>
      <p style="margin:0 0 12px;">Part of your prescription <strong>${escapeHtml(prescriptionCode)}</strong> has been dispensed. Remaining items are awaiting stock replenishment.</p>
      ${renderDetailsTable([
        { label: 'Prescription Code', value: prescriptionCode },
        { label: 'Dispensed Now', value: dispensedSummary },
        { label: 'Remaining', value: pendingSummary }
      ])}
    `
  });
  const text = `Hi ${patientName},\n\nPrescription ${prescriptionCode} was partially dispensed.\nDispensed: ${dispensedSummary}\nRemaining: ${pendingSummary}`;
  return { subject, html, text, template: 'pharmacy_partial_dispense' };
};

const pharmacyMedicineUnavailable = ({ recipientName, prescriptionCode, medicineName, reason }) => {
  const subject = `Medicine Unavailable (${prescriptionCode}) — GlowTrack Pharmacy`;
  const html = wrapLayout({
    heading: 'Medicine Currently Unavailable',
    badgeHtml: renderBadge('Stock Unavailable', 'red'),
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi ${escapeHtml(recipientName)},</p>
      <p style="margin:0 0 12px;">The prescribed medicine <strong>${escapeHtml(medicineName)}</strong> for prescription <strong>${escapeHtml(prescriptionCode)}</strong> is currently unavailable in the clinic pharmacy.</p>
      ${renderDetailsTable([
        { label: 'Prescription Code', value: prescriptionCode },
        { label: 'Medicine', value: medicineName },
        { label: 'Notes', value: reason || 'Out of stock or awaiting restock' }
      ])}
    `
  });
  const text = `Hi ${recipientName},\n\nMedicine "${medicineName}" for prescription ${prescriptionCode} is currently unavailable. ${reason || ''}`;
  return { subject, html, text, template: 'pharmacy_medicine_unavailable' };
};

const pharmacyPrescriptionCancelled = ({ recipientName, prescriptionCode, reason }) => {
  const subject = `Prescription Cancelled (${prescriptionCode}) — GlowTrack`;
  const html = wrapLayout({
    heading: 'Prescription Cancelled',
    badgeHtml: renderBadge('Cancelled', 'red'),
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi ${escapeHtml(recipientName)},</p>
      <p style="margin:0 0 12px;">Prescription <strong>${escapeHtml(prescriptionCode)}</strong> has been cancelled by the prescribing doctor.</p>
      ${renderDetailsTable([
        { label: 'Prescription Code', value: prescriptionCode },
        { label: 'Reason', value: reason || 'Cancelled by doctor' }
      ])}
    `
  });
  const text = `Hi ${recipientName},\n\nPrescription ${prescriptionCode} has been cancelled. Reason: ${reason || 'Cancelled by doctor'}.`;
  return { subject, html, text, template: 'pharmacy_prescription_cancelled' };
};

const pharmacyPaymentConfirmed = ({ patientName, billNumber, prescriptionCode, totalAmount, paymentMethod }) => {
  const subject = `Pharmacy Payment Confirmed (${billNumber}) — GlowTrack`;
  const html = wrapLayout({
    heading: 'Pharmacy Payment Received',
    badgeHtml: renderBadge('Paid', 'green'),
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi ${escapeHtml(patientName)},</p>
      <p style="margin:0 0 12px;">Your clinic pharmacy payment has been confirmed.</p>
      ${renderDetailsTable([
        { label: 'Bill Number', value: billNumber },
        { label: 'Prescription Code', value: prescriptionCode },
        { label: 'Payment Method', value: paymentMethod },
        { label: 'Amount Paid', value: formatCurrency(totalAmount) }
      ])}
    `
  });
  const text = `Hi ${patientName},\n\nYour pharmacy payment of ${formatCurrency(totalAmount)} via ${paymentMethod} (Bill: ${billNumber}, Rx: ${prescriptionCode}) is confirmed.`;
  return { subject, html, text, template: 'pharmacy_payment_confirmed' };
};

const pharmacyCollectionCompleted = ({ patientName, prescriptionCode }) => {
  const subject = `Medicines Collected (${prescriptionCode}) — GlowTrack`;
  const html = wrapLayout({
    heading: 'Medicine Collection Completed',
    badgeHtml: renderBadge('Dispensed & Collected', 'green'),
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi ${escapeHtml(patientName)},</p>
      <p style="margin:0 0 12px;">Your medicines for prescription <strong>${escapeHtml(prescriptionCode)}</strong> have been marked as collected.</p>
    `
  });
  const text = `Hi ${patientName},\n\nYour medicines for prescription ${prescriptionCode} have been collected from GlowTrack Clinic Pharmacy.`;
  return { subject, html, text, template: 'pharmacy_collection_completed' };
};

// 15. Test Email Template
const testEmail = ({ recipient }) => {
  const subject = 'GlowTrack Notification Check';
  const sentAt = new Date().toUTCString();
  const html = wrapLayout({
    heading: 'GlowTrack Email Delivery Check',
    badgeHtml: renderBadge('Verified', 'green'),
    bodyHtml: `
      <p style="margin:0 0 12px;">Hello,</p>
      <p style="margin:0 0 12px;">This message confirms that your GlowTrack notification service is connected and able to deliver formatted account, appointment, and order updates.</p>
      ${renderDetailsTable([
        { label: 'Sender', value: 'GlowTrack' },
        { label: 'Recipient', value: recipient },
        { label: 'Sent At', value: sentAt }
      ])}
    `
  });
  const text = [
    'GlowTrack Email Delivery Check',
    '',
    'Hello,',
    'This message confirms that your GlowTrack notification service is connected and able to deliver formatted account, appointment, and order updates.',
    '',
    'Sender: GlowTrack',
    `Recipient: ${recipient}`,
    `Sent At: ${sentAt}`
  ].join('\n');
  return { subject, html, text, template: 'test_email' };
};

module.exports = {
  welcomePatient,
  passwordReset,
  appointmentRequestReceived,
  doctorNewAppointmentRequest,
  appointmentApproved,
  appointmentConfirmed,
  payAtClinicConfirmation,
  clinicPaymentReceived,
  appointmentCancelled,
  appointmentRescheduled,
  onlinePaymentSuccess,
  prescriptionAvailable,
  pharmacyNewPrescription,
  pharmacyReadyForCollection,
  pharmacyPartialDispense,
  pharmacyMedicineUnavailable,
  pharmacyPrescriptionCancelled,
  pharmacyPaymentConfirmed,
  pharmacyCollectionCompleted,
  testEmail
};
