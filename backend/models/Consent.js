const mongoose = require('mongoose');

// One current consent record per DA reference. The full DA response is kept
// separately from the webhook audit trail so it can be removed on data.deleted.
const consentSchema = new mongoose.Schema({
  referenceId: { type: String, required: true, unique: true, index: true },
  transactionId: { type: String, index: true },
  status: {
    type: String,
    required: true,
    enum: ['created', 'granted', 'withdrawn', 'expiry_reminder', 'expired', 'deleted'],
  },
  processingAllowed: { type: Boolean, default: false },
  purposes: { type: [String], default: [] },
  tags: { type: [String], default: [] },
  lastEventAt: { type: Date, required: true },
  details: { type: mongoose.Schema.Types.Mixed },
  detailsFetchedAt: { type: Date },
}, { timestamps: true });

module.exports = mongoose.model('Consent', consentSchema);
