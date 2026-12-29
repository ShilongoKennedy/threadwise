export const LAND_COLS = 1800
export const LAND_ROWS = 900
export const LAND_STEP = 0.2

interface RingShape {
  ring: [number, number][]
  west: number
  east: number
  south: number
  north: number
}

let LAND_SHAPES: RingShape[] = []
let LAND = new Uint8Array(0)
let WATERWAY = new Uint8Array(LAND_COLS * LAND_ROWS)
let atlasReady = false
const cache = new Map<string, LonLat[]>()

export function chartAtlasReady() {
  return atlasReady
}

export interface LonLat {
  lon: number
  lat: number
}

export function installAtlas(
  countries: { r: [number, number][][] }[],
  mask: Uint8Array,
) {
  LAND = new Uint8Array(mask)
  LAND_SHAPES = []
  for (const country of countries) {
    for (const ring of country.r) {
      let west = 180
      let east = -180
      let south = 90
      let north = -90
      for (const [lon, lat] of ring) {
        if (lon < west) west = lon
        if (lon > east) east = lon
        if (lat < south) south = lat
        if (lat > north) north = lat
      }
      LAND_SHAPES.push({ ring, west, east, south, north })
    }
  }
  WATERWAY = new Uint8Array(LAND_COLS * LAND_ROWS)
  for (const way of WATERWAYS) carve(way.line, way.radius)
  cache.clear()
  atlasReady = true
}

function cellIndex(col: number, row: number): number {
  return row * LAND_COLS + col
}

function lonCol(lon: number): number {
  let wrapped = lon
  while (wrapped < -180) wrapped += 360
  while (wrapped >= 180) wrapped -= 360
  return Math.min(LAND_COLS - 1, Math.max(0, Math.floor((wrapped + 180) / LAND_STEP)))
}

function latRow(lat: number): number {
  return Math.min(LAND_ROWS - 1, Math.max(0, Math.floor((90 - lat) / LAND_STEP)))
}

function cellCenter(col: number, row: number): LonLat {
  return {
    lon: -180 + (col + 0.5) * LAND_STEP,
    lat: 90 - (row + 0.5) * LAND_STEP,
  }
}

function landAt(col: number, row: number): boolean {
  const i = cellIndex(col, row)
  return (LAND[i >> 3] & (1 << (i & 7))) !== 0
}

function markWaterway(lon: number, lat: number, radius: number) {
  const col0 = lonCol(lon - radius)
  const col1 = lonCol(lon + radius)
  const row0 = latRow(lat + radius)
  const row1 = latRow(lat - radius)
  for (let row = row0; row <= row1; row += 1) {
    for (let col = col0; col <= col1; col += 1) {
      const center = cellCenter(col, row)
      const dLon = Math.abs(center.lon - lon) * Math.cos((lat * Math.PI) / 180)
      const dLat = Math.abs(center.lat - lat)
      if (dLon * dLon + dLat * dLat <= radius * radius) {
        WATERWAY[cellIndex(col, row)] = 1
      }
    }
  }
}

function carve(points: LonLat[], radius: number) {
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i]
    const b = points[i + 1]
    const steps = Math.max(2, Math.ceil(Math.hypot(b.lon - a.lon, b.lat - a.lat) / (LAND_STEP * 0.45)))
    for (let s = 0; s <= steps; s += 1) {
      const t = s / steps
      markWaterway(a.lon + (b.lon - a.lon) * t, a.lat + (b.lat - a.lat) * t, radius)
    }
  }
}

const WATERWAYS: { radius: number; line: LonLat[] }[] = [
  {
    radius: 0.28,
    line: [
      { lon: 32.32, lat: 31.27 },
      { lon: 32.35, lat: 30.7 },
      { lon: 32.55, lat: 30.35 },
      { lon: 32.55, lat: 29.95 },
      { lon: 32.58, lat: 29.55 },
    ],
  },
  {
    radius: 0.26,
    line: [
      { lon: -79.92, lat: 9.35 },
      { lon: -79.75, lat: 9.15 },
      { lon: -79.68, lat: 8.95 },
      { lon: -79.8, lat: 8.4 },
      { lon: -79.7, lat: 7.6 },
      { lon: -79.55, lat: 8.9 },
    ],
  },
  {
    radius: 0.32,
    line: [
      { lon: 103.85, lat: 1.22 },
      { lon: 103.55, lat: 1.15 },
      { lon: 102.2, lat: 1.7 },
      { lon: 100.6, lat: 2.6 },
      { lon: 99.4, lat: 3.4 },
      { lon: 98.2, lat: 5.2 },
      { lon: 97.2, lat: 6.0 },
      { lon: 95.4, lat: 6.15 },
    ],
  },
  {
    radius: 0.34,
    line: [
      { lon: -73.55, lat: 45.56 },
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
      { lon: -56.2, lat: 45.9 },
    ],
  },
  {
    radius: 0.28,
    line: [
      { lon: 9.97, lat: 53.54 },
      { lon: 9.55, lat: 53.7 },
      { lon: 9.1, lat: 53.85 },
      { lon: 8.7, lat: 53.88 },
      { lon: 8.15, lat: 54.05 },
    ],
  },
  {
    radius: 0.26,
    line: [
      { lon: 4.4, lat: 51.23 },
      { lon: 4.15, lat: 51.32 },
      { lon: 3.7, lat: 51.4 },
      { lon: 3.35, lat: 51.45 },
    ],
  },
  {
    radius: 0.26,
    line: [
      { lon: 4.48, lat: 51.9 },
      { lon: 4.15, lat: 51.95 },
      { lon: 3.85, lat: 52.0 },
    ],
  },
  {
    radius: 0.24,
    line: [
      { lon: 0.48, lat: 51.5 },
      { lon: 0.85, lat: 51.48 },
      { lon: 1.25, lat: 51.45 },
    ],
  },
  {
    radius: 0.3,
    line: [
      { lon: -58.37, lat: -34.58 },
      { lon: -57.4, lat: -34.85 },
      { lon: -56.3, lat: -35.15 },
      { lon: -55.2, lat: -35.4 },
    ],
  },
  {
    radius: 0.26,
    line: [
      { lon: 106.79, lat: 10.76 },
      { lon: 106.95, lat: 10.45 },
      { lon: 107.05, lat: 10.25 },
      { lon: 107.2, lat: 10.05 },
    ],
  },
  {
    radius: 0.24,
    line: [
      { lon: -81.1, lat: 32.08 },
      { lon: -80.85, lat: 32.05 },
      { lon: -80.65, lat: 32.02 },
    ],
  },
  {
    radius: 0.22,
    line: [
      { lon: 10.82, lat: 56.18 },
      { lon: 10.8, lat: 55.7 },
      { lon: 10.9, lat: 55.32 },
      { lon: 10.94, lat: 54.88 },
      { lon: 11.22, lat: 54.48 },
    ],
  },
  {
    radius: 0.38,
    line: [
      { lon: 43.15, lat: 12.85 },
      { lon: 43.35, lat: 12.62 },
      { lon: 43.55, lat: 12.45 },
      { lon: 43.9, lat: 12.28 },
      { lon: 44.4, lat: 12.15 },
    ],
  },
  {
    radius: 0.34,
    line: [
      { lon: 42.4, lat: 15.4 },
      { lon: 41.6, lat: 16.4 },
      { lon: 40.4, lat: 18.2 },
      { lon: 39.2, lat: 20.2 },
      { lon: 38.2, lat: 22.4 },
      { lon: 37.4, lat: 24.2 },
      { lon: 36.2, lat: 26.2 },
      { lon: 35.2, lat: 27.8 },
      { lon: 34.2, lat: 28.6 },
      { lon: 33.4, lat: 29.2 },
    ],
  },
  {
    radius: 0.3,
    line: [
      { lon: 12.57, lat: 55.68 },
      { lon: 12.7, lat: 55.55 },
      { lon: 12.75, lat: 55.35 },
      { lon: 12.55, lat: 55.15 },
      { lon: 12.2, lat: 55.05 },
      { lon: 11.6, lat: 54.85 },
    ],
  },
  {
    radius: 0.28,
    line: [
      { lon: 100.88, lat: 13.08 },
      { lon: 100.85, lat: 12.7 },
      { lon: 100.7, lat: 12.2 },
      { lon: 101.2, lat: 11.4 },
      { lon: 102.2, lat: 9.4 },
      { lon: 103.4, lat: 7.2 },
      { lon: 104.2, lat: 4.6 },
      { lon: 104.5, lat: 2.4 },
      { lon: 104.15, lat: 1.2 },
    ],
  },
  {
    radius: 0.32,
    line: [
      { lon: 18.43, lat: -33.91 },
      { lon: 18.2, lat: -34.4 },
      { lon: 17.6, lat: -34.7 },
      { lon: 16.4, lat: -33.6 },
      { lon: 15.2, lat: -31.4 },
      { lon: 14.2, lat: -28.6 },
      { lon: 13.4, lat: -25.2 },
      { lon: 12.6, lat: -22.2 },
      { lon: 11.8, lat: -18.4 },
      { lon: 11.2, lat: -15.6 },
    ],
  },
  {
    radius: 0.28,
    line: [
      { lon: 144.92, lat: -37.84 },
      { lon: 144.72, lat: -38.12 },
      { lon: 144.55, lat: -38.38 },
      { lon: 144.35, lat: -38.55 },
      { lon: 143.9, lat: -38.85 },
    ],
  },
  {
    radius: 0.26,
    line: [
      { lon: 39.66, lat: -4.04 },
      { lon: 39.85, lat: -4.08 },
      { lon: 40.05, lat: -4.15 },
    ],
  },
  {
    radius: 0.26,
    line: [
      { lon: 72.95, lat: 18.95 },
      { lon: 72.7, lat: 18.9 },
      { lon: 72.45, lat: 18.85 },
    ],
  },
  {
    radius: 0.22,
    line: [
      { lon: 10.75, lat: 59.91 },
      { lon: 10.64, lat: 59.62 },
      { lon: 10.55, lat: 59.28 },
      { lon: 10.5, lat: 58.95 },
    ],
  },
  {
    radius: 0.28,
    line: [
      { lon: 32.55, lat: 29.9 },
      { lon: 32.7, lat: 29.2 },
      { lon: 33.15, lat: 28.45 },
      { lon: 33.7, lat: 27.7 },
      { lon: 34.3, lat: 27.2 },
    ],
  },
]

export function waterwayLines(): { radius: number; line: LonLat[] }[] {
  return WATERWAYS
}

export function drawnLand(lon: number, lat: number): boolean {
  for (const shape of LAND_SHAPES) {
    if (lon < shape.west || lon > shape.east || lat < shape.south || lat > shape.north) continue
    const ring = shape.ring
    let inside = false
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0]
      const yi = ring[i][1]
      const xj = ring[j][0]
      const yj = ring[j][1]
      const span = yj - yi || 1e-12
      if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / span + xi) {
        inside = !inside
      }
    }
    if (inside) return true
  }
  return false
}

export function isOpenWater(lon: number, lat: number): boolean {
  const col = lonCol(lon)
  const row = latRow(lat)
  const i = cellIndex(col, row)
  if (WATERWAY[i]) return true
  return !landAt(col, row)
}

export function onCarvedWaterway(lon: number, lat: number): boolean {
  return WATERWAY[cellIndex(lonCol(lon), latRow(lat))] === 1
}

function nearestOpen(point: LonLat): { col: number; row: number } | null {
  const startCol = lonCol(point.lon)
  const startRow = latRow(point.lat)
  if (isOpenWater(point.lon, point.lat)) return { col: startCol, row: startRow }
  const seen = new Uint8Array(LAND_COLS * LAND_ROWS)
  const queue: number[] = [cellIndex(startCol, startRow)]
  seen[queue[0]] = 1
  let head = 0
  while (head < queue.length && head < 8000) {
    const i = queue[head]
    head += 1
    const col = i % LAND_COLS
    const row = (i - col) / LAND_COLS
    if (isOpenWater(cellCenter(col, row).lon, cellCenter(col, row).lat)) {
      return { col, row }
    }
    for (const [dc, dr] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ]) {
      const nc = (col + dc + LAND_COLS) % LAND_COLS
      const nr = row + dr
      if (nr < 0 || nr >= LAND_ROWS) continue
      const ni = cellIndex(nc, nr)
      if (seen[ni]) continue
      seen[ni] = 1
      queue.push(ni)
    }
  }
  return null
}

function nearPort(point: LonLat, port: LonLat, harborKm: number): boolean {
  const dLat = (point.lat - port.lat) * 111
  const dLon = (point.lon - port.lon) * 111 * Math.cos((port.lat * Math.PI) / 180)
  return Math.hypot(dLat, dLon) <= harborKm
}

function segmentHitsLand(a: LonLat, b: LonLat, from?: LonLat, to?: LonLat): boolean {
  let dLon = b.lon - a.lon
  if (dLon > 180) dLon -= 360
  if (dLon < -180) dLon += 360
  const dist = Math.hypot(dLon, b.lat - a.lat)
  const steps = Math.max(2, Math.ceil(dist / (LAND_STEP * 0.35)))
  for (let s = 1; s < steps; s += 1) {
    const t = s / steps
    let lon = a.lon + dLon * t
    if (lon > 180) lon -= 360
    if (lon < -180) lon += 360
    const lat = a.lat + (b.lat - a.lat) * t
    const sample = { lon, lat }
    if (from && nearPort(sample, from, 70)) continue
    if (to && nearPort(sample, to, 70)) continue
    if (onCarvedWaterway(lon, lat)) continue
    if (drawnLand(lon, lat)) return true
  }
  return false
}

function nudgeOffLand(point: LonLat): LonLat {
  if (isOpenWater(point.lon, point.lat)) return point
  const open = nearestOpen(point)
  return open ? cellCenter(open.col, open.row) : point
}

function heuristic(aCol: number, aRow: number, bCol: number, bRow: number): number {
  let dc = Math.abs(aCol - bCol)
  dc = Math.min(dc, LAND_COLS - dc)
  const dr = Math.abs(aRow - bRow)
  return Math.hypot(dc, dr)
}

function astar(
  start: { col: number; row: number },
  goal: { col: number; row: number },
): LonLat[] | null {
  const startI = cellIndex(start.col, start.row)
  const goalI = cellIndex(goal.col, goal.row)
  const came = new Int32Array(LAND_COLS * LAND_ROWS).fill(-1)
  const gScore = new Float32Array(LAND_COLS * LAND_ROWS).fill(Infinity)
  const closed = new Uint8Array(LAND_COLS * LAND_ROWS)
  gScore[startI] = 0
  const fScore = new Float32Array(LAND_COLS * LAND_ROWS).fill(Infinity)
  fScore[startI] = heuristic(start.col, start.row, goal.col, goal.row)
  const heap: number[] = [startI]
  const push = (value: number) => {
    heap.push(value)
    let i = heap.length - 1
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (fScore[heap[parent]] <= fScore[heap[i]]) break
      const swap = heap[parent]
      heap[parent] = heap[i]
      heap[i] = swap
      i = parent
    }
  }
  const pop = () => {
    const value = heap[0]
    const last = heap.pop()!
    if (heap.length) {
      heap[0] = last
      let i = 0
      while (true) {
        const left = i * 2 + 1
        const right = left + 1
        let best = i
        if (left < heap.length && fScore[heap[left]] < fScore[heap[best]]) best = left
        if (right < heap.length && fScore[heap[right]] < fScore[heap[best]]) best = right
        if (best === i) break
        const swap = heap[best]
        heap[best] = heap[i]
        heap[i] = swap
        i = best
      }
    }
    return value
  }

  let guard = 0
  while (heap.length && guard < 250000) {
    guard += 1
    const current = pop()
    if (current === goalI) break
    if (closed[current]) continue
    closed[current] = 1
    const col = current % LAND_COLS
    const row = (current - col) / LAND_COLS
    for (const [dc, dr, cost] of [
      [1, 0, 1],
      [-1, 0, 1],
      [0, 1, 1],
      [0, -1, 1],
      [1, 1, 1.414],
      [1, -1, 1.414],
      [-1, 1, 1.414],
      [-1, -1, 1.414],
    ] as const) {
      const nc = (col + dc + LAND_COLS) % LAND_COLS
      const nr = row + dr
      if (nr < 1 || nr >= LAND_ROWS - 1) continue
      const next = cellIndex(nc, nr)
      if (closed[next]) continue
      const center = cellCenter(nc, nr)
      if (!isOpenWater(center.lon, center.lat) && next !== goalI) continue
      const tentative = gScore[current] + cost
      if (tentative >= gScore[next]) continue
      came[next] = current
      gScore[next] = tentative
      fScore[next] = tentative + heuristic(nc, nr, goal.col, goal.row)
      push(next)
    }
  }

  if (came[goalI] < 0 && startI !== goalI) return null
  const cells: LonLat[] = []
  let cursor = goalI
  cells.push(cellCenter(goal.col, goal.row))
  while (cursor !== startI) {
    cursor = came[cursor]
    if (cursor < 0) return null
    const col = cursor % LAND_COLS
    const row = (cursor - col) / LAND_COLS
    cells.push(cellCenter(col, row))
  }
  cells.reverse()
  return cells
}

function simplify(points: LonLat[]): LonLat[] {
  if (points.length <= 2) return points
  const kept: LonLat[] = [nudgeOffLand(points[0])]
  let anchor = 0
  for (let i = 2; i < points.length; i += 1) {
    if (segmentHitsLand(nudgeOffLand(points[anchor]), nudgeOffLand(points[i]))) {
      kept.push(nudgeOffLand(points[i - 1]))
      anchor = i - 1
    }
  }
  kept.push(nudgeOffLand(points[points.length - 1]))
  return kept
}

function densify(points: LonLat[], step = 0.35): LonLat[] {
  const out: LonLat[] = []
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i]
    const b = points[i + 1]
    const dist = Math.hypot(b.lon - a.lon, b.lat - a.lat)
    const steps = Math.max(1, Math.ceil(dist / step))
    for (let s = 0; s < steps; s += 1) {
      const t = s / steps
      out.push({
        lon: a.lon + (b.lon - a.lon) * t,
        lat: a.lat + (b.lat - a.lat) * t,
      })
    }
  }
  out.push(points[points.length - 1])
  return out
}

function keyOf(from: LonLat, to: LonLat): string {
  return `${from.lon.toFixed(3)},${from.lat.toFixed(3)}>${to.lon.toFixed(3)},${to.lat.toFixed(3)}`
}

export function routeOnWater(from: LonLat, to: LonLat, guide: LonLat[]): LonLat[] {
  if (!atlasReady) return guide.length >= 2 ? guide : [from, to]
  const key = keyOf(from, to)
  const hit = cache.get(key)
  if (hit) return hit

  const guidedClear =
    guide.length >= 2 &&
    guide.every((point, index) => index === 0 || !segmentHitsLand(guide[index - 1], point, from, to))
  if (guidedClear) {
    const kept = densify([from, ...guide.slice(1, -1), to], 0.45)
    cache.set(key, kept)
    return kept
  }

  const start = nearestOpen(from)
  const goal = nearestOpen(to)
  const path = start && goal ? astar(start, goal) : null
  let routed = path && path.length ? [from, ...simplify(path), to] : [from, ...guide.slice(1, -1), to]
  for (let pass = 0; pass < 4; pass += 1) {
    const repaired: LonLat[] = [routed[0]]
    let changed = false
    for (let i = 1; i < routed.length; i += 1) {
      const a = repaired[repaired.length - 1]
      const b = routed[i]
      if (!segmentHitsLand(a, b, from, to)) {
        repaired.push(b)
        continue
      }
      const localStart = nearestOpen(a)
      const localGoal = nearestOpen(b)
      const local = localStart && localGoal ? astar(localStart, localGoal) : null
      if (local && local.length) {
        for (const point of local) repaired.push(point)
        changed = true
      }
      repaired.push(b)
    }
    routed = repaired
    if (!changed) break
  }
  const dense = densify(routed, 0.35)
  cache.set(key, dense)
  return dense
}

export function seaLaneHitsLand(
  points: LonLat[],
  from: LonLat,
  to: LonLat,
  harborKm = 28,
): { lon: number; lat: number } | null {
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1]
    const b = points[i]
    const dist = Math.hypot(b.lon - a.lon, b.lat - a.lat)
    const steps = Math.max(2, Math.ceil(dist / 0.08))
    for (let s = 0; s <= steps; s += 1) {
      const t = s / steps
      const point = {
        lon: a.lon + (b.lon - a.lon) * t,
        lat: a.lat + (b.lat - a.lat) * t,
      }
      if (nearPort(point, from, harborKm) || nearPort(point, to, harborKm)) continue
      if (onCarvedWaterway(point.lon, point.lat)) continue
      if (drawnLand(point.lon, point.lat)) return point
    }
  }
  return null
}
