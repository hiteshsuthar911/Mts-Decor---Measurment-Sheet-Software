// Converts numbers into standard Indian currency words (e.g. ₹5,40,750.50 => "Rupees Five Lakh Forty Thousand Seven Hundred Fifty and Paise Fifty Only")

const units = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function convertLessThanThousand(num) {
  let str = '';
  if (num >= 100) {
    str += units[Math.floor(num / 100)] + ' Hundred ';
    num %= 100;
  }
  if (num >= 20) {
    str += tens[Math.floor(num / 10)] + ' ';
    num %= 10;
  }
  if (num > 0) {
    str += units[num] + ' ';
  }
  return str.trim();
}

function convertIntegerToWords(num) {
  if (num === 0) return 'Zero';
  let remaining = num;
  let words = '';

  // Crores (1,00,00,000)
  const crores = Math.floor(remaining / 10000000);
  if (crores > 0) {
    words += convertLessThanThousand(crores) + ' Crore ';
    remaining %= 10000000;
  }

  // Lakhs (1,00,000)
  const lakhs = Math.floor(remaining / 100000);
  if (lakhs > 0) {
    words += convertLessThanThousand(lakhs) + ' Lakh ';
    remaining %= 100000;
  }

  // Thousands (1,000)
  const thousands = Math.floor(remaining / 1000);
  if (thousands > 0) {
    words += convertLessThanThousand(thousands) + ' Thousand ';
    remaining %= 1000;
  }

  // Hundreds & Remaining
  if (remaining > 0) {
    words += convertLessThanThousand(remaining) + ' ';
  }

  return words.trim();
}

export function numberToIndianWords(amount) {
  const val = parseFloat(amount);
  if (isNaN(val) || val === 0) return 'Rupees Zero Only';
  if (val < 0) return 'Negative ' + numberToIndianWords(Math.abs(val));

  // Precise 2-decimal split to avoid floating point inaccuracies
  const rounded = Math.round((val + Number.EPSILON) * 100) / 100;
  const rupees = Math.floor(rounded);
  const paise = Math.round((rounded - rupees) * 100);

  const rupeesWords = rupees > 0 ? convertIntegerToWords(rupees) : 'Zero';
  let result = `Rupees ${rupeesWords}`;

  if (paise > 0) {
    const paiseWords = convertLessThanThousand(paise);
    result += ` and Paise ${paiseWords}`;
  }

  return result + ' Only';
}
