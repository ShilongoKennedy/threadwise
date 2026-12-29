import { assetUrl } from '../assetUrl'
import { fitChart, haulCurve, installCountries, landFill, type CountryShape, type LonLat } from '../geo'
import { destinationById, hubById, kmBetween, originById } from '../lanes'
import { dropPoint, type Inputs, type RouteId } from '../model'
import { installAtlas } from '../seaRoute'

export interface WorldRequest {
  id: number
  inputs: Inputs
  route: RouteId
  detail: 'full' | 'lite'
}

export interface WorldStop {
  id: string
  name: string
  x: number
  z: number
}

export interface WorldResult {
  id: number
  positions: Float32Array
  colors: Float32Array
  indices: Uint32Array
  route: Float32Array
  stops: WorldStop[]
  km: number
  width: number
  depth: number
  error?: string
}

const WORLD_W = 168
const WORLD_D = 104
const LAND_H = 1.15

let ready: Promise<CountryShape[]> | null = null

function load() {
  if (!ready) {
    ready = Promise.all([
      fetch(assetUrl('atlas/countries.json')).then((response) => response.json() as Promise<CountryShape[]>),
      fetch(assetUrl('atlas/land.bin')).then((response) => response.arrayBuffer()),
    ]).then(([countries, mask]) => {
      installAtlas(countries, new Uint8Array(mask))
      installCountries(countries)
      return countries
    })
  }
  return ready
}

function loadPlace(inputs: Inputs) {
  const origin = originById(inputs.origin)
  if (inputs.haul === 'air') return origin.airport
  if (inputs.haul === 'road') return origin.plant
  return origin.port
}

function ringVisible(
  ring: [number, number][],
  west: number,
  east: number,
  south: number,
  north: number,
) {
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

function paintLand(
  countries: CountryShape[],
  project: (lon: number, lat: number) => { x: number; y: number },
  west: number,
  east: number,
  south: number,
  north: number,
  originName: string,
  destName: string,
  cols: number,
  rows: number,
) {
  const canvas = new OffscreenCanvas(cols, rows)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Land canvas failed')
  ctx.clearRect(0, 0, cols, rows)
  const sx = cols / WORLD_W
  const sy = rows / WORLD_D
  for (const country of countries) {
    ctx.fillStyle = landFill(country.n, country.c, originName, destName)
    ctx.beginPath()
    let drew = false
    for (const ring of country.r) {
      if (!ringVisible(ring, west - 2, east + 2, south - 2, north + 2)) continue
      ring.forEach(([lon, lat], index) => {
        const point = project(lon, lat)
        const x = point.x * sx
        const y = point.y * sy
        if (index === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      })
      ctx.closePath()
      drew = true
    }
    if (drew) ctx.fill('nonzero')
  }
  return ctx.getImageData(0, 0, cols, rows).data
}

async function build(request: WorldRequest): Promise<WorldResult> {
  const countries = await load()
  const { inputs, route } = request
  const origin = originById(inputs.origin)
  const hub = hubById(inputs.hub)
  const loadPoint = loadPlace(inputs)
  const drop = dropPoint(inputs)
  const directLane = haulCurve(inputs.haul, loadPoint, drop)
  const hubMain = haulCurve(inputs.haul, loadPoint, inputs.haul === 'air' ? drop : hub.port)
  const onwardMode =
    inputs.haul === 'air' ? 'air' : inputs.haul === 'road' || inputs.lastMile === 'truck' ? 'road' : 'ocean'
  const onward = inputs.haul === 'ocean' || route === 'hub' ? haulCurve(onwardMode, hub.port, drop) : []
  const fitted = fitChart(
    [origin.plant, loadPoint, hub.port, drop, ...directLane, ...hubMain, ...onward],
    WORLD_W,
    WORLD_D,
    1.15,
  )
  const voyage: LonLat[] =
    route === 'hub' ? [origin.plant, loadPoint, ...hubMain, ...onward] : [origin.plant, loadPoint, ...directLane]

  const toWorld = (lon: number, lat: number) => {
    const point = fitted.project(lon, lat)
    return { x: point.x - WORLD_W / 2, z: point.y - WORLD_D / 2 }
  }

  const routePts = new Float32Array(voyage.length * 3)
  voyage.forEach((point, index) => {
    const world = toWorld(point.lon, point.lat)
    routePts[index * 3] = world.x
    routePts[index * 3 + 1] = 0
    routePts[index * 3 + 2] = world.z
  })

  const cols = request.detail === 'lite' ? 280 : 480
  const rows = request.detail === 'lite' ? 174 : 298
  const pixels = paintLand(
    countries,
    fitted.project,
    fitted.west,
    fitted.east,
    fitted.south,
    fitted.north,
    origin.mapName,
    destinationById(inputs.destination).mapName,
    cols,
    rows,
  )

  const landAt = (col: number, row: number) => {
    if (col < 0 || row < 0 || col >= cols || row >= rows) return false
    return pixels[(row * cols + col) * 4 + 3] > 40
  }
  const colorAt = (col: number, row: number): [number, number, number] => {
    const i = (row * cols + col) * 4
    return [pixels[i] / 255, pixels[i + 1] / 255, pixels[i + 2] / 255]
  }

  const positions: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  const cellW = WORLD_W / cols
  const cellD = WORLD_D / rows

  const pushVertex = (x: number, y: number, z: number, rgb: [number, number, number], shade: number) => {
    positions.push(x, y, z)
    colors.push(rgb[0] * shade, rgb[1] * shade, rgb[2] * shade)
    return positions.length / 3 - 1
  }

  const addQuad = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number],
    rgb: [number, number, number],
    shade: number,
  ) => {
    const i0 = pushVertex(a[0], a[1], a[2], rgb, shade)
    const i1 = pushVertex(b[0], b[1], b[2], rgb, shade)
    const i2 = pushVertex(c[0], c[1], c[2], rgb, shade)
    const i3 = pushVertex(d[0], d[1], d[2], rgb, shade)
    indices.push(i0, i1, i2, i0, i2, i3)
  }

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      if (!landAt(col, row)) continue
      const rgb = colorAt(col, row)
      const x0 = col * cellW - WORLD_W / 2
      const x1 = x0 + cellW
      const z0 = row * cellD - WORLD_D / 2
      const z1 = z0 + cellD
      addQuad([x0, LAND_H, z0], [x1, LAND_H, z0], [x1, LAND_H, z1], [x0, LAND_H, z1], rgb, 1)
      const cliff = rgb.map((channel) => channel * 0.55) as [number, number, number]
      if (!landAt(col, row - 1)) addQuad([x0, 0, z0], [x1, 0, z0], [x1, LAND_H, z0], [x0, LAND_H, z0], cliff, 1)
      if (!landAt(col, row + 1)) addQuad([x1, 0, z1], [x0, 0, z1], [x0, LAND_H, z1], [x1, LAND_H, z1], cliff, 1)
      if (!landAt(col - 1, row)) addQuad([x0, 0, z1], [x0, 0, z0], [x0, LAND_H, z0], [x0, LAND_H, z1], cliff, 0.92)
      if (!landAt(col + 1, row)) addQuad([x1, 0, z0], [x1, 0, z1], [x1, LAND_H, z1], [x1, LAND_H, z0], cliff, 0.92)
    }
  }

  let km = 0
  for (let i = 1; i < voyage.length; i += 1) {
    km += kmBetween(
      { name: '', lon: voyage[i - 1].lon, lat: voyage[i - 1].lat },
      { name: '', lon: voyage[i].lon, lat: voyage[i].lat },
    )
  }

  const stops: WorldStop[] = [
    { id: 'origin', name: origin.plant.name, ...toWorld(origin.plant.lon, origin.plant.lat) },
    { id: 'load', name: loadPoint.name, ...toWorld(loadPoint.lon, loadPoint.lat) },
    { id: 'hub', name: hub.port.name, ...toWorld(hub.port.lon, hub.port.lat) },
    { id: 'destination', name: drop.name, ...toWorld(drop.lon, drop.lat) },
  ]

  return {
    id: request.id,
    positions: new Float32Array(positions),
    colors: new Float32Array(colors),
    indices: new Uint32Array(indices),
    route: routePts,
    stops,
    km,
    width: WORLD_W,
    depth: WORLD_D,
  }
}

self.onmessage = (event: MessageEvent<WorldRequest>) => {
  build(event.data)
    .then((result) => {
      self.postMessage(result, {
        transfer: [result.positions.buffer, result.colors.buffer, result.indices.buffer, result.route.buffer],
      })
    })
    .catch((error: unknown) => {
      self.postMessage({
        id: event.data.id,
        error: error instanceof Error ? error.message : 'World failed',
      })
    })
}
