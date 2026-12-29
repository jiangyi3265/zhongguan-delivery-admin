export const unassigned = '未分区'
const legacy = '未关联前置仓'

// No geocoding requests: prefer a saved label, then a district at the start
// of the address or name. Don't treat neighbourhoods and compounds as districts.
export function detectDistrict(point) {
  for (const text of [point.address || point.reference, point.name]) {
    const local = String(text || '').replace(/[\s,，、/·-]+/g, '')
      .replace(/^(?:中国)?(?:(?:(?![区县市])[\u4e00-\u9fff]){2,8}省|广西壮族自治区|宁夏回族自治区|新疆维吾尔自治区|西藏自治区|内蒙古自治区)?/, '')
    // A store name ending in 超市 must not consume a preceding district.
    const address = local.replace(/^(?:(?![区县旗路街])[\u4e00-\u9fff]){2,12}?(?:市|自治州|地区)/, '')
      .replace(/^市辖区/, '').replace(/^(?:四川)?成都(?=.+(?:区|县))/, '')
    if (address !== local) {
      const city = address.match(/^[\u4e00-\u9fff]{2,6}?市/)?.[0]
      if (city && !/[区县路巷街旗]|(?:超|菜|集|夜)市$/.test(city)) return city
    }
    const name = address.match(/^[\u4e00-\u9fff]{1,10}?(?:新区|开发区|区|县|旗)/)?.[0]
    if (name && !/(?:小区|社区|园区|景区|校区|片区|库区|厂区|住宅区|服务区|街区|自治区)$/.test(name)
        && !/(?:街道|大道|广场|路|巷|小区|社区)/.test(name)) return name
  }
  return ''
}

export function districtOf(row) {
  if (row.status === 'LEGACY' || row.targetId === 0) return legacy
  return row.district?.trim() || detectDistrict(row) || unassigned
}

export function groupWarehouses(rows) {
  const buckets = new Map()
  for (const point of rows) {
    const label = districtOf(point)
    if (!buckets.has(label)) buckets.set(label, { id: label, name: label, rows: [] })
    buckets.get(label).rows.push(point)
  }
  const rank = key => key === legacy ? 2 : key === unassigned ? 1 : 0
  return [...buckets.values()].sort((a,b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name,'zh-CN'))
}
