/**
 * Sanitize Company document for client consumption (never leaks API secrets).
 */
function serializeCompanyProfile(company) {
  if (!company) return null;
  return {
    id: company._id,
    name: company.name || 'MTS DECOR',
    slug: company.slug || 'mts-decor',
    logo: company.logo || '/mtsdecor.png',
    tagline: company.tagline || 'Civil & Interior Turnkey Contracting Specialist',
    address: company.address || '',
    phone: company.phone || '',
    email: company.email || '',
    gstin: company.gstin || '',
    panNumber: company.panNumber || '',
    sacCode: company.sacCode || '9954',
    bankName: company.bankName || '',
    accountNo: company.accountNo || '',
    ifscCode: company.ifscCode || '',
    branch: company.branch || '',
    signatureDataUrl: company.signatureDataUrl || '',
    ownerName: company.ownerName || 'HITESH SUTHAR',
    hasGeminiKey: Boolean(company.geminiApiKey || process.env.GEMINI_API_KEY),
  };
}

module.exports = { serializeCompanyProfile };
