import {
  destinationById,
  haulAllowed,
  hubById,
  resolveHub,
  originById,
  type CongestionId,
  type ContainerId,
  type DestinationId,
  type DutyBasis,
  type HaulMode,
  type HubId,
  type InsuranceId,
  type LastMileId,
  type OriginId,
  type ProductId,
} from './lanes.ts'
import { modeFor, productById, type ProductMode } from './products.ts'

export type { ProductMode }
export type Incoterm =
  | 'EXW Windhoek'
  | 'FOB Walvis Bay'
  | 'CIF Helsinki'
  | 'DDP Helsinki'
export type PayTerm =
  | '100% Prepay'
  | 'Letter of Credit (LC)'
  | 'Net 30'
  | 'Net 60'
export type Seat = 'buyer' | 'exporter' | 'hub'
export type RouteId = 'direct' | 'hub'
export type WaypointId =
  | 'windhoek'
  | 'walvis'
  | 'atlantic'
  | 'rotterdam'
  | 'helsinki'

export interface Inputs {
  mode: ProductMode
  annualMt: number
  incoterm: Incoterm
  payTerm: PayTerm
  hubMargin: number
  delayRisk: number
  fxShift: number
  origin: OriginId
  destination: DestinationId
  product: ProductId
  haul: HaulMode
  hub: HubId
  dutyBasis: DutyBasis
  container: ContainerId
  insurance: InsuranceId
  lastMile: LastMileId
  congestion: CongestionId
}

export const BASELINE: Inputs = {
  mode: 'Chilled',
  annualMt: 44,
  incoterm: 'FOB Walvis Bay',
  payTerm: 'Letter of Credit (LC)',
  hubMargin: 0.12,
  delayRisk: 0.015,
  fxShift: 0,
  origin: 'namibia',
  destination: 'helsinki',
  product: 'beef',
  haul: 'ocean',
  hub: 'rotterdam',
  dutyBasis: 'preferential',
  container: '40hc',
  insurance: 'icc-a',
  lastMile: 'feeder',
  congestion: 'clear',
}

export function isWorkbookLane(inputs: Inputs): boolean {
  return (
    inputs.origin === 'namibia' &&
    inputs.destination === 'helsinki' &&
    inputs.product === 'beef' &&
    inputs.haul === 'ocean' &&
    inputs.hub === 'rotterdam' &&
    inputs.dutyBasis === 'preferential' &&
    inputs.container === '40hc' &&
    inputs.insurance === 'icc-a' &&
    inputs.lastMile === 'feeder' &&
    inputs.congestion === 'clear'
  )
}

export function incotermLabel(incoterm: Incoterm, inputs: Inputs): string {
  const origin = originById(inputs.origin)
  const dest = destinationById(inputs.destination)
  if (incoterm === 'EXW Windhoek') return `EXW ${origin.plant.name}`
  if (incoterm === 'FOB Walvis Bay') return `FOB ${loadPoint(inputs).name}`
  if (incoterm === 'CIF Helsinki') return `CIF ${dest.city}`
  return `DDP ${dest.city}`
}

export const CONST = {
  usdPerEur: 1.0677,
  fobChilled: 14.5,
  fobFrozen: 10.2,
  payloadKg: 22000,
  inlandEur: 1350,
  exportDocsEur: 420,
  oceanUsd: 4800,
  surchargeEur: 1250,
  feederUsd: 3000,
  destEur: 650,
  coldEur: 380,
  bcpEur: 320,
  brokerEur: 180,
  dutyRate: 0,
  insRate: 0.004,
  overheadEur: 16000,
  finRate: 0.065,
  lcFeeRate: 0.01,
  spoilChilled: 0.01,
  spoilFrozen: 0.002,
  hubDelayShare: 0.5,
  wholesaleChilled: 24,
  wholesaleFrozen: 17,
  finDays: {
    '100% Prepay': 50,
    'Letter of Credit (LC)': 32,
    'Net 30': 10,
    'Net 60': -28,
  } satisfies Record<PayTerm, number>,
  oceanEur: Math.round(4800 / 1.0677),
  feederEur: Math.round(3000 / 1.0677),
  nlUnitEur: 44573670 / 3750880 / 1.0677,
  noUnitEur: 12888980 / 800318 / 1.0677,
  nlShare: 3750880 / 4831230,
  shelfLifeChilled: 105,
  shelfLifeFrozen: 540,
  transit: {
    inland: 1,
    ocean: 20,
    rotterdamDirect: 2,
    rotterdamHub: 4,
    feeder: 6,
  },
} as const

export const logPerCont =
  CONST.oceanEur +
  CONST.surchargeEur +
  CONST.feederEur +
  CONST.destEur +
  CONST.coldEur
export const borderPerCont = CONST.bcpEur + CONST.brokerEur
export const originPerCont = CONST.inlandEur + CONST.exportDocsEur

export interface CostStack {
  fob: number
  logistics: number
  border: number
  insurance: number
  duty: number
  overhead: number
  hubMargin: number
  workingCapital: number
  total: number
}

export interface RouteResult {
  containers: number
  fillRate: number
  spoilRate: number
  saleableKg: number
  stack: CostStack
  landedPerShippedKg: number
  landedPerSaleableKg: number
  annualLanded: number
  wholesale: number
  grossMarginPerKg: number
  grossMarginYear: number
  chart: ChartSlice[]
}

export interface ChartSlice {
  key: string
  label: string
  direct: number
  hub: number
}

export interface BreakEvenPoint {
  mt: number
  direct: number
  hub: number
}

export interface Simulation {
  inputs: Inputs
  fobPrice: number
  annualKg: number
  finDays: number
  lcFee: number
  spoilDirect: number
  spoilHub: number
  direct: RouteResult
  hub: RouteResult
  savingPerKg: number
  savingPerYear: number
  cheaper: RouteId
  breakEvenMt: number | null
  curve: BreakEvenPoint[]
  extraHoldDays: number
  doorToDoorDays: { direct: number; hub: number }
  remainingShelf: { direct: number; hub: number }
  shelfLife: number
  coldTarget: string
  workbook: boolean
  laneTitle: string
  dutyNote: string
  hubName: string
  originPerCont: number
  freightPerCont: number
  destPerCont: number
  overheadEur: number
  voyageLegs: {
    direct: VoyageLeg
    hub: VoyageLeg
  }
}

export interface VoyageLeg {
  plant: number
  inland: number
  port: number
  freight: number
  lastMile: number
}

function fobFor(mode: ProductMode, fxShift: number): number {
  const base = mode === 'Frozen' ? CONST.fobFrozen : CONST.fobChilled
  return base / (1 + fxShift)
}

function spoilBase(mode: ProductMode): number {
  return mode === 'Frozen' ? CONST.spoilFrozen : CONST.spoilChilled
}

function wholesaleFor(mode: ProductMode): number {
  return mode === 'Frozen' ? CONST.wholesaleFrozen : CONST.wholesaleChilled
}

export function extraHoldDays(delayRisk: number): number {
  return delayRisk * 180
}

function doorDays(route: RouteId, delayRisk: number): number {
  const dwell =
    route === 'hub' ? CONST.transit.rotterdamHub : CONST.transit.rotterdamDirect
  return (
    CONST.transit.inland +
    CONST.transit.ocean +
    dwell +
    CONST.transit.feeder +
    extraHoldDays(delayRisk)
  )
}

function chartFor(
  annualKg: number,
  direct: RouteResult,
  hub: RouteResult,
): ChartSlice[] {
  const dOrigin = direct.containers * originPerCont
  const hOrigin = (annualKg / CONST.payloadKg) * originPerCont
  const dOcean =
    direct.containers * (CONST.oceanEur + CONST.surchargeEur + CONST.feederEur)
  const hOcean =
    (annualKg / CONST.payloadKg) *
    (CONST.oceanEur + CONST.surchargeEur + CONST.feederEur)
  const dCold =
    dOrigin + direct.containers * (CONST.destEur + CONST.coldEur)
  const hCold =
    hOrigin + (annualKg / CONST.payloadKg) * (CONST.destEur + CONST.coldEur)
  const dSpoil =
    direct.landedPerSaleableKg - direct.landedPerShippedKg
  const hSpoil = hub.landedPerSaleableKg - hub.landedPerShippedKg

  return [
    {
      key: 'fob',
      label: 'FOB product',
      direct: (direct.stack.fob - dOrigin) / annualKg,
      hub: (hub.stack.fob - hOrigin) / annualKg,
    },
    {
      key: 'ocean',
      label: 'Ocean & Feeder Freight',
      direct: dOcean / annualKg,
      hub: hOcean / annualKg,
    },
    {
      key: 'cold',
      label: 'Inland Reefer & Cold Storage',
      direct: dCold / annualKg,
      hub: hCold / annualKg,
    },
    {
      key: 'border',
      label: 'BCP / Customs / Insurance',
      direct:
        (direct.stack.border +
          direct.stack.insurance +
          direct.stack.duty +
          direct.stack.overhead) /
        annualKg,
      hub:
        (hub.stack.border + hub.stack.insurance + hub.stack.duty + hub.stack.overhead) /
        annualKg,
    },
    {
      key: 'wc',
      label: 'Working Capital & Spoilage',
      direct: direct.stack.workingCapital / annualKg + dSpoil,
      hub: hub.stack.workingCapital / annualKg + hSpoil,
    },
    {
      key: 'margin',
      label: 'Hub Margin',
      direct: 0,
      hub: hub.stack.hubMargin / annualKg,
    },
  ]
}

function routeDirect(inputs: Inputs, fob: number, annualKg: number): RouteResult {
  const spoil = spoilBase(inputs.mode) + inputs.delayRisk
  const finDays = CONST.finDays[inputs.payTerm]
  const lc = inputs.payTerm === 'Letter of Credit (LC)' ? CONST.lcFeeRate : 0
  const containers = Math.max(1, Math.ceil(annualKg / CONST.payloadKg))
  const fillRate = annualKg / (containers * CONST.payloadKg)
  const fobCost = fob * annualKg
  const logistics = containers * logPerCont
  const border = containers * borderPerCont
  const insurance = CONST.insRate * (fobCost + logistics)
  const duty = CONST.dutyRate * fobCost
  const overhead = CONST.overheadEur
  const workingCapital =
    (fobCost * CONST.finRate * finDays) / 365 + fobCost * lc
  const total =
    fobCost + logistics + border + insurance + duty + overhead + workingCapital
  const saleableKg = annualKg * (1 - spoil)
  const landedPerShippedKg = total / annualKg
  const landedPerSaleableKg = landedPerShippedKg / (1 - spoil)
  const wholesale = wholesaleFor(inputs.mode)
  return {
    containers,
    fillRate,
    spoilRate: spoil,
    saleableKg,
    stack: {
      fob: fobCost,
      logistics,
      border,
      insurance,
      duty,
      overhead,
      hubMargin: 0,
      workingCapital,
      total,
    },
    landedPerShippedKg,
    landedPerSaleableKg,
    annualLanded: landedPerSaleableKg * saleableKg,
    wholesale,
    grossMarginPerKg: wholesale - landedPerSaleableKg,
    grossMarginYear: (wholesale - landedPerSaleableKg) * saleableKg,
    chart: [],
  }
}

function routeHub(inputs: Inputs, fob: number, annualKg: number): RouteResult {
  const spoil = spoilBase(inputs.mode) + inputs.delayRisk * CONST.hubDelayShare
  const finDays = CONST.finDays[inputs.payTerm]
  const lc = inputs.payTerm === 'Letter of Credit (LC)' ? CONST.lcFeeRate : 0
  const containers = annualKg / CONST.payloadKg
  const fobCost = fob * annualKg
  const logistics = containers * logPerCont
  const border = containers * borderPerCont
  const insurance = CONST.insRate * (fobCost + logistics)
  const duty = CONST.dutyRate * fobCost
  const base = fobCost + logistics + border + insurance + duty
  const hubMargin = inputs.hubMargin * base
  const invoice = base + hubMargin
  const workingCapital =
    (invoice * CONST.finRate * finDays) / 365 + invoice * lc
  const total = invoice + workingCapital
  const saleableKg = annualKg * (1 - spoil)
  const landedPerShippedKg = total / annualKg
  const landedPerSaleableKg = landedPerShippedKg / (1 - spoil)
  const wholesale = wholesaleFor(inputs.mode)
  return {
    containers,
    fillRate: 1,
    spoilRate: spoil,
    saleableKg,
    stack: {
      fob: fobCost,
      logistics,
      border,
      insurance,
      duty,
      overhead: 0,
      hubMargin,
      workingCapital,
      total,
    },
    landedPerShippedKg,
    landedPerSaleableKg,
    annualLanded: landedPerSaleableKg * saleableKg,
    wholesale,
    grossMarginPerKg: wholesale - landedPerSaleableKg,
    grossMarginYear: (wholesale - landedPerSaleableKg) * saleableKg,
    chart: [],
  }
}

function landedAt(
  inputs: Inputs,
  mt: number,
): { direct: number; hub: number } {
  const annualKg = mt * 1000
  const fob = fobFor(inputs.mode, inputs.fxShift)
  const d = routeDirect(inputs, fob, annualKg)
  const h = routeHub(inputs, fob, annualKg)
  return { direct: d.landedPerSaleableKg, hub: h.landedPerSaleableKg }
}

export function breakEvenVolume(inputs: Inputs): number | null {
  for (let i = 0; i <= 2350; i += 1) {
    const mt = 5 + i * 0.1
    const row = landedAt(inputs, mt)
    if (row.direct <= row.hub) return Math.round(mt * 10) / 10
  }
  return null
}

export function volumeCurve(inputs: Inputs): BreakEvenPoint[] {
  const points: BreakEvenPoint[] = []
  for (let mt = 5; mt <= 240; mt += 1) {
    const row = landedAt(inputs, mt)
    points.push({ mt, direct: row.direct, hub: row.hub })
  }
  if (points[points.length - 1]?.mt !== 240) {
    const row = landedAt(inputs, 240)
    points.push({ mt: 240, direct: row.direct, hub: row.hub })
  }
  return points
}

export function prepareLane(inputs: Inputs): Inputs {
  const product = productById(inputs.product)
  const haul = haulAllowed(inputs.origin, inputs.haul, inputs.destination) ? inputs.haul : 'ocean'
  return {
    ...inputs,
    haul,
    hub: resolveHub(inputs.hub, inputs.destination),
    lastMile: haul === 'ocean' ? inputs.lastMile : 'truck',
    mode: modeFor(product, inputs.mode),
  }
}

export function simulate(inputs: Inputs): Simulation {
  const lane = prepareLane(inputs)
  if (!isWorkbookLane(lane)) {
    throw new Error('Planning lanes are simulated after the chart atlas loads')
  }
  return simulateWorkbook(lane)
}

function simulateWorkbook(inputs: Inputs): Simulation {
  const annualKg = inputs.annualMt * 1000
  const fobPrice = fobFor(inputs.mode, inputs.fxShift)
  const direct = routeDirect(inputs, fobPrice, annualKg)
  const hub = routeHub(inputs, fobPrice, annualKg)
  const chart = chartFor(annualKg, direct, hub)
  direct.chart = chart
  hub.chart = chart
  const savingPerKg = hub.landedPerSaleableKg - direct.landedPerSaleableKg
  const shelfLife =
    inputs.mode === 'Frozen' ? CONST.shelfLifeFrozen : CONST.shelfLifeChilled
  const hold = extraHoldDays(inputs.delayRisk)
  const dtdDirect = doorDays('direct', inputs.delayRisk)
  const dtdHub = doorDays('hub', inputs.delayRisk)
  return {
    inputs,
    fobPrice,
    annualKg,
    finDays: CONST.finDays[inputs.payTerm],
    lcFee: inputs.payTerm === 'Letter of Credit (LC)' ? CONST.lcFeeRate : 0,
    spoilDirect: direct.spoilRate,
    spoilHub: hub.spoilRate,
    direct,
    hub,
    savingPerKg,
    savingPerYear: savingPerKg * annualKg,
    cheaper: savingPerKg >= 0 ? 'direct' : 'hub',
    breakEvenMt: breakEvenVolume(inputs),
    curve: volumeCurve(inputs),
    extraHoldDays: hold,
    doorToDoorDays: { direct: dtdDirect, hub: dtdHub },
    remainingShelf: {
      direct: Math.max(0, shelfLife - dtdDirect),
      hub: Math.max(0, shelfLife - dtdHub),
    },
    shelfLife,
    coldTarget: inputs.mode === 'Frozen' ? '−18°C' : '0–2°C',
    workbook: true,
    laneTitle: 'Namibia → Finland',
    dutyNote: '0% under the EU trade deal with southern Africa',
    hubName: 'Rotterdam',
    originPerCont,
    freightPerCont: CONST.oceanEur + CONST.surchargeEur + CONST.feederEur,
    destPerCont: CONST.destEur + CONST.coldEur,
    overheadEur: CONST.overheadEur,
    voyageLegs: {
      direct: workbookLeg(direct, originPerCont),
      hub: workbookLeg(hub, originPerCont),
    },
  }
}

function workbookLeg(result: RouteResult, originPerCont: number): VoyageLeg {
  const units = result.containers
  const origin = units * originPerCont
  return {
    plant: Math.max(0, result.stack.fob - origin),
    inland: units * CONST.inlandEur,
    port: result.stack.border + units * (CONST.exportDocsEur + CONST.destEur + CONST.coldEur),
    freight: units * (CONST.oceanEur + CONST.surchargeEur),
    lastMile: units * CONST.feederEur,
  }
}

export function riskWaypoint(incoterm: Incoterm): WaypointId {
  if (incoterm === 'EXW Windhoek') return 'windhoek'
  if (incoterm === 'DDP Helsinki') return 'helsinki'
  return 'walvis'
}

export function loadPoint(inputs: Inputs) {
  const origin = originById(inputs.origin)
  if (inputs.haul === 'air') return origin.airport
  if (inputs.haul === 'road') return origin.plant
  return origin.port
}

export function dropPoint(inputs: Inputs) {
  const dest = destinationById(inputs.destination)
  if (inputs.haul === 'air') return dest.airport
  if (inputs.haul === 'road') return dest.cityPlace
  return dest.port
}

export function riskLabel(incoterm: Incoterm, inputs: Inputs = BASELINE): string {
  const origin = originById(inputs.origin)
  const dest = destinationById(inputs.destination)
  const load = loadPoint(inputs)
  if (incoterm === 'EXW Windhoek') return `Seller's premises, ${origin.plant.name}`
  if (incoterm === 'FOB Walvis Bay')
    return inputs.haul === 'air'
      ? `Handed to the airline, ${load.name}`
      : inputs.haul === 'road'
        ? `Handed to the haulier, ${load.name}`
        : `On board the vessel, ${load.name}`
  if (incoterm === 'CIF Helsinki')
    return `Risk passes at ${load.name} — seller still pays freight and insurance to ${dest.city}`
  return `Delivered ${dest.city}, ready for unloading`
}

export interface LegPay {
  id: string
  label: string
  exw: 'Buyer' | 'Seller'
  fob: 'Buyer' | 'Seller'
  cif: 'Buyer' | 'Seller'
  ddp: 'Buyer' | 'Seller'
}

export function incotermLegs(inputs: Inputs = BASELINE, route: RouteId = 'direct'): LegPay[] {
  const origin = originById(inputs.origin)
  const dest = destinationById(inputs.destination)
  const hub = hubById(inputs.hub)
  const product = productById(inputs.product)
  const load = loadPoint(inputs)
  const drop = dropPoint(inputs)
  const workbook = isWorkbookLane(inputs)
  const haul =
    inputs.haul === 'air'
      ? 'Air freight'
      : inputs.haul === 'road'
        ? product.cold
          ? 'Road reefer'
          : 'Road freight'
        : 'Ocean freight'
  const truck = product.cold ? 'Reefer truck' : 'Road truck'
  const lastMile =
    inputs.haul !== 'ocean' || inputs.lastMile === 'truck' ? truck : 'Feeder vessel'
  const mainEnd =
    workbook && inputs.haul === 'ocean'
      ? hub.name
      : inputs.haul === 'ocean' && route === 'hub'
        ? hub.name
        : drop.name
  const onwardFrom =
    workbook && inputs.haul === 'ocean'
      ? hub.name
      : inputs.haul === 'ocean' && route === 'hub'
        ? hub.name
        : drop.name
  const eu = origin.regime === 'eu'
  return [
    {
      id: 'inland',
      label: `${product.cold ? 'Inland reefer' : 'Inland haul'} ${origin.plant.name} → ${load.name}`,
      exw: 'Buyer',
      fob: 'Seller',
      cif: 'Seller',
      ddp: 'Seller',
    },
    {
      id: 'export',
      label: eu
        ? `${origin.country} intra-EU dispatch papers`
        : product.family === 'Goods'
          ? `${origin.country} export clearance`
          : `${origin.country} export clearance and health certificate`,
      exw: 'Buyer',
      fob: 'Seller',
      cif: 'Seller',
      ddp: 'Seller',
    },
    {
      id: 'load',
      label: inputs.haul === 'road' ? `Handover at ${load.name}` : `Loading at ${load.name}`,
      exw: 'Buyer',
      fob: 'Seller',
      cif: 'Seller',
      ddp: 'Seller',
    },
    {
      id: 'ocean',
      label: `${haul} ${load.name} → ${mainEnd}`,
      exw: 'Buyer',
      fob: 'Buyer',
      cif: 'Seller',
      ddp: 'Seller',
    },
    {
      id: 'ins',
      label: 'Cargo insurance',
      exw: 'Buyer',
      fob: 'Buyer',
      cif: 'Seller',
      ddp: 'Seller',
    },
    {
      id: 'bcp',
      label: eu
        ? 'No third-country border post'
        : product.family === 'Goods'
          ? 'Import customs and border checks'
          : 'Border control, TRACES and import customs',
      exw: 'Buyer',
      fob: 'Buyer',
      cif: 'Buyer',
      ddp: 'Seller',
    },
    {
      id: 'duty',
      label: `Import duty (${origin.regime === 'epa' ? '0% under the EU–SADC EPA' : origin.regime === 'eu' ? '0% · EU internal' : 'selected duty basis'})`,
      exw: 'Buyer',
      fob: 'Buyer',
      cif: 'Buyer',
      ddp: 'Seller',
    },
    {
      id: 'feeder',
      label:
        inputs.haul === 'road' || onwardFrom === dest.city
          ? `City delivery in ${dest.city}`
          : `${lastMile} ${onwardFrom} → ${dest.city}`,
      exw: 'Buyer',
      fob: 'Buyer',
      cif: 'Seller',
      ddp: 'Seller',
    },
    {
      id: 'delivery',
      label: `Delivery to the buyer's ${dest.city} warehouse`,
      exw: 'Buyer',
      fob: 'Buyer',
      cif: 'Buyer',
      ddp: 'Seller',
    },
  ]
}

export const INCOTERM_LEGS: LegPay[] = incotermLegs(BASELINE)

export interface IncotermSplit {
  buyerPays: number
  sellerPays: number
  buyerLegs: number
  sellerLegs: number
  goodsInvoice: number
}

export function incotermSplit(sim: Simulation): IncotermSplit {
  const { inputs, annualKg, direct } = sim
  const originAnnual = direct.containers * sim.originPerCont
  const freightAnnual = direct.containers * sim.freightPerCont
  const destAnnual = direct.containers * sim.destPerCont
  const importAnnual =
    direct.stack.border + direct.stack.duty + direct.stack.overhead
  const goodsInvoice =
    sim.fobPrice * annualKg -
    (inputs.incoterm === 'EXW Windhoek' ? originAnnual : 0)
  const sellerFreight =
    inputs.incoterm === 'CIF Helsinki' || inputs.incoterm === 'DDP Helsinki'
  const sellerImport = inputs.incoterm === 'DDP Helsinki'
  const buyerLegs =
    (inputs.incoterm === 'EXW Windhoek' ? originAnnual : 0) +
    (sellerFreight ? 0 : freightAnnual + direct.stack.insurance) +
    (sellerImport ? 0 : destAnnual + importAnnual)
  const sellerLegs =
    (inputs.incoterm === 'EXW Windhoek' ? 0 : originAnnual) +
    (sellerFreight ? freightAnnual + direct.stack.insurance : 0) +
    (sellerImport ? destAnnual + importAnnual : 0)
  return {
    buyerPays: goodsInvoice + buyerLegs,
    sellerPays: sellerLegs,
    buyerLegs,
    sellerLegs,
    goodsInvoice,
  }
}

export function payerFor(leg: LegPay, incoterm: Incoterm): 'Buyer' | 'Seller' {
  if (incoterm === 'EXW Windhoek') return leg.exw
  if (incoterm === 'FOB Walvis Bay') return leg.fob
  if (incoterm === 'CIF Helsinki') return leg.cif
  return leg.ddp
}

export interface SeatBooks {
  seat: Seat
  title: string
  role: string
  revenue: number
  cost: number
  profit: number
  profitPerKg: number
  cashDays: number
  cashTied: number
  levers: { title: string; body: string }[]
  lines: { label: string; value: number; hint?: string }[]
}

export function seatBooks(sim: Simulation, seat: Seat, route: RouteId): SeatBooks {
  const { inputs, annualKg, fobPrice, direct, hub } = sim
  const chosen = route === 'direct' ? direct : hub
  const originAnnual = direct.containers * sim.originPerCont
  const oceanAnnual = direct.containers * sim.freightPerCont
  const insurance = direct.stack.insurance
  const borderDuty = direct.stack.border + direct.stack.duty
  const destDelivery = direct.containers * sim.destPerCont

  if (seat === 'buyer') {
    const cashDays = sim.finDays + sim.doorToDoorDays[route]
    return {
      seat,
      title: `${destinationById(inputs.destination).country} Buyer`,
      role: `Importer / retailer, ${destinationById(inputs.destination).city}`,
      revenue: chosen.wholesale * chosen.saleableKg,
      cost: chosen.stack.total,
      profit: chosen.grossMarginYear,
      profitPerKg: chosen.grossMarginPerKg,
      cashDays,
      cashTied: chosen.stack.fob * (sim.finDays / 365),
      levers: [
        {
          title: 'Volume versus hub margin',
          body: `Below break-even, buy through ${sim.hubName}. Above it, the importer overhead and dead freight are worth carrying.`,
        },
        {
          title: 'Incoterm is a work split',
          body:
            inputs.incoterm === 'EXW Windhoek'
              ? `EXW puts every leg, including ${originById(inputs.origin).country} export clearance, on the buyer. Risk passes at the ${originById(inputs.origin).plant.name} gate.`
              : inputs.incoterm === 'FOB Walvis Bay'
                ? `FOB keeps main-haul risk and freight with you. Risk passes when the goods leave ${loadPoint(inputs).name}.`
                : inputs.incoterm === 'CIF Helsinki'
                  ? `CIF looks delivered, but risk still passes at ${loadPoint(inputs).name} even though the seller pays freight and insurance to ${destinationById(inputs.destination).city}.`
                  : `DDP puts import clearance and delivery on the exporter. Risk passes only when the goods are ready for unloading in ${destinationById(inputs.destination).city}.`,
        },
        {
          title: 'Payment terms buy time',
          body: 'Net 60 turns supplier credit into a financing benefit. An LC adds a 1% bank fee and 32 cash days.',
        },
      ],
      lines: [
        { label: 'Wholesale sales on saleable kg', value: chosen.wholesale * chosen.saleableKg },
        { label: 'Landed cost, chosen route', value: chosen.stack.total },
        { label: 'Gross margin', value: chosen.grossMarginYear },
        {
          label: 'Direct vs hub swing',
          value: sim.savingPerYear,
          hint: 'Positive means Direct is cheaper',
        },
      ],
    }
  }

  if (seat === 'exporter') {
    const sellerPaysOrigin = inputs.incoterm !== 'EXW Windhoek'
    const sellerPaysFreight =
      inputs.incoterm === 'CIF Helsinki' || inputs.incoterm === 'DDP Helsinki'
    const sellerPaysImport = inputs.incoterm === 'DDP Helsinki'
    let invoice = fobPrice * annualKg
    if (inputs.incoterm === 'EXW Windhoek') invoice -= originAnnual
    if (sellerPaysFreight) invoice += oceanAnnual + insurance
    if (sellerPaysImport) invoice += borderDuty + destDelivery + sim.overheadEur
    const cost =
      (sellerPaysOrigin ? originAnnual : 0) +
      (sellerPaysFreight ? oceanAnnual + insurance : 0) +
      (sellerPaysImport ? borderDuty + destDelivery + sim.overheadEur : 0)
    const profit = invoice - cost
    const cashDays =
      inputs.payTerm === '100% Prepay'
        ? 0
        : inputs.payTerm === 'Letter of Credit (LC)'
          ? 8
          : inputs.payTerm === 'Net 30'
            ? 30
            : 60
    return {
      seat,
      title: `${originById(inputs.origin).country} Exporter`,
      role: `${originById(inputs.origin).plant.name} plant, FOB ${originById(inputs.origin).port.name} desk`,
      revenue: invoice,
      cost,
      profit,
      profitPerKg: profit / annualKg,
      cashDays,
      cashTied: invoice * (cashDays / 365),
      levers: [
        {
          title: 'Defend the FOB price',
          body: `A weaker euro versus the origin currency lifts the euro invoice you need to hold ${originById(inputs.origin).fxName} proceeds.`,
        },
        {
          title: 'Do not gift CIF blindly',
          body: `CIF moves freight and insurance onto your invoice, while transit risk still sits with the ${destinationById(inputs.destination).country} buyer.`,
        },
        {
          title: 'Cash arrives on the payment term',
          body: 'Prepay funds production. Net 60 leaves the exporter carrying two months of receivables.',
        },
      ],
      lines: [
        { label: 'Invoice under the selected Incoterm', value: invoice },
        { label: 'Origin, freight and import legs you fund', value: cost },
        { label: 'Net proceeds after those legs', value: profit },
        {
          label: 'EUR FOB after the FX shift',
          value: fobPrice,
          hint: '€ / kg',
        },
      ],
    }
  }

  const buy = hub.stack.fob + hub.stack.logistics + hub.stack.border + hub.stack.insurance + hub.stack.duty
  const sell = buy + hub.stack.hubMargin
  const cashDays = 18 + Math.max(0, sim.finDays) * 0.25
  return {
    seat: 'hub',
    title: `${sim.hubName} Hub Distributor`,
    role: 'EU entry consolidator, already cleared stock',
    revenue: sell,
    cost: buy,
    profit: hub.stack.hubMargin,
    profitPerKg: hub.stack.hubMargin / annualKg,
    cashDays,
    cashTied: buy * (cashDays / 365),
    levers: [
      {
        title: 'Sell the last pallet',
        body: 'Your edge is fill rate. A 12 MT boutique buyer cannot fill a 22-tonne container; you can.',
      },
      {
        title: 'Price the buffer',
        body: `Hub stock is treated as EU-cleared, so the ${destinationById(inputs.destination).country} buyer carries only half the delay-risk percentage.`,
      },
      {
        title: 'Watch the volume flip',
        body: 'Once the buyer clears break-even, your margin is the first line they will try to delete.',
      },
    ],
    lines: [
      { label: 'Buy-in landed cost before margin', value: buy },
      { label: `Invoice to the ${destinationById(inputs.destination).country} buyer`, value: sell },
      { label: 'Hub margin earned', value: hub.stack.hubMargin },
      { label: 'Buyer delay-risk share', value: sim.spoilHub, hint: 'spoilage rate' },
    ],
  }
}

export interface WaypointInfo {
  id: WaypointId
  name: string
  place: string
  daysFromStart: { direct: number; hub: number }
  costNote: string
  costEur: number
}

export const WAYPOINTS: WaypointInfo[] = [
  {
    id: 'windhoek',
    name: 'Windhoek',
    place: 'Abattoir gate',
    daysFromStart: { direct: 0, hub: 0 },
    costNote: 'Inland reefer and export papers sit inside the FOB price, except under EXW.',
    costEur: originPerCont,
  },
  {
    id: 'walvis',
    name: 'Walvis Bay',
    place: 'Load port',
    daysFromStart: { direct: CONST.transit.inland, hub: CONST.transit.inland },
    costNote: 'FOB and CIF risk both pass when the reefer is on board here.',
    costEur: CONST.oceanEur + CONST.surchargeEur,
  },
  {
    id: 'atlantic',
    name: 'Atlantic sea lane',
    place: 'Walvis Bay → Rotterdam',
    daysFromStart: {
      direct: CONST.transit.inland + CONST.transit.ocean / 2,
      hub: CONST.transit.inland + CONST.transit.ocean / 2,
    },
    costNote: 'ONE 40ft HC reefer proxy, South Africa → Rotterdam, USD 4,800 plus surcharges.',
    costEur: CONST.oceanEur + CONST.surchargeEur,
  },
  {
    id: 'rotterdam',
    name: 'Rotterdam Hub',
    place: 'EU entry and consolidation',
    daysFromStart: {
      direct: CONST.transit.inland + CONST.transit.ocean + CONST.transit.rotterdamDirect,
      hub: CONST.transit.inland + CONST.transit.ocean + CONST.transit.rotterdamHub,
    },
    costNote: 'Direct treats Rotterdam as a transit BCP. The hub clears, holds and resells.',
    costEur: borderPerCont,
  },
  {
    id: 'helsinki',
    name: 'Helsinki Vuosaari',
    place: 'Destination warehouse',
    daysFromStart: {
      direct:
        CONST.transit.inland +
        CONST.transit.ocean +
        CONST.transit.rotterdamDirect +
        CONST.transit.feeder,
      hub:
        CONST.transit.inland +
        CONST.transit.ocean +
        CONST.transit.rotterdamHub +
        CONST.transit.feeder,
    },
    costNote: 'ONE Helsinki outport additional, USD 3,000, plus handling and cold-store dwell.',
    costEur: CONST.feederEur + CONST.destEur + CONST.coldEur,
  },
]

export interface VoyageStage {
  id: string
  label: string
  hint: string
  perKg: number
}

export function voyageStages(sim: Simulation, route: RouteId): VoyageStage[] {
  const result = route === 'direct' ? sim.direct : sim.hub
  const kg = Math.max(result.saleableKg, 1)
  const perKg = (value: number) => value / kg
  const leg = sim.voyageLegs[route]
  const plant = leg.plant
  const inland = leg.inland
  const port = leg.port
  const freight = leg.freight
  const lastMile = leg.lastMile

  const haulWord =
    sim.inputs.haul === 'air' ? 'Air freight' : sim.inputs.haul === 'road' ? 'Road freight' : 'Sea freight'
  const stages: VoyageStage[] = [
    {
      id: 'plant',
      label: 'Farm or plant',
      hint: 'The goods themselves, before the journey starts.',
      perKg: perKg(plant),
    },
    {
      id: 'inland',
      label: 'Inland',
      hint: 'The trip from the farm or plant to the load point.',
      perKg: perKg(inland),
    },
    {
      id: 'port',
      label: 'Port and papers',
      hint: 'Handling, export papers, and the border check.',
      perKg: perKg(port),
    },
    {
      id: 'freight',
      label: haulWord,
      hint: 'The main haul toward the market.',
      perKg: perKg(freight),
    },
    {
      id: 'hub',
      label: 'Hub',
      hint:
        route === 'hub'
          ? 'The hub buys the lot, clears it, and sells it on by the kilo.'
          : 'Direct skips the hub, so this stage adds nothing.',
      perKg: perKg(result.stack.hubMargin),
    },
    {
      id: 'duty',
      label: 'Duty',
      hint: 'Import tax, if this origin and product owe any.',
      perKg: perKg(result.stack.duty),
    },
    {
      id: 'last',
      label: 'Last mile',
      hint: 'The final leg into the destination city.',
      perKg: perKg(lastMile),
    },
  ]
  const named = stages.reduce((sum, stage) => sum + stage.perKg, 0)
  const rest = result.landedPerSaleableKg - named
  stages.push({
    id: 'rest',
    label: 'Cover and finance',
    hint: 'Insurance, cash tied up in the trip, and goods lost along the way.',
    perKg: rest,
  })
  return stages
}
