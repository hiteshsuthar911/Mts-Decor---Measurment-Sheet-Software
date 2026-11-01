# 🔑 License Key Activation — First Launch Guide

## How the MTS Decor License System Works

```
┌─────────────────────────────────────────────────────┐
│              FIRST TIME on a new device              │
│                                                     │
│  Enter License Key: MTS-XXXX-XXXX-XXXX-XXXX        │
│  Enter Password:    ••••••••••                      │
│                                                     │
│  ✓ Key validated against License Server             │
│  ✓ Device fingerprint registered                    │
│  ✓ Activation token stored locally (encrypted)      │
└─────────────────────────────────────────────────────┘
                        ↓
┌─────────────────────────────────────────────────────┐
│           EVERY login after that (same device)      │
│                                                     │
│  Enter Password only: ••••••••••                   │
│                                                     │
│  ✓ Local token verified                             │
│  ✓ Logs in instantly                                │
└─────────────────────────────────────────────────────┘
```

---

## License Key Format

```
MTS-XXXX-XXXX-XXXX-XXXX
│    │
│    └── 16 alphanumeric characters (A–Z, 0–9)
└── MTS Decor prefix
```

**Example:** `MTS-A3KP-9X2L-WQ8R-47YZ`

---

## License Types (Planned Tiers)

| Tier        | Devices | Projects | Users | Price (Suggested) |
|-------------|---------|----------|-------|-------------------|
| **Starter** | 1       | 10       | 1     | ₹999/year         |
| **Pro**     | 3       | Unlimited| 3     | ₹2,499/year       |
| **Team**    | 10      | Unlimited| 10    | ₹5,999/year       |
| **Enterprise** | Unlimited | Unlimited | Unlimited | Custom |

---

## What is a Device Fingerprint?

When you activate, the app generates a **hardware fingerprint** using:
- CPU ID
- MAC Address (network card)
- Disk serial number
- OS install ID

This fingerprint is **hashed** (not stored in plain form) and tied to your
license key. If you move to a new PC, contact admin to re-activate.

---

## Getting a License Key

1. Visit the **MTS Admin License Portal** (see `license-portal/` folder)
2. Admin creates a new license → System generates a unique key
3. Admin shares the key with the contractor/user
4. User enters the key on first launch

---

## Troubleshooting

| Issue                        | Fix                                              |
|------------------------------|--------------------------------------------------|
| "Invalid License Key"        | Double-check key format; no spaces               |
| "Device limit reached"       | Contact admin to free up a device slot           |
| "License Expired"            | Contact admin to renew subscription              |
| "Cannot verify license"      | Check internet connection; try again             |
| Reinstalled on same PC       | Same key works — fingerprint matches             |
| Moved to new PC              | Admin must revoke old device & issue new token   |

