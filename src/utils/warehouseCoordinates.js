export const AMAP_PICKER_URL = 'https://lbs.amap.com/tools/picker'

export function parseAmapCoordinates(text) {
  const match = String(text || '').trim().match(/^([+-]?\d{1,3}(?:\.\d+)?)\s*[,，]\s*([+-]?\d{1,3}(?:\.\d+)?)$/)
  if (!match) throw new Error('请粘贴高德的坐标结果，格式为“经度,纬度”，例如 104.100000,30.670000')
  const longitude = Number(match[1]), latitude = Number(match[2])
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude) || longitude < -180 || longitude > 180 || latitude < -90 || latitude > 90) {
    throw new Error('经纬度超出范围，请确认高德坐标是经度在前、纬度在后')
  }
  if (match.slice(1).some(value => (value.split('.')[1] || '').length <= 2)) {
    throw new Error('坐标精度不足。若高德只显示两位小数，请先登录并完成开发者认证，再复制精确坐标')
  }
  // Amap picker already returns GCJ-02. Do not convert it again before saving.
  return { longitude: Number(longitude.toFixed(7)), latitude: Number(latitude.toFixed(7)) }
}
