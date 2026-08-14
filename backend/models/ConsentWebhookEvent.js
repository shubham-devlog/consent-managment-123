const mongoose = require('mongoose');

// dispatchId is DA's delivery id. A unique index makes webhook retries safe.
const consentWebhookEventSchema = new mongoose.Schema({
  dispatchId: { type: String, required: true, unique: true, index: true },
  event: { type: String, required: true },
  referenceId: { type: String, required: true, index: true },
  transactionId: { type: String },
  occurredAt: { type: Date, required: true },
  receivedAt: { type: Date, default: Date.now },
  headers: { type: mongoose.Schema.Types.Mixed },
  payload: { type: mongoose.Schema.Types.Mixed, required: true },
}, { timestamps: true });

module.exports = mongoose.model('ConsentWebhookEvent', consentWebhookEventSchema);
