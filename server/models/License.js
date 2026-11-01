const mongoose = require('mongoose');

const licenseSchema = new mongoose.Schema({
  key: { 
    type: String, 
    required: true, 
    unique: true, 
    uppercase: true, 
    trim: true,
    index: true 
  },
  contractorName: { 
    type: String, 
    required: true, 
    trim: true 
  },
  companyName: { 
    type: String, 
    default: 'MTS Decor',
    trim: true 
  },
  tier: { 
    type: String, 
    enum: ['STARTER', 'PRO', 'TEAM', 'ENTERPRISE', 'LIFETIME'], 
    default: 'PRO' 
  },
  maxDevices: { 
    type: Number, 
    default: 3 
  },
  activatedDevices: [{
    deviceId: { type: String, required: true },
    deviceName: { type: String, default: 'Desktop PC' },
    platform: { type: String, default: 'Windows / Web' },
    activatedAt: { type: Date, default: Date.now },
    lastSeenAt: { type: Date, default: Date.now },
    ip: { type: String, default: '' }
  }],
  expiresAt: { 
    type: Date, 
    default: null // null means Lifetime / Never expires
  },
  active: { 
    type: Boolean, 
    default: true 
  },
  notes: { 
    type: String, 
    default: '' 
  },
  createdBy: {
    type: String,
    default: 'admin'
  }
}, { timestamps: true });

module.exports = mongoose.model('License', licenseSchema);

