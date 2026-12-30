const Notification = require('../models/Notification');
const User = require('../models/User');
const { sendEmail } = require('./emailService');
const emailTemplates = require('../utils/emailTemplates');

const notifyUsers = async ({ userIds = [], title, message, type = 'Notice', link = '' }) => {
  if (!userIds.length) return;
  try {
    await Notification.insertMany(
      userIds.map((uid) => ({
        userId: uid,
        title,
        message,
        type,
        link
      }))
    );
  } catch (err) {
    console.error('Pharmacy Notification Error:', err.message);
  }
};

const notifyPharmacistsNewPrescription = async ({ prescription, doctorName, patientName }) => {
  try {
    const pharmacists = await User.find({ role: 'pharmacist', status: 'active' }).select('_id name email').lean();
    if (!pharmacists.length) return;

    await notifyUsers({
      userIds: pharmacists.map((p) => p._id),
      title: `New Prescription: ${prescription.prescriptionCode}`,
      message: `${doctorName} issued a prescription for ${patientName} (${prescription.items?.length || 0} item(s)).`,
      type: 'Notice',
      link: `/pharmacy/prescriptions/${prescription._id}`
    });

    for (const ph of pharmacists) {
      if (!ph.email) continue;
      const tpl = emailTemplates.pharmacyNewPrescription({
        pharmacistName: ph.name,
        prescriptionCode: prescription.prescriptionCode,
        doctorName,
        patientName,
        itemCount: prescription.items?.length || 1
      });
      sendEmail({
        to: ph.email,
        subject: tpl.subject,
        html: tpl.html,
        text: tpl.text,
        template: tpl.template,
        eventKey: `pharm_new_rx_${prescription._id}_${ph._id}`,
        metadata: { prescriptionId: prescription._id.toString() }
      }).catch(() => {});
    }
  } catch (err) {
    console.error('Notify Pharmacists Error:', err.message);
  }
};

const notifyPatientReadyForCollection = async ({ patient, prescription, bill }) => {
  try {
    await notifyUsers({
      userIds: [patient._id],
      title: `Medicines Ready: ${prescription.prescriptionCode}`,
      message: `Your prescription medicines (Bill ${bill.billNumber}, ₹${bill.totalAmount.toFixed(2)}) are ready for collection at the pharmacy.`,
      type: 'Notice',
      link: '/consultation?tab=prescriptions'
    });

    if (patient.email) {
      const tpl = emailTemplates.pharmacyReadyForCollection({
        patientName: patient.name,
        prescriptionCode: prescription.prescriptionCode,
        billNumber: bill.billNumber,
        totalAmount: bill.totalAmount
      });
      sendEmail({
        to: patient.email,
        subject: tpl.subject,
        html: tpl.html,
        text: tpl.text,
        template: tpl.template,
        eventKey: `pharm_ready_${bill._id}`,
        metadata: { prescriptionId: prescription._id.toString(), billId: bill._id.toString() }
      }).catch(() => {});
    }
  } catch (err) {
    console.error('Notify Ready Error:', err.message);
  }
};

const notifyPatientPartialDispense = async ({ patient, prescription, dispensedSummary, pendingSummary, billId }) => {
  try {
    await notifyUsers({
      userIds: [patient._id],
      title: `Partial Dispensing: ${prescription.prescriptionCode}`,
      message: `Dispensed: ${dispensedSummary}. Pending: ${pendingSummary}.`,
      type: 'Notice',
      link: '/consultation?tab=prescriptions'
    });

    if (patient.email) {
      const tpl = emailTemplates.pharmacyPartialDispense({
        patientName: patient.name,
        prescriptionCode: prescription.prescriptionCode,
        dispensedSummary,
        pendingSummary
      });
      sendEmail({
        to: patient.email,
        subject: tpl.subject,
        html: tpl.html,
        text: tpl.text,
        template: tpl.template,
        eventKey: `pharm_partial_${billId}`,
        metadata: { prescriptionId: prescription._id.toString(), billId: String(billId) }
      }).catch(() => {});
    }
  } catch (err) {
    console.error('Notify Partial Dispense Error:', err.message);
  }
};

const notifyMedicineUnavailable = async ({ patient, doctor, prescription, medicineName, reason }) => {
  try {
    const targets = [patient?._id, doctor?._id].filter(Boolean);
    await notifyUsers({
      userIds: targets,
      title: `Medicine Unavailable: ${prescription.prescriptionCode}`,
      message: `${medicineName} is currently unavailable in the clinic pharmacy. ${reason || ''}`.trim(),
      type: 'Notice',
      link: '/consultation?tab=prescriptions'
    });

    for (const person of [patient, doctor].filter(Boolean)) {
      if (!person.email) continue;
      const tpl = emailTemplates.pharmacyMedicineUnavailable({
        recipientName: person.name,
        prescriptionCode: prescription.prescriptionCode,
        medicineName,
        reason
      });
      sendEmail({
        to: person.email,
        subject: tpl.subject,
        html: tpl.html,
        text: tpl.text,
        template: tpl.template,
        eventKey: `pharm_unavail_${prescription._id}_${person._id}_${Date.now()}`,
        metadata: { prescriptionId: prescription._id.toString() }
      }).catch(() => {});
    }
  } catch (err) {
    console.error('Notify Unavailable Error:', err.message);
  }
};

const notifyPrescriptionCancelled = async ({ patient, prescription, reason }) => {
  try {
    const pharmacists = await User.find({ role: 'pharmacist', status: 'active' }).select('_id name email').lean();
    const userIds = [patient?._id, ...pharmacists.map((p) => p._id)].filter(Boolean);

    await notifyUsers({
      userIds,
      title: `Prescription Cancelled: ${prescription.prescriptionCode}`,
      message: `Prescription ${prescription.prescriptionCode} has been cancelled. ${reason || ''}`.trim(),
      type: 'Notice',
      link: '/consultation?tab=prescriptions'
    });

    for (const person of [patient, ...pharmacists].filter(Boolean)) {
      if (!person.email) continue;
      const tpl = emailTemplates.pharmacyPrescriptionCancelled({
        recipientName: person.name,
        prescriptionCode: prescription.prescriptionCode,
        reason
      });
      sendEmail({
        to: person.email,
        subject: tpl.subject,
        html: tpl.html,
        text: tpl.text,
        template: tpl.template,
        eventKey: `pharm_cancel_${prescription._id}_${person._id}`,
        metadata: { prescriptionId: prescription._id.toString() }
      }).catch(() => {});
    }
  } catch (err) {
    console.error('Notify Cancelled Error:', err.message);
  }
};

const notifyPharmacyPaymentConfirmed = async ({ patient, bill, prescriptionCode }) => {
  try {
    if (!patient?._id) return;
    await notifyUsers({
      userIds: [patient._id],
      title: `Pharmacy Payment Confirmed: ${bill.billNumber}`,
      message: `Payment of ₹${Number(bill.totalAmount || 0).toFixed(2)} via ${bill.paymentMethod} confirmed for ${prescriptionCode || 'your prescription'}.`,
      type: 'Payment',
      link: '/consultation?tab=prescriptions'
    });
    if (patient.email) {
      const tpl = emailTemplates.pharmacyPaymentConfirmed({
        patientName: patient.name,
        billNumber: bill.billNumber,
        prescriptionCode: prescriptionCode || '—',
        totalAmount: bill.totalAmount,
        paymentMethod: bill.paymentMethod
      });
      sendEmail({
        to: patient.email,
        subject: tpl.subject,
        html: tpl.html,
        text: tpl.text,
        template: tpl.template,
        eventKey: `pharm_paid_${bill._id}`,
        metadata: { billId: bill._id.toString() }
      }).catch(() => {});
    }
  } catch (err) {
    console.error('Notify Payment Confirmed Error:', err.message);
  }
};

const notifyMedicineCollectionCompleted = async ({ patient, prescription }) => {
  try {
    if (!patient?._id) return;
    await notifyUsers({
      userIds: [patient._id],
      title: `Medicines Collected: ${prescription.prescriptionCode}`,
      message: `Your medicines for ${prescription.prescriptionCode} have been collected.`,
      type: 'Notice',
      link: '/consultation?tab=prescriptions'
    });
    if (patient.email) {
      const tpl = emailTemplates.pharmacyCollectionCompleted({
        patientName: patient.name,
        prescriptionCode: prescription.prescriptionCode
      });
      sendEmail({
        to: patient.email,
        subject: tpl.subject,
        html: tpl.html,
        text: tpl.text,
        template: tpl.template,
        eventKey: `pharm_collected_${prescription._id}`,
        metadata: { prescriptionId: prescription._id.toString() }
      }).catch(() => {});
    }
  } catch (err) {
    console.error('Notify Collection Error:', err.message);
  }
};

const notifyDoctorSubstitutionRequested = async ({ doctor, prescription, suggestedMedicineName, reason }) => {
  try {
    if (!doctor?._id) return;
    await notifyUsers({
      userIds: [doctor._id],
      title: `Substitution Requested: ${prescription.prescriptionCode}`,
      message: `Pharmacy requested substitution with ${suggestedMedicineName}. Reason: ${reason || 'Out of stock'}`,
      type: 'Notice',
      link: '/doctor/prescriptions'
    });
  } catch (err) {
    console.error('Notify Substitution Error:', err.message);
  }
};

module.exports = {
  notifyPharmacistsNewPrescription,
  notifyPatientReadyForCollection,
  notifyPatientPartialDispense,
  notifyMedicineUnavailable,
  notifyPrescriptionCancelled,
  notifyPharmacyPaymentConfirmed,
  notifyMedicineCollectionCompleted,
  notifyDoctorSubstitutionRequested
};
