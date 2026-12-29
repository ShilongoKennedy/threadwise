import { roadKm, seaKm } from './geo.ts'
import {
  destinationById,
  hubById,
  kmBetween,
  originById,
  payloadKg,
  priceIndex,
  type Place,
} from './lanes.ts'
import {
  CONST,
  dropPoint,
  extraHoldDays,
  loadPoint,
  type ChartSlice,
  type Inputs,
  type RouteId,
  type RouteResult,
  type Simulation,
} from './model.ts'
import { productById } from './products.ts'

function dutyPerKg(inputs: Inputs, fob: number): { perKg: number; note: string } {
  const origin = originById(inputs.origin)
  if (origin.regime !== 'third' || inputs.dutyBasis === 'preferential') {
    return {
      perKg: 0,
      note:
        origin.regime === 'eu'
          ? '0% · EU internal movement'
          : origin.regime === 'epa'
            ? '0% under the EU trade deal with southern Africa'
            : 'Preferential rate selected, planned at 0%',
    }
  }
  if (inputs.dutyBasis === 'in-quota') {
    return { perKg: fob * 0.2, note: 'Inside the quota, planned at 20% of the goods price' }
  }
  const product = productById(inputs.product)
  if (product.id === 'beef' || product.id === 'lamb') {
    const specific = inputs.mode === 'Frozen' ? 3.041 : 3.034
    return {
      perKg: fob * product.mfnRate + specific,
      note: `Full duty · ${(product.mfnRate * 100).toFixed(1)}% plus €${specific.toFixed(3)} a kilo`,
    }
  }
  const specific = inputs.mode === 'Frozen' ? product.mfnSpecific : product.mfnSpecific
  return {
    perKg: fob * product.mfnRate + specific,
    note: `Full duty, planned at ${(product.mfnRate * 100).toFixed(1)}% of the goods price`,
  }
}

export function planningCosts(inputs: Inputs) {
  const origin = originById(inputs.origin)
  const dest = destinationById(inputs.destination)
  const hub = hubById(inputs.hub)
  const load = loadPoint(inputs)
  const drop = dropPoint(inputs)
  const box = inputs.container === '20rf' ? 0.62 : 1
  const congestionDays =
    inputs.congestion === 'severe' ? 8 : inputs.congestion === 'moderate' ? 3 : 0
  const congestionEur =
    inputs.congestion === 'severe' ? 420 : inputs.congestion === 'moderate' ? 180 : 0
  const insRate =
    inputs.insurance === 'icc-a' ? CONST.insRate : inputs.insurance === 'icc-c' ? 0.002 : 0
  const spanKm = (from: Place, to: Place) =>
    inputs.haul === 'ocean'
      ? seaKm(from, to)
      : inputs.haul === 'road'
        ? roadKm(from, to)
        : kmBetween(from, to)
  const mainKm = spanKm(load, inputs.haul === 'ocean' ? hub.port : drop)
  const onwardKm =
    inputs.haul === 'ocean'
      ? seaKm(hub.port, drop)
      : inputs.haul === 'road'
        ? roadKm(hub.port, drop)
        : kmBetween(hub.port, drop)
  const originCost = origin.inlandEur + origin.docsEur
  let freight = 0
  let onward = 0
  let mainDays = 0
  let onwardDays = 0
  if (inputs.haul === 'air') {
    freight = 0
    onward = 0
    mainDays = Math.max(1, Math.round(mainKm / 7000) + 1)
    onwardDays = 0
  } else if (inputs.haul === 'road') {
    freight = Math.round(1.35 * roadKm(load, hub.port) * box)
    onward = Math.round((inputs.lastMile === 'truck' ? 1.15 : 0.95) * onwardKm)
    mainDays = Math.max(1, Math.round(roadKm(load, drop) / 620))
    onwardDays = Math.max(1, Math.round(onwardKm / 620))
  } else {
    freight = Math.round((1600 + 0.38 * seaKm(load, hub.port)) * box)
    onward =
      inputs.lastMile === 'truck'
        ? Math.round(1.15 * onwardKm)
        : Math.round((700 + 0.55 * onwardKm) * box)
    mainDays = Math.max(4, Math.round(seaKm(load, hub.port) / 620))
    onwardDays =
      inputs.lastMile === 'truck'
        ? Math.max(1, Math.round(onwardKm / 620))
        : Math.max(2, Math.round(onwardKm / 620))
  }
  const border = origin.regime === 'eu' ? 0 : CONST.bcpEur + CONST.brokerEur
  const product = productById(inputs.product)
  const destCost = dest.inlandEur + (product.cold ? CONST.coldEur : 140) + congestionEur
  return {
    origin,
    dest,
    hub,
    originCost,
    freight,
    onward,
    mainDays: mainDays + congestionDays,
    onwardDays,
    border,
    destCost,
    insRate,
    congestionDays,
    payload: payloadKg(inputs.container),
    freightDirect:
      inputs.haul === 'road'
        ? Math.round(1.35 * roadKm(load, drop) * box)
        : inputs.haul === 'ocean'
          ? Math.round((1600 + 0.38 * seaKm(load, drop)) * box)
          : 0,
    directDays:
      (inputs.haul === 'air'
        ? Math.max(1, Math.round(kmBetween(load, drop) / 7000) + 1)
        : inputs.haul === 'road'
          ? Math.max(1, Math.round(roadKm(load, drop) / 620))
          : Math.max(4, Math.round(seaKm(load, drop) / 620))) + congestionDays,
    airPerKg:
      inputs.haul === 'air'
        ? (inputs.mode === 'Frozen' ? product.airRate - 0.6 : product.airRate) + mainKm / 4500
        : 0,
  }
}

function landedAt(inputs: Inputs, mt: number): { direct: number; hub: number } {
  const planned = planningRoutes(inputs, mt)
  return {
    direct: planned.direct.landedPerSaleableKg,
    hub: planned.hub.landedPerSaleableKg,
  }
}

function breakEvenVolume(inputs: Inputs): number | null {
  for (let i = 0; i <= 2350; i += 1) {
    const mt = 5 + i * 0.1
    const row = landedAt(inputs, mt)
    if (row.direct <= row.hub) return Math.round(mt * 10) / 10
  }
  return null
}

function volumeCurve(inputs: Inputs) {
  const points: { mt: number; direct: number; hub: number }[] = []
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

function planningRoutes(inputs: Inputs, mt: number) {
  const annualKg = mt * 1000
  const origin = originById(inputs.origin)
  const product = productById(inputs.product)
  const meat = origin.fob[inputs.product]
  const baseFob = meat
    ? inputs.mode === 'Frozen'
      ? meat.frozen
      : meat.chilled
    : product.fob * priceIndex(inputs.origin) * (inputs.mode === 'Frozen' ? 0.78 : 1)
  const fob = baseFob / (1 + inputs.fxShift)
  const costs = planningCosts(inputs)
  const duty = dutyPerKg(inputs, fob)
  const spoilBase = product.spoil[inputs.mode]
  const finDays = CONST.finDays[inputs.payTerm]
  const lc = inputs.payTerm === 'Letter of Credit (LC)' ? CONST.lcFeeRate : 0
  const payload = costs.payload
  const hubContainers = annualKg / payload
  const fillRate =
    inputs.haul === 'air'
      ? 1
      : annualKg / (Math.max(1, Math.ceil(annualKg / payload)) * payload)
  const directContainers = inputs.haul === 'air' ? hubContainers : Math.max(1, Math.ceil(annualKg / payload))

  const build = (route: RouteId): RouteResult => {
    const units = route === 'direct' ? directContainers : hubContainers
    const spoil =
      spoilBase + inputs.delayRisk * (route === 'hub' ? CONST.hubDelayShare : 1)
    const fobCost = fob * annualKg
    const logistics =
      inputs.haul === 'air'
        ? costs.airPerKg * annualKg + units * (costs.originCost + costs.destCost)
        : units *
          (costs.originCost +
            (route === 'direct' ? costs.freightDirect : costs.freight + costs.onward) +
            costs.destCost)
    const border = units * costs.border
    const insurance = costs.insRate * (fobCost + logistics)
    const dutyCost = duty.perKg * annualKg
    const overhead = route === 'direct' ? 8000 : 0
    const hubBase = fobCost + logistics + border + insurance + dutyCost
    const hubMargin = route === 'hub' ? inputs.hubMargin * hubBase : 0
    const financed = route === 'hub' ? hubBase + hubMargin : fobCost
    const workingCapital = (financed * CONST.finRate * finDays) / 365 + financed * lc
    const total =
      fobCost + logistics + border + insurance + dutyCost + overhead + hubMargin + workingCapital
    const saleableKg = annualKg * (1 - spoil)
    const landedPerShippedKg = total / annualKg
    const landedPerSaleableKg = landedPerShippedKg / (1 - spoil)
    const market = costs.dest.wholesale.chilled / 24
    const wholesale = product.wholesale * market * (inputs.mode === 'Frozen' ? 0.78 : 1)
    return {
      containers: units,
      fillRate: route === 'direct' ? fillRate : 1,
      spoilRate: spoil,
      saleableKg,
      stack: {
        fob: fobCost,
        logistics,
        border,
        insurance,
        duty: dutyCost,
        overhead,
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

  return {
    fob,
    duty,
    costs,
    containers: directContainers,
    direct: build('direct'),
    hub: build('hub'),
  }
}

export function simulatePlanning(inputs: Inputs): Simulation {
  const planned = planningRoutes(inputs, inputs.annualMt)
  const annualKg = inputs.annualMt * 1000
  const chart: ChartSlice[] = [
    {
      key: 'fob',
      label: 'FOB product',
      direct: planned.direct.stack.fob / annualKg,
      hub: planned.hub.stack.fob / annualKg,
    },
    {
      key: 'ocean',
      label: inputs.haul === 'air' ? 'Air freight' : inputs.haul === 'road' ? 'Road freight' : 'Ocean freight',
      direct: (planned.direct.stack.logistics - planned.direct.containers * planned.costs.originCost) / annualKg,
      hub: (planned.hub.stack.logistics - planned.hub.containers * planned.costs.originCost) / annualKg,
    },
    {
      key: 'cold',
      label: productById(inputs.product).cold ? 'Inland and cold storage' : 'Inland and warehousing',
      direct: (planned.direct.containers * planned.costs.originCost) / annualKg,
      hub: (planned.hub.containers * planned.costs.originCost) / annualKg,
    },
    {
      key: 'border',
      label: 'Border, duty, insurance, overhead',
      direct:
        (planned.direct.stack.border +
          planned.direct.stack.duty +
          planned.direct.stack.insurance +
          planned.direct.stack.overhead) /
        annualKg,
      hub:
        (planned.hub.stack.border +
          planned.hub.stack.duty +
          planned.hub.stack.insurance +
          planned.hub.stack.overhead) /
        annualKg,
    },
    {
      key: 'wc',
      label: 'Working capital and spoilage',
      direct:
        planned.direct.stack.workingCapital / annualKg +
        (planned.direct.landedPerSaleableKg - planned.direct.landedPerShippedKg),
      hub:
        planned.hub.stack.workingCapital / annualKg +
        (planned.hub.landedPerSaleableKg - planned.hub.landedPerShippedKg),
    },
    {
      key: 'margin',
      label: 'Hub margin',
      direct: 0,
      hub: planned.hub.stack.hubMargin / annualKg,
    },
  ]
  planned.direct.chart = chart
  planned.hub.chart = chart
  const product = productById(inputs.product)
  const shelfLife = product.shelfLife[inputs.mode]
  const hold = extraHoldDays(inputs.delayRisk)
  const directDays = Math.round((1 + planned.costs.directDays + hold) * 10) / 10
  const hubDays = Math.round((1 + planned.costs.mainDays + 3 + planned.costs.onwardDays + hold) * 10) / 10
  const savingPerKg = planned.hub.landedPerSaleableKg - planned.direct.landedPerSaleableKg
  const origin = originById(inputs.origin)
  const dest = destinationById(inputs.destination)
  return {
    inputs,
    fobPrice: planned.fob,
    annualKg,
    finDays: CONST.finDays[inputs.payTerm],
    lcFee: inputs.payTerm === 'Letter of Credit (LC)' ? CONST.lcFeeRate : 0,
    spoilDirect: planned.direct.spoilRate,
    spoilHub: planned.hub.spoilRate,
    direct: planned.direct,
    hub: planned.hub,
    savingPerKg,
    savingPerYear: savingPerKg * annualKg,
    cheaper: savingPerKg >= 0 ? 'direct' : 'hub',
    breakEvenMt: breakEvenVolume(inputs),
    curve: volumeCurve(inputs),
    extraHoldDays: hold,
    doorToDoorDays: { direct: directDays, hub: hubDays },
    remainingShelf: {
      direct: Math.max(0, shelfLife - directDays),
      hub: Math.max(0, shelfLife - hubDays),
    },
    shelfLife,
    coldTarget: product.coldTarget[inputs.mode],
    workbook: false,
    laneTitle: `${origin.country} → ${dest.country}`,
    dutyNote: planned.duty.note,
    hubName: planned.costs.hub.name,
    originPerCont: planned.costs.originCost,
    freightPerCont:
      inputs.haul === 'air'
        ? planned.costs.airPerKg * CONST.payloadKg
        : planned.costs.freight + planned.costs.onward,
    destPerCont: planned.costs.destCost,
    overheadEur: 8000,
    voyageLegs: {
      direct: planningLeg(inputs, planned, 'direct'),
      hub: planningLeg(inputs, planned, 'hub'),
    },
  }
}

function planningLeg(
  inputs: Inputs,
  planned: ReturnType<typeof planningRoutes>,
  route: RouteId,
) {
  const result = route === 'direct' ? planned.direct : planned.hub
  const units = result.containers
  const costs = planned.costs
  const inland = units * costs.origin.inlandEur
  const port = result.stack.border + units * costs.origin.docsEur
  let freight = 0
  let lastMile = 0
  if (inputs.haul === 'air') {
    freight = costs.airPerKg * inputs.annualMt * 1000
    lastMile = units * costs.destCost
  } else if (route === 'direct') {
    freight = units * costs.freightDirect
    lastMile = units * costs.destCost
  } else {
    freight = units * costs.freight
    lastMile = units * (costs.onward + costs.destCost)
  }
  return {
    plant: result.stack.fob,
    inland,
    port,
    freight,
    lastMile,
  }
}

