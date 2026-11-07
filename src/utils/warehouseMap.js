import { Map, Marker, NavigationControl, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import coord from 'coordtransform'

setWorkerUrl(workerUrl)

// All provider resources use the site's fixed-host, cached gateway. Never forward
// the admin token, cookies, or customer address to the map provider.
export function warehouseMapRequest(url) {
  const target = new URL(url, window.location.origin)
  if (target.origin === 'https://tiles.openfreemap.org') {
    return { url: `${window.location.origin}/warehouse-map${target.pathname}`, credentials: 'omit' }
  }
  if (target.origin === window.location.origin && target.pathname.startsWith('/warehouse-map/')) {
    return { url: target.href, credentials: 'omit' }
  }
  throw new Error('不支持的地图资源地址')
}

export function createWarehouseMap(container, { onSelect, onState, position }) {
  let marker, timer, failed = false, disposed = false
  const center = position ? coord.gcj02towgs84(position.longitude, position.latitude) : [118.79, 32.06]
  const map = new Map({ container, style: '/warehouse-map/styles/liberty', center, zoom: position ? 15 : 11,
    maxZoom: 19, attributionControl: { compact: false }, transformRequest: warehouseMapRequest,
    dragRotate: false, pitchWithRotate: false, touchPitch: false, renderWorldCopies: false })
  map.addControl(new NavigationControl({ showCompass: false }), 'top-left')
  const loading = () => {
    if (disposed || failed || timer) return
    onState('loading')
    timer = setTimeout(() => { timer = null; failed = true; onState('error') }, 20000)
  }
  loading()
  map.on('dataloading', loading)
  map.on('error', () => { failed = true; clearTimeout(timer); timer = null; onState('error') })
  map.on('idle', () => { if (failed || disposed) return; clearTimeout(timer); timer = null; onState('ready') })
  map.on('click', event => {
    if (failed || disposed || !map.loaded()) return
    const [longitude, latitude] = coord.wgs84togcj02(event.lngLat.lng, event.lngLat.lat)
    onSelect({ latitude: Number(latitude.toFixed(7)), longitude: Number(longitude.toFixed(7)) })
  })
  function showPosition(value) {
    if (!value) { marker?.remove(); marker = null; return }
    const location = coord.gcj02towgs84(value.longitude, value.latitude)
    if (!marker) marker = new Marker({ color: '#445939' }).setLngLat(location).addTo(map)
    else marker.setLngLat(location)
    map.jumpTo({ center: location, zoom: Math.max(map.getZoom(), 15) })
  }
  if (position) showPosition(position)
  return { showPosition, resize: () => map.resize(), destroy: () => { disposed = true; clearTimeout(timer); map.remove() } }
}
