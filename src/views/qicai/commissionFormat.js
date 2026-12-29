const currency = new Intl.NumberFormat('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const money = value => '¥' + currency.format(value)
export function beijingDate() {
  return new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10)
}
