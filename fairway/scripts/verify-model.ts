import { installAtlasFromDisk } from './install-atlas.ts'
import { BASELINE, CONST, dropPoint, incotermLegs, isWorkbookLane, prepareLane, simulate as simulateWorkbook, voyageStages } from '../src/model.ts'
import { simulatePlanning } from '../src/modelPlanning.ts'

function simulate(inputs: typeof BASELINE) {
  const lane = prepareLane(inputs)
  return isWorkbookLane(lane) ? simulateWorkbook(lane) : simulatePlanning(lane)
}

installAtlasFromDisk()
import { seaCurve } from '../src/geo.ts'
import { DESTINATIONS, HUBS, ORIGINS } from '../src/lanes.ts'
import { onCarvedWaterway, seaLaneHitsLand } from '../src/seaRoute.ts'
import countries from '../src/countries.json' with { type: 'json' }

function almost(actual: number, expected: number, eps = 1e-6) {
  if (Math.abs(actual - expected) > eps) {
    throw new Error(`Expected ${expected}, got ${actual}`)
  }
}

const sim = simulate(BASELINE)
almost(CONST.oceanEur, 4496)
almost(CONST.feederEur, 2810)
almost(sim.direct.landedPerSaleableKg, 16.009706620685247, 1e-9)
almost(sim.hub.landedPerSaleableKg, 17.38874106006476, 1e-9)
almost(sim.savingPerYear, 60677.515332698575, 1e-6)
almost(sim.breakEvenMt ?? -1, 12.1, 1e-9)
almost(sim.direct.fillRate, 1, 1e-12)
almost(sim.direct.containers, 2)

const boutique = simulate({ ...BASELINE, annualMt: 12 })
if (boutique.cheaper !== 'hub') {
  throw new Error('Boutique 12 MT should favour the hub')
}

const nordic = simulate({ ...BASELINE, annualMt: 110 })
if (nordic.cheaper !== 'direct') {
  throw new Error('Nordic 110 MT should favour Direct')
}

const chartSum = sim.direct.chart.reduce((s, row) => s + row.direct, 0)
almost(chartSum, sim.direct.landedPerSaleableKg, 1e-9)
const hubSum = sim.hub.chart.reduce((s, row) => s + row.hub, 0)
almost(hubSum, sim.hub.landedPerSaleableKg, 1e-9)

const fx = simulate({ ...BASELINE, fxShift: -0.1 })
almost(fx.fobPrice, 14.5 / 0.9, 1e-12)

const brazil = simulate({
  ...BASELINE,
  origin: 'brazil',
  dutyBasis: 'out-of-quota',
})
if (brazil.workbook) throw new Error('Brazil lane must leave the workbook lock')
if (!(brazil.direct.landedPerSaleableKg > 0 && brazil.hub.landedPerSaleableKg > 0)) {
  throw new Error('Brazil planning lane produced a non-positive landed cost')
}

const lockedAgain = simulate(BASELINE)
almost(lockedAgain.direct.landedPerSaleableKg, 16.009706620685247, 1e-9)

function assertPlanning(label: string, sim: ReturnType<typeof simulate>) {
  if (sim.workbook) throw new Error(`${label} must leave the workbook lock`)
  for (const value of [
    sim.direct.landedPerSaleableKg,
    sim.hub.landedPerSaleableKg,
    sim.fobPrice,
    sim.doorToDoorDays.direct,
    sim.doorToDoorDays.hub,
    sim.shelfLife,
  ]) {
    if (!Number.isFinite(value) || value <= 0) {
      throw new Error(`${label} produced a bad figure: ${value}`)
    }
  }
  if (String(sim.doorToDoorDays.direct).includes('999999')) {
    throw new Error(`${label} left an unrounded transit day`)
  }
}

const lambAir = simulate({
  ...BASELINE,
  origin: 'southafrica',
  destination: 'antwerp',
  product: 'lamb',
  mode: 'Frozen',
  haul: 'air',
  hub: 'antwerp',
  dutyBasis: 'preferential',
})
assertPlanning('South Africa lamb air', lambAir)
if (lambAir.coldTarget !== '−18°C') throw new Error('Frozen lamb should stay frozen')

const coffee = simulate({
  ...BASELINE,
  origin: 'vietnam',
  destination: 'hamburg',
  product: 'coffee',
  mode: 'Chilled',
  haul: 'ocean',
  hub: 'hamburg',
  dutyBasis: 'out-of-quota',
})
assertPlanning('Vietnam coffee', coffee)
if (coffee.inputs.mode !== 'Ambient') throw new Error('Coffee must coerce to ambient handling')
if (coffee.coldTarget !== 'Ambient') throw new Error('Coffee handling should be ambient')
if (coffee.inputs.hub === 'hamburg') {
  throw new Error('A Hamburg destination cannot also use Hamburg as the hub')
}

const electronics = simulate({
  ...BASELINE,
  origin: 'china',
  destination: 'rotterdam',
  product: 'electronics',
  mode: 'Ambient',
  haul: 'ocean',
  hub: 'rotterdam',
  dutyBasis: 'out-of-quota',
})
assertPlanning('China electronics', electronics)
if (electronics.inputs.hub === 'rotterdam') {
  throw new Error('A Rotterdam destination cannot also use Rotterdam as the hub')
}

const wine = simulate({
  ...BASELINE,
  origin: 'chile',
  destination: 'london',
  product: 'wine',
  haul: 'ocean',
  hub: 'felixstowe',
  dutyBasis: 'preferential',
})
assertPlanning('Chile wine', wine)

const tea = simulate({
  ...BASELINE,
  origin: 'kenya',
  destination: 'helsinki',
  product: 'tea',
  haul: 'ocean',
  hub: 'rotterdam',
  dutyBasis: 'out-of-quota',
})
assertPlanning('Kenya tea', tea)

const indiaTea = simulate({
  ...BASELINE,
  origin: 'india',
  destination: 'hamburg',
  product: 'tea',
  haul: 'ocean',
  hub: 'hamburg',
  dutyBasis: 'out-of-quota',
})
assertPlanning('India tea', indiaTea)
if (indiaTea.doorToDoorDays.direct < 20) {
  throw new Error('India tea to Hamburg should follow the Suez sea lane, not a short hop')
}

const olive = simulate({
  ...BASELINE,
  origin: 'spain',
  destination: 'helsinki',
  product: 'oliveoil',
  haul: 'ocean',
  hub: 'rotterdam',
  dutyBasis: 'preferential',
})
assertPlanning('Spain olive oil', olive)
if (olive.dutyNote !== '0% · EU internal movement') {
  throw new Error('Spanish olive oil should clear as an EU internal movement')
}
if (olive.doorToDoorDays.direct < 10) {
  throw new Error('Spanish olive oil to Helsinki should sail around Iberia, not cross the continent')
}

const cheese = simulate({
  ...BASELINE,
  origin: 'italy',
  destination: 'stockholm',
  product: 'cheese',
  haul: 'ocean',
  hub: 'hamburg',
  dutyBasis: 'preferential',
})
assertPlanning('Italian cheese', cheese)
if (cheese.doorToDoorDays.direct < 10) {
  throw new Error('Italian cheese to Stockholm should sail west through Gibraltar')
}

const spainRoad = simulate({
  ...BASELINE,
  origin: 'spain',
  destination: 'helsinki',
  product: 'oliveoil',
  haul: 'road',
  hub: 'rotterdam',
  dutyBasis: 'preferential',
})
assertPlanning('Spain olive oil road', spainRoad)
if (spainRoad.inputs.haul !== 'road') {
  throw new Error('Spain should be able to truck olive oil to Finland')
}
if (spainRoad.doorToDoorDays.direct < 4) {
  throw new Error('Valencia to Helsinki by road should take the continental corridor, not a short hop')
}

const irishSea = simulate({
  ...BASELINE,
  origin: 'ireland',
  destination: 'helsinki',
  product: 'beef',
  mode: 'Chilled',
  haul: 'ocean',
  hub: 'rotterdam',
  dutyBasis: 'preferential',
})
assertPlanning('Ireland beef ocean', irishSea)

const milanRoad = simulate({
  ...BASELINE,
  origin: 'spain',
  destination: 'milan',
  product: 'citrus',
  haul: 'road',
  hub: 'algeciras',
  dutyBasis: 'preferential',
})
assertPlanning('Spain citrus road to Milan', milanRoad)
if (milanRoad.inputs.haul !== 'road') {
  throw new Error('Spain should be able to truck citrus to Milan')
}
if (dropPoint(milanRoad.inputs).name !== 'Milan') {
  throw new Error('Road delivery to Milan should end in the city, not at Genoa')
}
if (milanRoad.inputs.lastMile !== 'truck') {
  throw new Error('Road lanes should finish by truck')
}

const workbookLegs = incotermLegs(BASELINE).map((leg) => leg.label)
if (!workbookLegs.includes('Ocean freight Walvis Bay → Rotterdam')) {
  throw new Error('Workbook Incoterms should keep the Rotterdam main haul')
}
if (!workbookLegs.includes('Feeder vessel Rotterdam → Helsinki')) {
  throw new Error('Workbook Incoterms should keep the Helsinki feeder')
}

const spainRoadLegs = incotermLegs(spainRoad.inputs).map((leg) => leg.label)
if (!spainRoadLegs.includes('Road freight Valencia → Helsinki')) {
  throw new Error('Spain road Incoterms should truck to Helsinki')
}
if (spainRoadLegs.some((label) => /TRACES|Feeder vessel|Rotterdam/.test(label))) {
  throw new Error('Spain road Incoterms should not keep ocean border or feeder legs')
}

const coffeeDirect = incotermLegs(
  {
    ...BASELINE,
    origin: 'vietnam',
    destination: 'hamburg',
    product: 'coffee',
    mode: 'Ambient',
    haul: 'ocean',
    hub: 'rotterdam',
    dutyBasis: 'out-of-quota',
  },
  'direct',
).map((leg) => leg.label)
if (!coffeeDirect.includes('Ocean freight Cat Lai → Hamburg')) {
  throw new Error('Direct ocean planning should sail to the destination port')
}
if (coffeeDirect.some((label) => label.includes('Rotterdam'))) {
  throw new Error('Direct ocean planning should not name the unused hub')
}

const directStages = voyageStages(sim, 'direct')
const hubStages = voyageStages(sim, 'hub')
almost(
  directStages.reduce((sum, stage) => sum + stage.perKg, 0),
  sim.direct.landedPerSaleableKg,
  1e-9,
)
almost(
  hubStages.reduce((sum, stage) => sum + stage.perKg, 0),
  sim.hub.landedPerSaleableKg,
  1e-9,
)

const LAND_SHAPES = (countries as { n: string; r: [number, number][][] }[]).flatMap((country) =>
  country.r.map((ring) => {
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
    return { name: country.n, ring, west, east, south, north }
  }),
)

function landHit(lon: number, lat: number) {
  for (const shape of LAND_SHAPES) {
    if (lon < shape.west || lon > shape.east || lat < shape.south || lat > shape.north) continue
    const ring = shape.ring
    let inside = false
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0]
      const yi = ring[i][1]
      const xj = ring[j][0]
      const yj = ring[j][1]
      if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi || 1e-12) + xi) {
        inside = !inside
      }
    }
    if (inside) return shape.name
  }
  return null
}

function nearPort(lon: number, lat: number, port: { lon: number; lat: number }, km: number) {
  const dLat = (lat - port.lat) * 111
  const dLon = (lon - port.lon) * 111 * Math.cos((port.lat * Math.PI) / 180)
  return Math.hypot(dLat, dLon) <= km
}

const rotterdam = HUBS.find((hub) => hub.id === 'rotterdam')!.port
const vuosaari = DESTINATIONS.find((dest) => dest.id === 'helsinki')!.port
const belt = seaCurve(rotterdam, vuosaari)
for (const point of belt) {
  const land = landHit(point.lon, point.lat)
  if (land === 'Denmark' && point.lon > 8 && point.lon < 13 && point.lat > 54.4 && point.lat < 57.8) {
    throw new Error(`Rotterdam to Vuosaari still crosses Denmark at ${point.lon.toFixed(2)}, ${point.lat.toFixed(2)}`)
  }
}

const origins = [...new Map(ORIGINS.map((origin) => [origin.port.name, origin.port])).values()]
const destPorts = DESTINATIONS.map((dest) => dest.port)
const hubPorts = HUBS.map((hub) => hub.port)
const pairs: [{ name: string; lon: number; lat: number }, { name: string; lon: number; lat: number }][] = []
for (const from of origins) {
  for (const to of destPorts) {
    if (from.lon !== to.lon || from.lat !== to.lat) pairs.push([from, to])
  }
  for (const to of hubPorts) pairs.push([from, to])
}
for (const from of hubPorts) {
  for (const to of destPorts) {
    if (Math.hypot(from.lon - to.lon, from.lat - to.lat) > 0.2) pairs.push([from, to])
  }
}

for (const [from, to] of pairs) {
  const curve = seaCurve(from, to)
  const maskHit = seaLaneHitsLand(curve, from, to, 70)
  if (maskHit) {
    throw new Error(`${from.name} to ${to.name} leaves the water at ${maskHit.lon.toFixed(2)}, ${maskHit.lat.toFixed(2)}`)
  }
  for (let i = 1; i < curve.length; i += 1) {
    const a = curve[i - 1]
    const b = curve[i]
    const steps = Math.max(2, Math.ceil(Math.hypot(b.lon - a.lon, b.lat - a.lat) / 0.08))
    for (let s = 0; s <= steps; s += 1) {
      const t = s / steps
      const lon = a.lon + (b.lon - a.lon) * t
      const lat = a.lat + (b.lat - a.lat) * t
      if (nearPort(lon, lat, from, 70) || nearPort(lon, lat, to, 70) || onCarvedWaterway(lon, lat)) continue
      const land = landHit(lon, lat)
      if (land) {
        throw new Error(`${from.name} to ${to.name} crosses ${land} at ${lon.toFixed(2)}, ${lat.toFixed(2)}`)
      }
    }
  }
}

console.log('Model matches the workbook baseline.')
console.log(
  JSON.stringify(
    {
      direct: sim.direct.landedPerSaleableKg,
      hub: sim.hub.landedPerSaleableKg,
      breakEven: sim.breakEvenMt,
      boutique: boutique.cheaper,
      nordic: nordic.cheaper,
    },
    null,
    2,
  ),
)
