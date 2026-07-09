const mongoose = require('mongoose');

const privacyRightSchema = new mongoose.Schema({
  enabled: { type: Boolean, default: true },
  url: { type: String, default: '' }
}, { _id: false });

const privacyCenterSchema = new mongoose.Schema({
  language: { type: String, default: 'English - en' },
  title: { type: String, default: 'Privacy Centre' },
  policyUrl: { type: String, default: '' },
  introduction: { type: String, default: '' },
  privacyRights: {
    accessPersonalData: { type: privacyRightSchema, default: () => ({ enabled: true, url: '' }) },
    correctionOfData: { type: privacyRightSchema, default: () => ({ enabled: true, url: '' }) },
    erasePersonalData: { type: privacyRightSchema, default: () => ({ enabled: true, url: '' }) },
    withdrawConsent: { type: privacyRightSchema, default: () => ({ enabled: true, url: '' }) },
    submitGrievance: { type: privacyRightSchema, default: () => ({ enabled: true, url: '' }) },
    nominateRepresentative: { type: privacyRightSchema, default: () => ({ enabled: true, url: '' }) },
    escalateToDpb: { type: privacyRightSchema, default: () => ({ enabled: true, url: '' }) }
  }
}, { timestamps: true });

module.exports = mongoose.model('PrivacyCenter', privacyCenterSchema);
