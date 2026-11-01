// ══════════════════════════════════════════════════════════════════════
// MTS DECOR BRAND PORTAL — INTERACTIVE CORE
// ══════════════════════════════════════════════════════════════════════

document.addEventListener('DOMContentLoaded', () => {
  initLiveCalculator();
  initCopyKey();
});

// ── 1. Interactive Civil Rate & Measurement Calculator ──
function initLiveCalculator() {
  const unitSelect = document.getElementById('calc-unit');
  const qtyInput   = document.getElementById('calc-qty');
  const lenInput   = document.getElementById('calc-len');
  const htInput    = document.getElementById('calc-ht');
  const rateInput  = document.getElementById('calc-rate');
  const gstSelect  = document.getElementById('calc-gst');

  const outQty     = document.getElementById('out-qty');
  const outUnit    = document.getElementById('out-unit');
  const outNet     = document.getElementById('out-net');
  const outWords   = document.getElementById('out-words');

  if (!unitSelect || !qtyInput) return;

  function recalculate() {
    const unit = unitSelect.value || 'SFT';
    const qty  = Math.max(0, parseFloat(qtyInput.value) || 0);
    const len  = Math.max(0, parseFloat(lenInput.value) || 0);
    const ht   = Math.max(0, parseFloat(htInput.value) || 0);
    const rate = Math.max(0, parseFloat(rateInput.value) || 0);
    const gst  = Math.max(0, parseFloat(gstSelect.value) || 0);

    let calculatedQty = 0;
    if (unit === 'SFT') {
      calculatedQty = qty * len * ht;
    } else if (unit === 'RFT') {
      calculatedQty = qty * len;
    } else {
      // NOS
      calculatedQty = qty;
    }

    const subtotal = calculatedQty * rate;
    const gstAmount = (subtotal * gst) / 100;
    const grandTotal = subtotal + gstAmount;

    if (outQty) outQty.textContent = calculatedQty.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (outUnit) outUnit.textContent = unit;
    if (outNet) outNet.textContent = '₹ ' + grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (outWords) outWords.textContent = numberToIndianWords(grandTotal);
  }

  [unitSelect, qtyInput, lenInput, htInput, rateInput, gstSelect].forEach(el => {
    if (el) el.addEventListener('input', recalculate);
  });

  // Pre-trigger
  recalculate();
}

// ── 2. Indian Currency to Words ──
function numberToIndianWords(amount) {
  const val = parseFloat(amount);
  if (isNaN(val) || val <= 0) return 'Rupees Zero Only';

  const rounded = Math.round((val + Number.EPSILON) * 100) / 100;
  const rupees = Math.floor(rounded);
  const paise = Math.round((rounded - rupees) * 100);

  const units = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function convertGroup(n) {
    let str = '';
    if (n >= 100) {
      str += units[Math.floor(n / 100)] + ' Hundred ';
      n %= 100;
    }
    if (n >= 20) {
      str += tens[Math.floor(n / 10)] + ' ';
      n %= 10;
    }
    if (n > 0) str += units[n] + ' ';
    return str.trim();
  }

  function convertNum(n) {
    if (n === 0) return 'Zero';
    let rem = n;
    let res = '';

    const cr = Math.floor(rem / 10000000);
    if (cr > 0) { res += convertGroup(cr) + ' Crore '; rem %= 10000000; }

    const lk = Math.floor(rem / 100000);
    if (lk > 0) { res += convertGroup(lk) + ' Lakh '; rem %= 100000; }

    const th = Math.floor(rem / 1000);
    if (th > 0) { res += convertGroup(th) + ' Thousand '; rem %= 1000; }

    if (rem > 0) { res += convertGroup(rem) + ' '; }
    return res.trim();
  }

  let words = `Rupees ${convertNum(rupees)}`;
  if (paise > 0) {
    words += ` and Paise ${convertGroup(paise)}`;
  }
  return words + ' Only';
}

// ── 3. Copy License Key Toast ──
function initCopyKey() {
  const copyBtn = document.getElementById('btn-copy-license');
  if (!copyBtn) return;

  copyBtn.addEventListener('click', () => {
    const key = copyBtn.getAttribute('data-key') || 'MTS-PRO-2026-HITESH-LIFETIME';
    navigator.clipboard.writeText(key).then(() => {
      const originalText = copyBtn.innerHTML;
      copyBtn.innerHTML = '✓ Copied to Clipboard';
      copyBtn.style.background = '#10b981';
      copyBtn.style.color = '#ffffff';
      setTimeout(() => {
        copyBtn.innerHTML = originalText;
        copyBtn.style.background = '';
        copyBtn.style.color = '';
      }, 2500);
    });
  });
}
