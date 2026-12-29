import { assetUrl } from './assetUrl'
import {
  countryDrawings,
  fitChart,
  graticule,
  haulCurve,
  type LonLat,
} from './geo'
import { destinationById, hubById, originById } from './lanes'
import { dropPoint, type Inputs, type RouteId } from './model'
import { drawnLand, installAtlas, waterwayLines } from './seaRoute'
import { installCountries, landFill, type CountryShape } from './geo'

export interface ChartRequest {
  id: number
  inputs: Inputs
  route: RouteId
  width: number
  height: number
  paintLanes?: boolean
  pad?: number
}

export interface ChartResult {
  id: number
  lands: { name: string; continent: string; d: string; label: { x: number; y: number } }[]
  grid: string[]
  inlandPath: string
  directPath: string
  hubPath: string
  onwardPath: string
  channels: { d: string; width: number }[]
  voyagePoints: LonLat[]
  mercWest: number
  mercEast: number
  mercSouth: number
  mercNorth: number
  width: number
  height: number
  bitmap?: ImageBitmap
}

let ready: Promise<void> | null = null

function load() {
  if (!ready) {
    ready = Promise.all([
      fetch(assetUrl('atlas/countries.json')).then((response) => response.json() as Promise<CountryShape[]>),
      fetch(assetUrl('atlas/land.bin')).then((response) => response.arrayBuffer()),
    ]).then(([countries, mask]) => {
      installAtlas(countries, new Uint8Array(mask))
      installCountries(countries)
    })
  }
  return ready
}

function toPath(
  points: LonLat[],
  project: (lon: number, lat: number) => { x: number; y: number },
) {
  return points
    .map((point, index) => {
      const p = project(point.lon, point.lat)
      return `${index === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`
    })
    .join(' ')
}

function loadPlace(inputs: Inputs) {
  const origin = originById(inputs.origin)
  if (inputs.haul === 'air') return origin.airport
  if (inputs.haul === 'road') return origin.plant
  return origin.port
}

async function build(request: ChartRequest): Promise<ChartResult> {
  await load()
  const { inputs, route, width, height } = request
  const origin = originById(inputs.origin)
  const hub = hubById(inputs.hub)
  const loadPlacePoint = loadPlace(inputs)
  const drop = dropPoint(inputs)
  const directLane = haulCurve(inputs.haul, loadPlacePoint, drop)
  const hubMain = haulCurve(inputs.haul, loadPlacePoint, inputs.haul === 'air' ? drop : hub.port)
  const onwardMode =
    inputs.haul === 'air'
      ? 'air'
      : inputs.haul === 'road' || inputs.lastMile === 'truck'
        ? 'road'
        : 'ocean'
  const onward =
    inputs.haul === 'ocean' || route === 'hub'
      ? haulCurve(onwardMode, hub.port, drop)
      : []
  const fitted = fitChart(
    [origin.plant, loadPlacePoint, hub.port, drop, ...directLane, ...hubMain, ...onward],
    width,
    height,
    request.pad ?? (request.paintLanes ? 1.85 : 1),
  )
  const voyagePoints =
    route === 'hub'
      ? [origin.plant, loadPlacePoint, ...hubMain, ...onward]
      : [origin.plant, loadPlacePoint, ...directLane]
  const inland =
    origin.plant.lon !== loadPlacePoint.lon || origin.plant.lat !== loadPlacePoint.lat
      ? toPath([origin.plant, loadPlacePoint], fitted.project)
      : ''
  const channels = waterwayLines().map((way) => {
    const start = fitted.project(way.line[0].lon, way.line[0].lat)
    const side = fitted.project(way.line[0].lon + way.radius, way.line[0].lat)
    const inlandCount = way.line.filter((point) => drawnLand(point.lon, point.lat)).length
    const scale = inlandCount >= Math.ceil(way.line.length / 2) ? 9.5 : 4.2
    return {
      d: toPath(way.line, fitted.project),
      width: Math.max(inlandCount >= Math.ceil(way.line.length / 2) ? 22 : 12, Math.hypot(side.x - start.x, side.y - start.y) * scale),
    }
  })
  const lands = countryDrawings(fitted.project, fitted.west, fitted.east, fitted.south, fitted.north)
  const grid = graticule(fitted.project, fitted.west, fitted.east, fitted.south, fitted.north)
  const destName = destinationById(inputs.destination).mapName
  let bitmap: ImageBitmap | undefined
  if (typeof OffscreenCanvas !== 'undefined') {
    const canvas = new OffscreenCanvas(width, height)
    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.fillStyle = '#0d151c'
      ctx.fillRect(0, 0, width, height)
      ctx.strokeStyle = 'rgba(245, 242, 235, 0.08)'
      ctx.lineWidth = 0.6
      for (const d of grid) ctx.stroke(new Path2D(d))
      ctx.lineWidth = 0.55
      ctx.strokeStyle = 'rgba(13, 21, 28, 0.32)'
      for (const land of lands) {
        ctx.fillStyle = landFill(land.name, land.continent, origin.mapName, destName)
        const path = new Path2D(land.d)
        ctx.fill(path, 'nonzero')
        ctx.stroke(path)
      }
      ctx.strokeStyle = '#0d151c'
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      for (const channel of channels) {
        ctx.lineWidth = channel.width
        ctx.stroke(new Path2D(channel.d))
      }
      if (request.paintLanes) {
        const strokeLane = (d: string, color: string, width: number, dash: number[] = []) => {
          if (!d) return
          ctx.strokeStyle = color
          ctx.lineWidth = width
          ctx.setLineDash(dash)
          ctx.stroke(new Path2D(d))
        }
        strokeLane(inland, 'rgba(245, 242, 235, 0.7)', 1.4, [1.5, 5])
        strokeLane(toPath(directLane, fitted.project), route === 'direct' ? '#e2a48d' : 'rgba(226, 164, 141, 0.55)', route === 'direct' ? 2.2 : 1.6, [5, 7])
        strokeLane(toPath(hubMain, fitted.project), route === 'hub' ? '#8fb4be' : 'rgba(143, 180, 190, 0.55)', route === 'hub' ? 2.2 : 1.6)
        if (onward.length) {
          strokeLane(toPath(onward, fitted.project), route === 'hub' ? '#8fb4be' : 'rgba(143, 180, 190, 0.55)', route === 'hub' ? 2.2 : 1.6)
        }
        ctx.setLineDash([])
      }
      bitmap = canvas.transferToImageBitmap()
    }
  }
  return {
    id: request.id,
    lands: bitmap ? lands.map((land) => ({ ...land, d: '' })) : lands,
    grid: bitmap ? [] : grid,
    inlandPath: inland,
    directPath: toPath(directLane, fitted.project),
    hubPath: toPath(hubMain, fitted.project),
    onwardPath: onward.length ? toPath(onward, fitted.project) : '',
    channels: bitmap ? [] : channels,
    voyagePoints,
    mercWest: fitted.mercWest,
    mercEast: fitted.mercEast,
    mercSouth: fitted.mercSouth,
    mercNorth: fitted.mercNorth,
    width,
    height,
    bitmap,
  }
}

self.onmessage = (event: MessageEvent<ChartRequest>) => {
  build(event.data)
    .then((result) => {
      if (result.bitmap) self.postMessage(result, { transfer: [result.bitmap] })
      else self.postMessage(result)
    })
    .catch((error: unknown) => {
      self.postMessage({
        id: event.data.id,
        error: error instanceof Error ? error.message : 'Chart failed',
      })
    })
}
