# 🔐 MTS Decor — License Key Admin Portal

A **separate standalone admin web app** for generating, managing, and
revoking license keys for the MTS Decor desktop software.

---

## 📁 Structure (Planned)

```
license-portal/
├── src/                     ← React frontend (Admin UI)
│   ├── pages/
│   │   ├── Dashboard.jsx    ← Overview: active keys, expirations
│   │   ├── GenerateKey.jsx  ← Create new license key
│   │   ├── ManageKeys.jsx   ← List, search, revoke, extend keys
│   │   └── Activations.jsx  ← See which devices activated which key
│   └── App.jsx
│
├── server/                  ← Express API (License Server)
│   ├── models/
│   │   ├── License.js       ← License key schema
│   │   └── Activation.js    ← Device activation records
│   ├── routes/
│   │   ├── generate.js      ← POST /api/license/generate
│   │   ├── validate.js      ← POST /api/license/validate
│   │   ├── activate.js      ← POST /api/license/activate
│   │   └── revoke.js        ← POST /api/license/revoke
│   └── index.js
│
├── public/
└── README.md
```

---

## 🔑 How License Keys Work

### Generation Flow (Admin Side)
```
Admin Portal
   │
   ├── Admin fills: Contractor Name, Tier, Expiry, Max Devices
   │
   ├── Server generates:
   │    key = "MTS-" + crypto.randomBytes(8).toString('hex').toUpperCase()
   │    Stored in DB with: { key, contractor, tier, maxDevices, expiresAt, active: true }
   │
   └── Admin copies key → shares with contractor
```

### Activation Flow (User/Desktop App Side)
```
Desktop App (First Launch)
   │
   ├── User enters: License Key + Password
   │
   ├── App sends to License Server:
   │    POST /api/license/activate
   │    { key, deviceFingerprint, password }
   │
   ├── License Server checks:
   │    ✓ Key exists and is active
   │    ✓ Key not expired
   │    ✓ Device count < maxDevices
   │    ✓ Password matches contractor account
   │
   ├── Server responds:
   │    { success: true, token: "JWT_ACTIVATION_TOKEN", contractorId, tier }
   │
   └── App stores token encrypted in local storage
       (Future logins: token verified locally — no key re-entry needed)
```

### Login Flow (After Activation)
```
Desktop App (Subsequent Logins)
   │
   ├── User enters: Password only
   │
   ├── App checks local encrypted activation token
   │    ✓ Token exists → verify it (JWT signature check)
   │    ✓ Not expired → proceed
   │
   └── App logs in using stored contractor ID + password
```

---

## 🛡️ Security Design

| Concern                     | Solution                                              |
|-----------------------------|-------------------------------------------------------|
| Key brute-force             | Rate limit: 5 attempts/hour per IP                    |
| Key sharing                 | Device fingerprint ties key to hardware               |
| Token theft                 | Token encrypted with `electron-store` + OS keychain   |
| License server downtime     | Tokens have offline grace period (7 days)             |
| Key forgery                 | Keys are server-side validated (not self-signed)      |

---

## 🌐 Deployment Plan

| Component       | Where                          | Tech               |
|-----------------|--------------------------------|--------------------|
| License Portal  | `license.mtsdecor.in`          | React + Node.js    |
| License DB      | MongoDB Atlas (separate cluster)| MongoDB           |
| License API     | Render / Railway               | Express.js         |
| Admin Auth      | Separate admin password        | bcrypt + JWT       |

---

## 📋 License Key Schema (MongoDB)

```js
{
  key: "MTS-A3KP-9X2L-WQ8R-47YZ",     // Unique license key
  contractorName: "Hitesh Suthar",      // Who it's for
  email: "hitesh@example.com",          // Contact email
  tier: "Pro",                          // Starter / Pro / Team / Enterprise
  maxDevices: 3,                        // How many PCs can activate
  activatedDevices: [                   // Array of activated device fingerprints
    {
      fingerprint: "sha256:abc123...",
      activatedAt: "2026-11-01T...",
      platform: "win32",
      hostname: "HITESH-PC"
    }
  ],
  expiresAt: "2027-11-01T00:00:00Z",   // Expiry date
  active: true,                          // Can be revoked by admin
  createdAt: "2026-11-01T...",
  createdBy: "admin"
}
```

---

## 🚀 Quick Start (Build This Portal)

> **Status:** Design phase — not yet built

To build this portal, run:
```bash
cd license-portal
npm install
npm run dev       # Admin UI on http://localhost:5174
npm run server    # License API on http://localhost:5002
```

---

## 📞 Admin Access

The license portal is **only accessible to MTS Decor admins**.
No public signup — admin creates all accounts manually.

