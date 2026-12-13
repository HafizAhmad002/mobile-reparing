import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { mapAreas, SERVICE_AREA } from '../data/areas'
import { SITE } from '../data/site'
import { useSettings } from '../lib/settings'

const dot = (on) => L.divIcon({
  className: '',
  html: `<span style="display:block;width:${on ? 20 : 14}px;height:${on ? 20 : 14}px;border-radius:50%;background:${on ? '#183f35' : '#fff'};border:${on ? '4px solid #fff' : '4px solid #183f35'};box-sizing:border-box;box-shadow:0 4px 10px -3px rgba(18,48,42,.6)"></span>`,
  iconSize: on ? [20, 20] : [14, 14],
  iconAnchor: on ? [10, 10] : [7, 7],
})
const PIN = L.divIcon({
  className: '',
  html: '<span style="display:block;width:30px;height:30px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#d77a45;border:3px solid #fff;box-shadow:0 8px 18px -6px rgba(18,48,42,.6)"></span>',
  iconSize: [30, 30],
  iconAnchor: [15, 33],
})

const foundPin = (inside) => L.divIcon({
  className: '',
  html: `<span style="display:block;width:22px;height:22px;border-radius:50%;background:${inside ? '#1f8a4c' : '#c0392b'};border:4px solid #fff;box-sizing:border-box;box-shadow:0 4px 12px -2px rgba(0,0,0,.45)"></span>`,
  iconSize: [22, 22],
  iconAnchor: [11, 11],
})

/*
  The real map of the area we cover (OpenStreetMap): our address, the service circle and the
  main areas. selected / onSelect: the area picked with the buttons next to the map (optional).
*/
export default function ServiceMap({ selected, onSelect, found = null, focus = null, className = '' }) {
  useSettings() // the service circle can be changed in Admin → Settings
  const box = useRef(null)
  const map = useRef(null)
  const dots = useRef({})
  const select = useRef(onSelect)
  select.current = onSelect
  const wanted = useRef(found) // an address the visitor checked: { lat, lon, inside, label }
  wanted.current = found
  const picked = useRef(focus) // an area the visitor chose: { name }
  picked.current = focus
  const refit = useRef(() => {})
  const checked = useRef(null)
  const { lat, lon, radiusKm } = SERVICE_AREA

  useEffect(() => {
    const m = L.map(box.current, { scrollWheelZoom: false, dragging: !L.Browser.mobile, zoomSnap: 0.25 })
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
    }).addTo(m)
    m.attributionControl.setPrefix(false)
    L.circle([lat, lon], { radius: radiusKm * 1000, color: '#183f35', weight: 2, dashArray: '7 7', fillColor: '#183f35', fillOpacity: 0.05, interactive: false }).addTo(m)
    dots.current = {}
    mapAreas.forEach((a) => {
      const marker = L.marker([a.lat, a.lon], { icon: dot(false), title: a.name, keyboard: Boolean(select.current), interactive: Boolean(select.current) })
        .bindTooltip(a.name, { permanent: true, direction: 'bottom', offset: [0, 6], className: 'fp-label' })
        .addTo(m)
      marker.on('click keypress', () => select.current?.(a.name))
      dots.current[a.name] = marker
    })
    L.marker([SITE.location.lat, SITE.location.lon], { icon: PIN, title: SITE.address, zIndexOffset: 1000 })
      .bindTooltip('FixZeno · Failsworth', { permanent: true, direction: 'top', offset: [0, -32], className: 'fp-label fp-label-home' })
      .addTo(m)
    const points = L.latLngBounds([...mapAreas, SITE.location].map((p) => [p.lat, p.lon]))
    // Zoom to the checked address, else to the chosen area, else show everywhere we cover
    const fit = (move = false) => {
      m.invalidateSize()
      const spot = wanted.current || mapAreas.find((a) => a.name === picked.current?.name)
      if (!spot) m.fitBounds(points, { paddingTopLeft: [48, 56], paddingBottomRight: [48, 40], animate: false })
      else if (move && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) m.flyTo([spot.lat, spot.lon], 13, { duration: 0.9 })
      else m.setView([spot.lat, spot.lon], 13, { animate: false })
    }
    fit()
    refit.current = fit
    map.current = m
    let last = ''
    const ro = new ResizeObserver(([e]) => {
      const size = `${Math.round(e.contentRect.width)}x${Math.round(e.contentRect.height)}`
      if (size !== last) { last = size; fit() }
    })
    ro.observe(box.current)
    return () => { ro.disconnect(); m.remove(); map.current = null; checked.current = null }
  }, [lat, lon, radiusKm])

  // The address the visitor checked: a green pin inside our area, a red one outside
  const foundLat = found?.lat
  const foundLon = found?.lon
  const foundInside = found?.inside
  const foundLabel = found?.label
  useEffect(() => {
    const m = map.current
    checked.current?.remove()
    checked.current = null
    if (foundLat != null) {
      // The name is written by the pin (as text: it comes from an address service)
      const label = document.createElement('span')
      label.textContent = foundLabel || 'Your address'
      checked.current = L.marker([foundLat, foundLon], { icon: foundPin(foundInside), title: 'The address you checked', zIndexOffset: 1100, keyboard: false })
        .bindTooltip(label, { permanent: true, direction: 'bottom', offset: [0, 10], className: 'fp-label fp-label-on' })
        .addTo(m)
    }
    refit.current(true)
  }, [foundLat, foundLon, foundInside, foundLabel, lat, lon, radiusKm])

  useEffect(() => {
    if (focus) refit.current(true)
  }, [focus])

  useEffect(() => {
    Object.entries(dots.current).forEach(([name, marker]) => {
      const on = name === selected
      marker.setIcon(dot(on))
      marker.setZIndexOffset(on ? 500 : 0)
      marker.getTooltip()?.getElement()?.classList.toggle('fp-label-on', on)
    })
  }, [selected, lat, lon, radiusKm])

  return <div ref={box} className={`fp-map relative z-0 bg-band ${className}`} role="region" aria-label="Map of the areas we cover" />
}
