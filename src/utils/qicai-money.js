// Reconciliation totals are DECIMAL(18,2) strings; never pass them through binary floating point.
export function formatReconciliationMoney(value) {
  const text = String(value ?? '0')
  if (!/^-?\d+(?:\.\d{1,2})?$/.test(text)) return '—'
  const [whole, fraction = ''] = text.split('.')
  return `${whole}.${fraction.padEnd(2, '0')}`
}
