const CURRENCY_SYMBOLS = {
  BBD: '$', USD: '$', XCD: '$', JMD: '$', TTD: '$', GYD: '$', BSD: '$', BZD: '$', KYD: '$', SRD: '$',
  DOP: 'RD$', HTG: 'G', AWG: 'Afl', ANG: 'ƒ', EUR: '€', GBP: '£',
};

export function formatCurrencyUnit(currency) {
  const code = String(currency || 'BBD').toUpperCase();
  const symbol = CURRENCY_SYMBOLS[code];
  return symbol ? `${code} ${symbol}1.00` : `${code} 1.00`;
}

export function formatCurrencyAmount(amount, currency) {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency: String(currency || 'BBD').toUpperCase(), minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(amount) || 0);
}
