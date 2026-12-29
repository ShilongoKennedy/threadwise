import { routeOnWater } from './seaRoute.ts'
import {
  latFromMercator,
  lonFromMercator,
  mercatorX,
  mercatorY,
  type ChartPoint,
  type DrawnCountry,
  type LonLat,
} from './chartView.ts'

export type { ChartPoint, DrawnCountry, LonLat } from './chartView.ts'
export { landFill, projector } from './chartView.ts'

export interface CountryShape {
  n: string
  c: string
  x: number
  y: number
  r: [number, number][][]
}

let COUNTRIES: CountryShape[] = []

export function installCountries(countries: CountryShape[]) {
  COUNTRIES = countries
}

const WIDTH_PAD = 0.08
const HEIGHT_PAD = 0.1

export function fitChart(points: LonLat[], width: number, height: number, pad = 1) {
  const projected = points.map((point) => ({
    x: mercatorX(point.lon),
    y: mercatorY(point.lat),
  }))
  let west = Math.min(...projected.map((p) => p.x))
  let east = Math.max(...projected.map((p) => p.x))
  let south = Math.min(...projected.map((p) => p.y))
  let north = Math.max(...projected.map((p) => p.y))

  const lonSpan = Math.max(0.28, east - west)
  const latSpan = Math.max(0.22, north - south)
  west -= lonSpan * WIDTH_PAD * pad + 0.06 * pad
  east += lonSpan * WIDTH_PAD * pad + 0.06 * pad
  south -= latSpan * HEIGHT_PAD * pad + 0.05 * pad
  north += latSpan * HEIGHT_PAD * pad + 0.05 * pad

  if (east - west < 0.42) {
    const mid = (east + west) / 2
    west = mid - 0.21
    east = mid + 0.21
  }
  if (north - south < 0.36) {
    const mid = (north + south) / 2
    south = mid - 0.18
    north = mid + 0.18
  }

  const spanX = east - west
  const spanY = north - south
  const chartAspect = width / height
  const geoAspect = spanX / spanY
  if (geoAspect > chartAspect) {
    const extra = spanX / chartAspect - spanY
    south -= extra / 2
    north += extra / 2
  } else {
    const extra = spanY * chartAspect - spanX
    west -= extra / 2
    east += extra / 2
  }

  const project = (lon: number, lat: number): ChartPoint => ({
    x: ((mercatorX(lon) - west) / (east - west)) * width,
    y: ((north - mercatorY(lat)) / (north - south)) * height,
  })

  return {
    project,
    mercWest: west,
    mercEast: east,
    mercSouth: south,
    mercNorth: north,
    west: lonFromMercator(west),
    east: lonFromMercator(east),
    south: latFromMercator(south),
    north: latFromMercator(north),
  }
}

function ringVisible(
  ring: [number, number][],
  west: number,
  east: number,
  south: number,
  north: number,
): boolean {
  let minLon = 180
  let maxLon = -180
  let minLat = 90
  let maxLat = -90
  for (const [lon, lat] of ring) {
    if (lon < minLon) minLon = lon
    if (lon > maxLon) maxLon = lon
    if (lat < minLat) minLat = lat
    if (lat > maxLat) maxLat = lat
  }
  return maxLon >= west && minLon <= east && maxLat >= south && minLat <= north
}

function simplifyRing(ring: [number, number][], tolerance: number): [number, number][] {
  if (ring.length < 8) return ring
  const kept = [ring[0]]
  let anchor = ring[0]
  for (let i = 1; i < ring.length - 1; i += 1) {
    const point = ring[i]
    if (Math.hypot(point[0] - anchor[0], point[1] - anchor[1]) >= tolerance) {
      kept.push(point)
      anchor = point
    }
  }
  kept.push(ring[ring.length - 1])
  return kept
}

export function countryDrawings(
  project: (lon: number, lat: number) => ChartPoint,
  west: number,
  east: number,
  south: number,
  north: number,
): DrawnCountry[] {
  const drawn: DrawnCountry[] = []
  for (const country of COUNTRIES) {
    const parts: string[] = []
    for (const ring of country.r) {
      if (!ringVisible(ring, west - 2, east + 2, south - 2, north + 2)) continue
      const d = simplifyRing(ring, 0.03)
        .map(([lon, lat], index) => {
          const p = project(lon, lat)
          return `${index === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`
        })
        .join(' ')
      parts.push(`${d} Z`)
    }
    if (!parts.length) continue
    drawn.push({
      name: country.n,
      continent: country.c,
      d: parts.join(' '),
      label: project(country.x, country.y),
    })
  }
  return drawn
}

export function graticule(
  project: (lon: number, lat: number) => ChartPoint,
  west: number,
  east: number,
  south: number,
  north: number,
): string[] {
  const lines: string[] = []
  const lonStart = Math.ceil(west / 10) * 10
  const latStart = Math.ceil(south / 10) * 10
  for (let lon = lonStart; lon <= east; lon += 10) {
    const pts: string[] = []
    for (let lat = south; lat <= north; lat += 2) {
      const p = project(lon, lat)
      pts.push(`${pts.length ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    }
    lines.push(pts.join(' '))
  }
  for (let lat = latStart; lat <= north; lat += 10) {
    const pts: string[] = []
    for (let lon = west; lon <= east; lon += 2) {
      const p = project(lon, lat)
      pts.push(`${pts.length ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    }
    lines.push(pts.join(' '))
  }
  return lines
}

function densify(anchors: LonLat[], steps = 8): LonLat[] {
  const points: LonLat[] = []
  for (let s = 0; s < anchors.length - 1; s += 1) {
    const a = anchors[s]
    const b = anchors[s + 1]
    for (let i = 0; i < steps; i += 1) {
      const t = i / steps
      points.push({
        lon: a.lon + (b.lon - a.lon) * t,
        lat: a.lat + (b.lat - a.lat) * t,
      })
    }
  }
  points.push(anchors[anchors.length - 1])
  return points
}

function greatCircle(from: LonLat, to: LonLat, steps = 32): LonLat[] {
  const toRad = (n: number) => (n * Math.PI) / 180
  const toDeg = (n: number) => (n * 180) / Math.PI
  const lat1 = toRad(from.lat)
  const lon1 = toRad(from.lon)
  const lat2 = toRad(to.lat)
  const lon2 = toRad(to.lon)
  const d =
    2 *
    Math.asin(
      Math.sqrt(
        Math.sin((lat2 - lat1) / 2) ** 2 +
          Math.cos(lat1) * Math.cos(lat2) * Math.sin((lon2 - lon1) / 2) ** 2,
      ),
    )
  if (d < 1e-6) return [from, to]
  const points: LonLat[] = []
  for (let i = 0; i <= steps; i += 1) {
    const f = i / steps
    const a = Math.sin((1 - f) * d) / Math.sin(d)
    const b = Math.sin(f * d) / Math.sin(d)
    const x = a * Math.cos(lat1) * Math.cos(lon1) + b * Math.cos(lat2) * Math.cos(lon2)
    const y = a * Math.cos(lat1) * Math.sin(lon1) + b * Math.cos(lat2) * Math.sin(lon2)
    const z = a * Math.sin(lat1) + b * Math.sin(lat2)
    points.push({
      lon: toDeg(Math.atan2(y, x)),
      lat: toDeg(Math.atan2(z, Math.sqrt(x * x + y * y))),
    })
  }
  return points
}

function basin(point: LonLat): string {
  if (point.lat > 34 && point.lon > -25 && point.lon < 42) return 'europe'
  if (point.lat < 8 && point.lon > 30 && point.lon < 52) return 'eastafrica'
  if (point.lat < 5 && point.lon > 8 && point.lon < 40) return 'africa'
  if (point.lon > 110 && point.lat < 5) return 'australasia'
  if (point.lon > 60 && point.lon <= 95 && point.lat > 0 && point.lat < 32) return 'southasia'
  if (point.lon > 95 && point.lat < 35) return 'asia'
  if (point.lon < -68 && point.lat < 16) return 'pacificsa'
  if (point.lon < -28 && point.lat < 16) return 'samerica'
  if (point.lon < -50 && point.lat > 18) return 'namerica'
  return 'other'
}

const WEST_AFRICA: LonLat[] = [
  { lon: 8.2, lat: -18.8 },
  { lon: 2.4, lat: -10.5 },
  { lon: -8.5, lat: -2.2 },
  { lon: -18.5, lat: 6.5 },
  { lon: -20.5, lat: 12.5 },
  { lon: -19.2, lat: 21 },
  { lon: -17.4, lat: 28.5 },
  { lon: -13.2, lat: 36.5 },
  { lon: -10.6, lat: 42.4 },
  { lon: -9.4, lat: 46.6 },
  { lon: -6.6, lat: 48.05 },
]

const SAMERICA_ATLANTIC: LonLat[] = [
  { lon: -43.2, lat: -25.2 },
  { lon: -38.4, lat: -20.4 },
  { lon: -34.2, lat: -12.2 },
  { lon: -30.4, lat: 1.5 },
  { lon: -27.2, lat: 14 },
  { lon: -22, lat: 26 },
  { lon: -16, lat: 36 },
  { lon: -11.2, lat: 43.2 },
  { lon: -8.4, lat: 47.6 },
]

const SUEZ_WESTBOUND: LonLat[] = [
  { lon: 114.4, lat: -35.5 },
  { lon: 108.0, lat: -32.0 },
  { lon: 100, lat: -22 },
  { lon: 86, lat: -10 },
  { lon: 72, lat: 0 },
  { lon: 60, lat: 8 },
  { lon: 52, lat: 12.2 },
  { lon: 45.2, lat: 12.4 },
  { lon: 43.45, lat: 12.55 },
  { lon: 42.55, lat: 13.55 },
  { lon: 41.15, lat: 16.35 },
  { lon: 39.55, lat: 19.55 },
  { lon: 38.9, lat: 21.0 },
  { lon: 38.15, lat: 22.35 },
  { lon: 36.85, lat: 24.85 },
  { lon: 35.15, lat: 27.15 },
  { lon: 34.05, lat: 27.55 },
  { lon: 33.35, lat: 28.15 },
  { lon: 32.85, lat: 28.85 },
  { lon: 32.58, lat: 29.55 },
  { lon: 32.55, lat: 29.95 },
  { lon: 32.35, lat: 31.25 },
  { lon: 32.2, lat: 31.85 },
  { lon: 30.4, lat: 32.15 },
  { lon: 29.5, lat: 32.6 },
  { lon: 24, lat: 33.8 },
  { lon: 18, lat: 34.4 },
  { lon: 14.2, lat: 36.4 },
  { lon: 8.6, lat: 38.3 },
  { lon: 3.2, lat: 37.6 },
  { lon: -1.2, lat: 36.35 },
  { lon: -5.7, lat: 35.96 },
  { lon: -9.2, lat: 37.0 },
  { lon: -10.6, lat: 42.0 },
  { lon: -9.4, lat: 46.6 },
  { lon: -6.6, lat: 48.05 },
]

const PANAMA_ATLANTIC: LonLat[] = [
  { lon: -79.6, lat: 7.2 },
  { lon: -79.9, lat: 9.3 },
  { lon: -79.55, lat: 9.85 },
  { lon: -78.2, lat: 10.6 },
  { lon: -75, lat: 12.5 },
  { lon: -62, lat: 18 },
  { lon: -45, lat: 28 },
  { lon: -28, lat: 38 },
  { lon: -14, lat: 45 },
  { lon: -8, lat: 48.4 },
]

const ASIA_SUEZ: LonLat[] = [
  { lon: 104.05, lat: 1.18 },
  { lon: 103.55, lat: 1.22 },
  { lon: 102.35, lat: 1.85 },
  { lon: 100.85, lat: 2.85 },
  { lon: 99.15, lat: 4.35 },
  { lon: 97.55, lat: 5.85 },
  { lon: 95.4, lat: 6.05 },
  { lon: 80.4, lat: 5.15 },
  { lon: 68, lat: 8 },
  { lon: 55, lat: 12 },
  { lon: 45.2, lat: 12.4 },
  { lon: 43.45, lat: 12.55 },
  { lon: 42.55, lat: 13.55 },
  { lon: 41.15, lat: 16.35 },
  { lon: 39.55, lat: 19.55 },
  { lon: 38.9, lat: 21.0 },
  { lon: 38.15, lat: 22.35 },
  { lon: 36.85, lat: 24.85 },
  { lon: 35.15, lat: 27.15 },
  { lon: 34.05, lat: 27.55 },
  { lon: 33.35, lat: 28.15 },
  { lon: 32.85, lat: 28.85 },
  { lon: 32.58, lat: 29.55 },
  { lon: 32.55, lat: 29.95 },
  { lon: 32.35, lat: 31.25 },
  { lon: 32.2, lat: 31.85 },
  { lon: 30.4, lat: 32.15 },
  { lon: 29.5, lat: 32.6 },
  { lon: 24, lat: 33.8 },
  { lon: 18, lat: 34.4 },
  { lon: 14.2, lat: 36.4 },
  { lon: 8.6, lat: 38.3 },
  { lon: 3.2, lat: 37.6 },
  { lon: -1.2, lat: 36.35 },
  { lon: -5.7, lat: 35.96 },
  { lon: -9.2, lat: 37.0 },
  { lon: -10.6, lat: 42.0 },
  { lon: -9.4, lat: 46.6 },
  { lon: -6.6, lat: 48.05 },
]

const NAMERICA_ATLANTIC: LonLat[] = [
  { lon: -68, lat: 34 },
  { lon: -52, lat: 38 },
  { lon: -36, lat: 43 },
  { lon: -20, lat: 47 },
  { lon: -8, lat: 49.2 },
]

function mediterranean(point: LonLat): boolean {
  return point.lat >= 35.4 && point.lat <= 45.8 && point.lon >= -6.2 && point.lon <= 15.5
}

function leaveMediterranean(port: LonLat): LonLat[] {
  if (port.lon >= 4) {
    return [
      { lon: 8.2, lat: 43.35 },
      { lon: 5.4, lat: 42.55 },
      { lon: 3.1, lat: 40.45 },
      { lon: 1.15, lat: 38.35 },
      { lon: -1.7, lat: 36.15 },
      { lon: -4.4, lat: 36.02 },
      { lon: -5.35, lat: 35.98 },
      { lon: -5.7, lat: 35.96 },
    ]
  }
  if (port.lon >= -2) {
    return [
      { lon: 0.55, lat: 38.85 },
      { lon: 0.35, lat: 37.85 },
      { lon: -1.4, lat: 36.55 },
      { lon: -4.2, lat: 36.05 },
      { lon: -5.35, lat: 35.98 },
      { lon: -5.7, lat: 35.96 },
    ]
  }
  return [{ lon: -5.7, lat: 35.96 }]
}

const ATLANTIC_IBERIA: LonLat[] = [
  { lon: -9.4, lat: 36.7 },
  { lon: -10.5, lat: 38.6 },
  { lon: -10.4, lat: 41.6 },
  { lon: -10.0, lat: 43.6 },
  { lon: -8.6, lat: 45.6 },
  { lon: -6.6, lat: 47.7 },
  { lon: -6.6, lat: 48.05 },
]

const SKAGERRAK: LonLat[] = [
  { lon: 7.4, lat: 57.15 },
  { lon: 8.3, lat: 58.12 },
  { lon: 10.55, lat: 58.22 },
  { lon: 11.45, lat: 57.62 },
]

const GREAT_BELT: LonLat[] = [
  { lon: 10.82, lat: 56.18 },
  { lon: 10.8, lat: 55.7 },
  { lon: 10.9, lat: 55.32 },
  { lon: 10.94, lat: 54.88 },
  { lon: 10.9, lat: 54.66 },
  { lon: 11.22, lat: 54.48 },
  { lon: 12.4, lat: 54.5 },
  { lon: 13.25, lat: 54.9 },
  { lon: 14.25, lat: 54.95 },
  { lon: 15.5, lat: 54.88 },
]

const BALTIC_EAST: LonLat[] = [
  { lon: 16.4, lat: 54.95 },
  { lon: 18.1, lat: 55.85 },
  { lon: 19.6, lat: 57.15 },
  { lon: 20.7, lat: 58.45 },
  { lon: 22.3, lat: 59.32 },
  { lon: 23.9, lat: 59.64 },
]

const CHANNEL: LonLat[] = [
  { lon: -6.6, lat: 48.05 },
  { lon: -4.9, lat: 48.95 },
  { lon: -2.4, lat: 50.15 },
  { lon: 0.3, lat: 50.55 },
]

function seaRegion(point: LonLat): string {
  if (point.lat > 58.4 && point.lon > 9.2 && point.lon < 12.2) return 'oslo'
  if (point.lat > 55.2 && point.lat < 56.3 && point.lon > 12.2 && point.lon < 13.1) return 'oresund'
  if (point.lat >= 54 && point.lon >= 9.2) return 'baltic'
  if (point.lon < -5.1 && point.lat > 51 && point.lat < 56.2) return 'irish'
  if (point.lon < 2.2 && point.lat > 49.6 && point.lat < 52.4) return 'channel'
  if (mediterranean(point) || (point.lat > 35.6 && point.lat < 37.2 && point.lon > -6.2 && point.lon < -4.8)) {
    return 'med'
  }
  if (point.lat > 50.5 && point.lon >= 2.2 && point.lon < 10.6) return 'northsea'
  if (point.lat > 48 && point.lon > -6 && point.lon < 2.2) return 'channel'
  return basin(point)
}

function balticExit(dest: LonLat): LonLat[] {
  const region = seaRegion(dest)
  if (region === 'oslo') {
    return [
      ...SKAGERRAK.slice(0, 3),
      { lon: 10.48, lat: 58.95 },
      { lon: 10.55, lat: 59.35 },
      { lon: 10.62, lat: 59.68 },
      dest,
    ]
  }
  if (region === 'oresund') {
    return [
      ...SKAGERRAK,
      { lon: 12.15, lat: 56.35 },
      { lon: 12.55, lat: 56.05 },
      { lon: 12.72, lat: 55.78 },
      dest,
    ]
  }
  if (region === 'baltic') {
    const lane = [...SKAGERRAK, ...GREAT_BELT]
    if (dest.lon < 16 && dest.lat < 55.2) return [...lane, dest]
    if (dest.lon < 19.2 && dest.lat < 55.2) {
      return [...lane, { lon: 18.9, lat: 54.85 }, { lon: 18.95, lat: 54.55 }, dest]
    }
    if (dest.lat < 58.2) {
      return [...lane, { lon: 15.3, lat: 55.08 }, { lon: 17.8, lat: 56.4 }, { lon: 18.6, lat: 58.4 }, dest]
    }
    return [...lane, ...BALTIC_EAST, dest]
  }
  return [dest]
}

function northSeaApproach(dest: LonLat): LonLat[] {
  const region = seaRegion(dest)
  if (region === 'baltic' || region === 'oslo' || region === 'oresund') {
    return [
      ...CHANNEL,
      { lon: 1.45, lat: 51.02 },
      { lon: 2.15, lat: 51.55 },
      { lon: 3.2, lat: 52.55 },
      { lon: 4.6, lat: 54.6 },
      { lon: 6.2, lat: 56.4 },
      ...balticExit(dest),
    ]
  }
  if (region === 'irish') {
    return [
      { lon: -6.55, lat: 51.15 },
      { lon: -5.85, lat: 52.15 },
      { lon: -5.7, lat: 53.05 },
      { lon: -5.95, lat: 53.28 },
      dest,
    ]
  }
  if (region === 'channel') {
    if (dest.lat < 50.2) {
      return [
        { lon: -1.2, lat: 50.15 },
        { lon: -0.3, lat: 50.05 },
        { lon: 0.02, lat: 49.72 },
        dest,
      ]
    }
    if (dest.lat > 51.7) {
      return [...CHANNEL, { lon: 1.45, lat: 51.02 }, { lon: 1.55, lat: 51.72 }, dest]
    }
    return [...CHANNEL, { lon: 1.15, lat: 51.15 }, { lon: 1.35, lat: 51.28 }, dest]
  }
  if (region === 'med') {
    return [
      ...ATLANTIC_IBERIA.slice().reverse(),
      { lon: -5.7, lat: 35.96 },
      ...leaveMediterranean(dest).slice().reverse(),
      dest,
    ]
  }
  if (dest.lon > 7.5) {
    return [
      ...CHANNEL,
      { lon: 1.45, lat: 51.02 },
      { lon: 2.4, lat: 51.7 },
      { lon: 4.2, lat: 53.3 },
      { lon: 6.4, lat: 54.35 },
      { lon: 7.6, lat: 54.35 },
      { lon: 8.15, lat: 54.05 },
      { lon: 8.7, lat: 53.9 },
      { lon: 9.4, lat: 53.7 },
      dest,
    ]
  }
  return [
    ...CHANNEL,
    { lon: 1.45, lat: 51.02 },
    { lon: 2.15, lat: 51.35 },
    { lon: 3.35, lat: 51.85 },
    dest,
  ]
}

function localSeaLane(from: LonLat, to: LonLat): LonLat[] | null {
  const start = seaRegion(from)
  const end = seaRegion(to)
  const north = new Set(['northsea', 'channel', 'irish', 'baltic', 'oslo', 'oresund'])
  if (north.has(start) && north.has(end)) {
    if (start === end && start !== 'baltic') {
      if (start === 'northsea') {
        const west = from.lon < to.lon ? from : to
        const east = from.lon < to.lon ? to : from
        const offshore = (port: LonLat): LonLat => {
          if (port.lon > 8.2) return { lon: 8.15, lat: 54.05 }
          if (port.lon > 6.5) return { lon: 7.4, lat: 54.15 }
          if (port.lat > 51.6) return { lon: 3.55, lat: 52.25 }
          return { lon: 3.15, lat: 51.55 }
        }
        const lane = [west, offshore(west), { lon: 3.05, lat: 52.7 }, offshore(east), east]
        return from.lon < to.lon ? lane : lane.reverse()
      }
      if (start === 'channel') {
        if (from.lat > 51.3 && to.lat > 51.3) {
          return [from, { lon: 1.45, lat: 51.62 }, { lon: 0.85, lat: 51.48 }, to]
        }
        return [from, { lon: 1.85, lat: 51.45 }, { lon: 1.55, lat: 50.85 }, { lon: 0.7, lat: 50.35 }, { lon: 0.15, lat: 49.85 }, to]
      }
      return [
        from,
        {
          lon: (from.lon + to.lon) / 2,
          lat: (from.lat + to.lat) / 2 + (start === 'irish' ? 0 : 0.15),
        },
        to,
      ]
    }
    if (
      (start === 'channel' && end === 'northsea') ||
      (start === 'northsea' && end === 'channel')
    ) {
      const channelPort = start === 'channel' ? from : to
      const northPort = start === 'channel' ? to : from
      const northExit =
        northPort.lon > 8.2
          ? [
              { lon: 3.2, lat: 52.3 },
              { lon: 4.6, lat: 53.6 },
              { lon: 6.8, lat: 54.3 },
              { lon: 8.15, lat: 54.05 },
              { lon: 8.7, lat: 53.9 },
              { lon: 9.4, lat: 53.7 },
            ]
          : [
              { lon: 2.3, lat: 51.55 },
              { lon: 3.15, lat: 51.7 },
            ]
      const lane = [channelPort, { lon: 1.55, lat: 51.2 }, ...northExit, northPort]
      return start === 'channel' ? lane : lane.reverse()
    }
    const fromNorth = start === 'baltic' || start === 'oslo' || start === 'oresund'
    const toNorth = end === 'baltic' || end === 'oslo' || end === 'oresund'
    if (fromNorth && toNorth) {
      if (start === 'oslo' || end === 'oslo') {
        const oslo = start === 'oslo' ? from : to
        const other = start === 'oslo' ? to : from
        const lane = [oslo, { lon: 10.7, lat: 59.2 }, { lon: 10.62, lat: 58.7 }, ...SKAGERRAK.slice().reverse()]
        if (seaRegion(other) === 'oslo') return start === 'oslo' ? [...lane, other] : [from, ...lane.slice().reverse()]
        const onward = balticExit(other)
        return start === 'oslo' ? [...lane, ...onward.slice(1)] : [from, ...onward.slice().reverse(), ...lane.slice().reverse().slice(1)]
      }
      const west = from.lon <= to.lon ? from : to
      const eastPort = from.lon <= to.lon ? to : from
      const lane =
        west.lat < 56.2 && eastPort.lat < 56.2
          ? [
              west,
              { lon: 13.55, lat: 55.18 },
              { lon: 15.5, lat: 55.05 },
              { lon: 17.3, lat: 54.98 },
              { lon: 18.55, lat: 54.78 },
              { lon: 18.85, lat: 54.58 },
              eastPort,
            ]
          : eastPort.lon < 20
            ? [
                west,
                { lon: 18.9, lat: 58.55 },
                { lon: 19.6, lat: 57.2 },
                { lon: 19.5, lat: 55.7 },
                eastPort,
              ]
            : [
                west,
                { lon: 19.2, lat: 55.4 },
                { lon: 20.2, lat: 57.1 },
                { lon: 20.6, lat: 58.7 },
                { lon: 22.8, lat: 59.35 },
                { lon: 24.2, lat: 59.65 },
                eastPort,
              ]
      return from.lon <= to.lon ? lane : lane.reverse()
    }
    if (start === 'irish' || end === 'irish') {
      const irishPort = start === 'irish' ? from : to
      const other = start === 'irish' ? to : from
    const lane = [
      irishPort,
      { lon: -5.95, lat: 53.28 },
      { lon: -5.7, lat: 52.4 },
      { lon: -6.2, lat: 51.2 },
      { lon: -6.6, lat: 48.05 },
      ...northSeaApproach(other),
    ]
      return start === 'irish' ? lane : lane.reverse()
    }
    if (toNorth) {
      const leave =
        from.lon > 7.5
          ? [from, { lon: 8.7, lat: 53.9 }, { lon: 7.8, lat: 54.4 }, { lon: 6.2, lat: 56.4 }]
          : [from, { lon: 3.4, lat: 52.6 }, { lon: 4.8, lat: 54.4 }, { lon: 6.2, lat: 56.4 }]
      return [...leave, ...balticExit(to)]
    }
    if (fromNorth) {
      const leave =
        to.lon > 7.5
          ? [to, { lon: 8.7, lat: 53.9 }, { lon: 7.8, lat: 54.4 }, { lon: 6.2, lat: 56.4 }]
          : [to, { lon: 3.4, lat: 52.6 }, { lon: 4.8, lat: 54.4 }, { lon: 6.2, lat: 56.4 }]
      return [...leave, ...balticExit(from)].reverse()
    }
    return [from, ...northSeaApproach(to).slice(0, -1), to]
  }
  return null
}

function oceanAnchors(from: LonLat, to: LonLat): LonLat[] {
  const start = basin(from)
  const end = basin(to)
  if (start === 'africa' && (end === 'europe' || end === 'other')) {
    const cape =
      from.lat < -30
        ? [
            { lon: 18.15, lat: -34.45 },
            { lon: 16.8, lat: -34.15 },
            { lon: 15.4, lat: -32.2 },
            { lon: 14.2, lat: -28.4 },
            { lon: 13.2, lat: -24.6 },
            { lon: 12.2, lat: -20.8 },
          ]
        : []
    return [from, ...cape, ...WEST_AFRICA, ...northSeaApproach(to)]
  }
  if (start === 'southasia' && end === 'europe') {
    return [
      from,
      { lon: 68, lat: 15.5 },
      { lon: 60, lat: 12.4 },
      { lon: 55, lat: 12.2 },
      ...ASIA_SUEZ.slice(ASIA_SUEZ.findIndex((point) => point.lon === 45.2)),
      ...northSeaApproach(to),
    ]
  }
  if ((start === 'eastafrica' || start === 'asia') && end === 'europe') {
    if (start === 'eastafrica') {
      return [
        from,
        { lon: 41.4, lat: -4.3 },
        { lon: 45.2, lat: -2.2 },
        { lon: 49.5, lat: 3.5 },
        { lon: 51.9, lat: 8.2 },
        { lon: 51.35, lat: 12.25 },
        { lon: 48.6, lat: 12.35 },
        ...ASIA_SUEZ.slice(ASIA_SUEZ.findIndex((point) => point.lon === 45.2)),
        ...northSeaApproach(to),
      ]
    }
    const lead =
      from.lat > 20
        ? [
            { lon: 123.6, lat: 27.4 },
            { lon: 123.8, lat: 22.2 },
            { lon: 119.2, lat: 18.4 },
            { lon: 116.4, lat: 14.2 },
            { lon: 112.6, lat: 9.4 },
            { lon: 109.2, lat: 6.4 },
            { lon: 106.2, lat: 3.6 },
            { lon: 104.15, lat: 1.12 },
          ]
        : from.lon < 103
          ? [
              { lon: 101.05, lat: 11.2 },
              { lon: 102.6, lat: 7.2 },
              { lon: 104.4, lat: 4.6 },
              { lon: 104.6, lat: 1.55 },
            ]
          : [
              { lon: 107.6, lat: 8.4 },
              { lon: 106.4, lat: 4.2 },
              { lon: 104.6, lat: 1.45 },
            ]
    return [from, ...lead, ...ASIA_SUEZ, ...northSeaApproach(to)]
  }
  if (start === 'pacificsa' && end === 'europe') {
    const lead =
      from.lat < -10
        ? [
            { lon: -73.4, lat: -33.2 },
            { lon: -76.8, lat: -22.0 },
            { lon: -80.6, lat: -10.0 },
            { lon: -82.2, lat: -2.0 },
            { lon: -80.6, lat: 4.8 },
          ]
        : [
            { lon: -78.4, lat: 3.2 },
            { lon: -79.6, lat: 6.2 },
            { lon: -79.85, lat: 7.6 },
            { lon: -79.9, lat: 8.7 },
        ]
    return [from, ...lead, ...PANAMA_ATLANTIC, ...northSeaApproach(to)]
  }
  if (start === 'samerica' && end === 'europe') {
    const lead =
      from.lat < -32
        ? [
            { lon: -56.6, lat: -35.5 },
            { lon: -52.4, lat: -34.6 },
            { lon: -47.2, lat: -30.2 },
          ]
        : []
    return [from, ...lead, ...SAMERICA_ATLANTIC, ...northSeaApproach(to)]
  }
  if (start === 'australasia' && end === 'europe') {
    const lead =
      from.lon > 160
        ? [
            { lon: 177.4, lat: -40.2 },
            { lon: 176.2, lat: -42.6 },
            { lon: 170.5, lat: -47.2 },
            { lon: 158.0, lat: -48.0 },
            { lon: 146.0, lat: -45.5 },
            { lon: 132.0, lat: -40.5 },
            { lon: 120.0, lat: -37.5 },
          ]
        : [
            { lon: 144.72, lat: -38.12 },
            { lon: 144.55, lat: -38.38 },
            { lon: 143.6, lat: -39.15 },
            { lon: 141.2, lat: -39.85 },
            { lon: 136.4, lat: -39.4 },
            { lon: 130.2, lat: -37.6 },
            { lon: 124.0, lat: -36.8 },
            { lon: 118.2, lat: -36.4 },
            { lon: 114.4, lat: -35.5 },
          ]
    return [from, ...lead, ...SUEZ_WESTBOUND, ...northSeaApproach(to)]
  }
  if (start === 'namerica' && end === 'europe') {
    const lead =
      from.lat > 40
        ? [
            { lon: -73.22, lat: 45.92 },
            { lon: -72.55, lat: 46.28 },
            { lon: -71.72, lat: 46.62 },
            { lon: -71.05, lat: 46.88 },
            { lon: -70.35, lat: 47.28 },
            { lon: -69.72, lat: 47.78 },
            { lon: -69.15, lat: 48.28 },
            { lon: -68.35, lat: 48.72 },
            { lon: -67.45, lat: 49.18 },
            { lon: -66.45, lat: 49.48 },
            { lon: -65.7, lat: 49.92 },
            { lon: -64.6, lat: 50.08 },
            { lon: -63.4, lat: 50.02 },
            { lon: -62.3, lat: 49.72 },
            { lon: -61.4, lat: 49.15 },
            { lon: -60.6, lat: 48.55 },
            { lon: -60.0, lat: 47.4 },
            { lon: -57.8, lat: 46.2 },
            { lon: -55.5, lat: 45.6 },
            { lon: -52.0, lat: 43.5 },
          ]
        : []
    const exitLon = lead.length ? lead[lead.length - 1].lon : from.lon
    return [
      from,
      ...lead,
      ...NAMERICA_ATLANTIC.filter((point) => point.lon > exitLon + 1),
      ...northSeaApproach(to),
    ]
  }
  if (start === 'europe' && end === 'europe') {
    const fromMed = mediterranean(from) || seaRegion(from) === 'med'
    const toMed = mediterranean(to) || seaRegion(to) === 'med'
    if (fromMed || toMed) {
      if (fromMed && toMed) {
        const west = from.lon < to.lon ? from : to
        const east = from.lon < to.lon ? to : from
        const leave = (port: LonLat): LonLat[] => {
          if (port.lon > -1 && port.lon < 0.4 && port.lat > 38.8) {
            return [
              { lon: 0.02, lat: 39.32 },
              { lon: 0.28, lat: 38.95 },
              { lon: 0.42, lat: 38.62 },
            ]
          }
          return []
        }
        const lane = [
          west,
          ...leave(west),
          { lon: -3.4, lat: 36.15 },
          { lon: -0.2, lat: 36.55 },
          { lon: 0.6, lat: 37.55 },
          { lon: 0.15, lat: 38.85 },
          { lon: 0.9, lat: 39.45 },
          { lon: 1.7, lat: 40.35 },
          { lon: 2.35, lat: 41.05 },
          { lon: 4.2, lat: 41.4 },
          { lon: 6.4, lat: 42.55 },
          { lon: 8.2, lat: 43.15 },
          ...leave(east).reverse(),
          east,
        ]
        const ordered = from.lon <= to.lon ? lane : lane.reverse()
        return ordered.filter((point, index, all) => {
          if (index === 0 || index === all.length - 1) return true
          const lon = point.lon
          const minLon = Math.min(from.lon, to.lon) - 0.4
          const maxLon = Math.max(from.lon, to.lon) + 0.8
          if (lon < minLon || lon > maxLon) return false
          const valenciaTrip =
            (from.lon > -1 && from.lon < 0.4 && from.lat > 38.8 && to.lat < 37) ||
            (to.lon > -1 && to.lon < 0.4 && to.lat > 38.8 && from.lat < 37)
          if (valenciaTrip && point.lat > 38.7) return false
          return true
        })
      }
      const medPort = fromMed ? from : to
      const northPort = fromMed ? to : from
      const lane = [
        medPort,
        ...leaveMediterranean(medPort),
        ...ATLANTIC_IBERIA,
        ...northSeaApproach(northPort),
      ]
      return fromMed ? lane : lane.reverse()
    }
    const local = localSeaLane(from, to)
    if (local) return local
    return [from, ...northSeaApproach(to)]
  }
  if (end === 'africa' && start === 'europe') {
    return [to, ...WEST_AFRICA, ...northSeaApproach(from)].reverse()
  }
  if (start === 'europe' && end !== 'europe') {
    return oceanAnchors(to, from).reverse()
  }
  if (end === 'europe' && start !== 'europe') {
    return [from, { lon: (from.lon + to.lon) / 2, lat: Math.min(from.lat, to.lat) - 2 }, to]
  }
  return [
    from,
    { lon: from.lon + (from.lon < to.lon ? -1.2 : 1.2), lat: from.lat },
    { lon: (from.lon + to.lon) / 2, lat: Math.min(from.lat, to.lat) - 3 },
    { lon: to.lon + (to.lon < from.lon ? -1.2 : 1.2), lat: to.lat },
    to,
  ]
}

function dedupe(points: LonLat[]): LonLat[] {
  const kept: LonLat[] = []
  for (const point of points) {
    const prev = kept[kept.length - 1]
    if (prev && Math.hypot(prev.lon - point.lon, prev.lat - point.lat) < 1e-6) continue
    kept.push(point)
  }
  return kept
}

export function seaCurve(from: LonLat, to: LonLat): LonLat[] {
  const anchors = dedupe(oceanAnchors(from, to))
  const guided = anchors.length <= 2 ? densify(anchors, 16) : densify(anchors, 5)
  return routeOnWater(from, to, guided)
}

function haversineKm(a: LonLat, b: LonLat): number {
  const toRad = (n: number) => (n * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLon = toRad(b.lon - a.lon)
  const lat1 = toRad(a.lat)
  const lat2 = toRad(b.lat)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
}

export function seaKm(from: LonLat, to: LonLat): number {
  const points = seaCurve(from, to)
  let total = 0
  for (let i = 1; i < points.length; i += 1) {
    total += haversineKm(points[i - 1], points[i])
  }
  return total
}

export function airCurve(from: LonLat, to: LonLat): LonLat[] {
  return greatCircle(from, to, 36)
}

function isUk(point: LonLat): boolean {
  return point.lon < 2.2 && point.lat > 49.8 && point.lat < 59.2
}

function isFinland(point: LonLat): boolean {
  return point.lat > 59.4 && point.lon > 21.5
}

function isSweden(point: LonLat): boolean {
  return point.lat > 57.2 && point.lon > 14 && point.lon < 21.5
}

function isNorway(point: LonLat): boolean {
  return point.lat > 58.2 && point.lon < 13.2
}

function isDenmark(point: LonLat): boolean {
  return point.lat > 54.7 && point.lat < 57.9 && point.lon > 8 && point.lon < 13.2
}

function westernApproach(from: LonLat): LonLat[] {
  if (from.lon < 4) {
    return [
      { lon: 2.17, lat: 41.39 },
      { lon: 4.83, lat: 45.76 },
      { lon: 7.75, lat: 48.58 },
    ]
  }
  if (from.lon < 12.5) {
    return [
      { lon: 11.5, lat: 47.0 },
      { lon: 11.58, lat: 48.14 },
      { lon: 11.08, lat: 49.45 },
    ]
  }
  return [{ lon: 13.4, lat: 52.52 }]
}

function roadAnchors(from: LonLat, to: LonLat): LonLat[] {
  const fromUk = isUk(from)
  const toUk = isUk(to)
  if (fromUk !== toUk) {
    const continent = fromUk ? to : from
    const uk = fromUk ? from : to
    const lane = [
      continent,
      ...westernApproach(continent),
      { lon: 4.4, lat: 50.6 },
      { lon: 2.2, lat: 50.95 },
      { lon: 1.35, lat: 51.05 },
      { lon: 1.08, lat: 51.13 },
      uk,
    ]
    return fromUk ? lane.reverse() : lane
  }

  const nordic = (point: LonLat) =>
    isFinland(point) || isSweden(point) || isNorway(point) || isDenmark(point)
  if (nordic(from) !== nordic(to)) {
    const south = nordic(to) ? from : to
    const north = nordic(to) ? to : from
    let lane: LonLat[]
    if (isFinland(north)) {
      lane = [
        south,
        ...westernApproach(south),
        { lon: 16.9, lat: 52.4 },
        { lon: 21.01, lat: 52.23 },
        { lon: 23.9, lat: 54.6 },
        { lon: 24.1, lat: 56.95 },
        { lon: 24.75, lat: 59.44 },
        { lon: 24.9, lat: 59.7 },
        north,
      ]
    } else if (isDenmark(north)) {
      lane = [
        south,
        ...westernApproach(south),
        { lon: 9.99, lat: 53.55 },
        { lon: 9.4, lat: 54.8 },
        { lon: 10.4, lat: 55.4 },
        north,
      ]
    } else if (isSweden(north)) {
      lane = [
        south,
        ...westernApproach(south),
        { lon: 9.99, lat: 53.55 },
        { lon: 9.4, lat: 54.8 },
        { lon: 10.4, lat: 55.4 },
        { lon: 12.57, lat: 55.68 },
        { lon: 13.0, lat: 55.61 },
        north,
      ]
    } else {
      lane = [
        south,
        ...westernApproach(south),
        { lon: 9.99, lat: 53.55 },
        { lon: 9.4, lat: 54.8 },
        { lon: 10.4, lat: 55.4 },
        { lon: 12.57, lat: 55.68 },
        { lon: 11.97, lat: 57.71 },
        north,
      ]
    }
    return nordic(to) ? lane : lane.reverse()
  }

  const mid = {
    lon: (from.lon + to.lon) / 2,
    lat: (from.lat + to.lat) / 2,
  }
  return [from, mid, to]
}

export function roadCurve(from: LonLat, to: LonLat): LonLat[] {
  const anchors = roadAnchors(from, to)
  if (anchors.length <= 2) return densify(anchors, 16)
  return densify(anchors, 6)
}

export function roadKm(from: LonLat, to: LonLat): number {
  const points = roadCurve(from, to)
  let total = 0
  for (let i = 1; i < points.length; i += 1) {
    total += haversineKm(points[i - 1], points[i])
  }
  return total
}

export function haulCurve(
  haul: 'ocean' | 'air' | 'road',
  from: LonLat,
  to: LonLat,
): LonLat[] {
  if (haul === 'air') return airCurve(from, to)
  if (haul === 'road') return roadCurve(from, to)
  return seaCurve(from, to)
}

