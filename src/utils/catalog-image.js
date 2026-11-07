// Normalize camera/export images before the server's bounded static-image decoder.
export async function prepareCatalogImage(file) {
  if (!file || !file.size || file.size > 20 * 1024 * 1024) throw new Error('请选择20MB以内的静态JPEG或PNG图片')
  const bytes = new Uint8Array(await file.arrayBuffer()), view = new DataView(bytes.buffer)
  const png = bytes.length > 24 && [137,80,78,71,13,10,26,10].every((v,i) => bytes[i] === v)
  const jpeg = bytes.length > 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
  if (!png && !jpeg) throw new Error('只支持静态JPEG或PNG，请将图片导出为JPG或PNG后重试')
  let width = 0, height = 0
  if (png) {
    width = view.getUint32(16); height = view.getUint32(20)
    for (let offset = 8; offset + 12 <= bytes.length;) {
      const size = view.getUint32(offset)
      if (size > bytes.length - offset - 12) throw new Error('PNG图片损坏，请重新导出后上传')
      if (String.fromCharCode(...bytes.slice(offset + 4, offset + 8)) === 'acTL') throw new Error('不能上传动画图片，请使用静态JPEG或PNG')
      offset += size + 12
    }
  } else {
    for (let offset = 2; offset + 4 <= bytes.length;) {
      if (bytes[offset++] !== 255) break
      while (bytes[offset] === 255) offset++
      const marker = bytes[offset++]
      if (marker === 218 || marker === 217) break
      if (marker === 1 || marker >= 208 && marker <= 215) continue
      if (offset + 2 > bytes.length) break
      const size = view.getUint16(offset)
      if (size < 2 || offset + size > bytes.length) break
      if ([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker) && size >= 8) {
        height = view.getUint16(offset + 3); width = view.getUint16(offset + 5); break
      }
      offset += size
    }
  }
  if (!width || !height) throw new Error('无法识别图片尺寸，请重新导出为JPG或PNG')
  if (width * height > 64000000 || Math.max(width, height) > 16000) throw new Error('图片尺寸过大，请缩小至6400万像素、单边16000像素以内')
  const url = URL.createObjectURL(new Blob([bytes], { type: png ? 'image/png' : 'image/jpeg' }))
  try {
    const image = new Image()
    await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = () => reject(new Error('图片无法读取，请重新导出为JPG或PNG')); image.src = url })
    const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale)); canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('浏览器无法处理图片，请刷新后重试')
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.9))
    if (!blob || blob.size > 3 * 1024 * 1024) throw new Error('图片压缩失败，请缩小图片后重试')
    return new File([blob], 'catalog-image.jpg', { type: 'image/jpeg' })
  } finally { URL.revokeObjectURL(url) }
}
