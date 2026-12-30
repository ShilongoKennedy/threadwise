import { eur, eurKg, mt, num, pct, signedEur } from '../format'
import {
  CONST,
  isWorkbookLane,
  riskLabel,
  seatBooks,
  simulate,
  type Incoterm,
  type Inputs,
  type PayTerm,
  type RouteId,
  type Seat,
  type Simulation,
} from '../model'
import type {
  MasteryDimension,
  MissionDecision,
  MissionFact,
  MissionMasteryEntry,
  MissionPhaseId,
  MissionProgress,
  MissionRole,
  MissionSeatSpec,
  MissionSpec,
  MissionState,
} from './types'

export const MASTERY_LABELS: Record<MasteryDimension, string> = {
  cost: 'Cost structure and break-even',
  risk: 'Incoterms and risk transfer',
  cash: 'Cash, payment and financing',
  cold: 'Cold chain and shelf life',
  role: 'Role economics and outside options',
  regulatory: 'Tariff versus sanitary access',
}

const MASTERY_ORDER: MasteryDimension[] = [
  'cost',
  'risk',
  'cash',
  'cold',
  'role',
  'regulatory',
]

export const MISSION_INCOTERMS = [
  'EXW Windhoek',
  'FOB Walvis Bay',
  'CIF Helsinki',
  'DDP Helsinki',
] as const satisfies readonly Incoterm[]
export const MISSION_PAY_TERMS = [
  '100% Prepay',
  'Letter of Credit (LC)',
  'Net 30',
  'Net 60',
] as const satisfies readonly PayTerm[]
export const MISSION_ROUTES = ['direct', 'hub'] as const satisfies readonly RouteId[]

function routeLabel(route: RouteId): string {
  return route === 'direct' ? 'Direct import' : 'Rotterdam hub'
}

function scopeDecisions(
  decisions: MissionDecision[],
  scope: 'pilot' | 'scale',
): MissionDecision[] {
  return scope === 'pilot' ? decisions.filter((decision) => decision.phase === 'pilot') : decisions
}

function applyDecision(
  inputs: Inputs,
  buyerRoute: RouteId | null,
  decision: MissionDecision,
): { inputs: Inputs; buyerRoute: RouteId | null } {
  if (decision.kind === 'buyer') {
    return {
      inputs: {
        ...inputs,
        incoterm: decision.incoterm,
        payTerm: decision.payTerm,
      },
      buyerRoute: decision.route,
    }
  }
  if (decision.kind === 'producer') {
    return {
      inputs: {
        ...inputs,
        incoterm: decision.incoterm,
        payTerm: decision.payTerm,
      },
      buyerRoute,
    }
  }
  return {
    inputs: {
      ...inputs,
      hubMargin: Math.min(0.5, Math.max(0, decision.hubMargin)),
    },
    buyerRoute,
  }
}

export function buildMissionState(
  spec: MissionSpec,
  seat: MissionRole,
  decisions: MissionDecision[],
  options: { scope?: 'pilot' | 'scale'; volume?: number } = {},
): MissionState {
  const scope = options.scope ?? 'scale'
  const chosen = scopeDecisions(decisions, scope)
  let inputs: Inputs = { ...spec.startInputs }
  let buyerRoute: RouteId | null = null

  for (const decision of chosen) {
    const next = applyDecision(inputs, buyerRoute, decision)
    inputs = next.inputs
    buyerRoute = next.buyerRoute
  }

  const hasScaleDecision = chosen.some((decision) => decision.phase === 'scale')
  const volume =
    options.volume ??
    (scope === 'pilot' ? spec.pilotMt : hasScaleDecision ? spec.scaleMt : spec.pilotMt)

  inputs = { ...inputs, annualMt: volume }
  if (!isWorkbookLane(inputs)) {
    throw new Error('This mission uses only workbook-locked choices.')
  }

  const sim = simulate(inputs)
  const seatSpec = spec.seats[seat]
  const route: RouteId =
    seat === 'intermediary'
      ? 'hub'
      : seat === 'producer'
        ? sim.cheaper
        : (buyerRoute ?? 'direct')

  const books = seatBooks(sim, seatSpec.seat, route)
  const hubBase = simulate({ ...inputs, hubMargin: 0 }).hub.landedPerSaleableKg
  const hubMarginCap =
    hubBase > 0 ? Math.max(0, sim.direct.landedPerSaleableKg / hubBase - 1) : null

  return {
    inputs,
    route,
    volume,
    sim,
    books,
    hubMarginCap,
  }
}

function simSourceIds(seat: MissionRole): string[] {
  return seat === 'producer'
    ? ['workbook-01', 'fairway-method', 'comtrade-2025', 'icc-incoterms-2020']
    : ['workbook-01', 'fairway-method', 'icc-incoterms-2020']
}

export function buildMissionFacts(
  spec: MissionSpec,
  state: MissionState,
  seat: MissionRole,
): MissionFact[] {
  const { inputs, sim, books, volume, route, hubMarginCap } = state
  const simProvenance = sim.workbook ? 'workbook-locked' : 'derived'
  const simSources = simSourceIds(seat)
  const common: MissionFact[] = [
    {
      id: 'volume',
      label: 'Annual volume in view',
      value: mt(volume),
      provenance: simProvenance,
      sourceIds: simSources,
    },
    {
      id: 'workbook-baseline',
      label: 'Day 1 workbook baseline',
      value: 'Direct €16.01/kg; Rotterdam hub €17.39/kg; break-even 12.1 MT; normal EU–SADC EPA trade assumed',
      provenance: 'workbook-locked',
      sourceIds: ['workbook-01', 'fairway-method'],
    },
    {
      id: 'direct-landed',
      label: 'Direct landed cost',
      value: eurKg(sim.direct.landedPerSaleableKg),
      provenance: simProvenance,
      sourceIds: simSources,
    },
    {
      id: 'hub-landed',
      label: 'Rotterdam hub landed cost',
      value: eurKg(sim.hub.landedPerSaleableKg),
      provenance: simProvenance,
      sourceIds: simSources,
    },
    {
      id: 'chosen-landed',
      label: 'Chosen route landed cost',
      value: eurKg(route === 'direct' ? sim.direct.landedPerSaleableKg : sim.hub.landedPerSaleableKg),
      provenance: simProvenance,
      sourceIds: simSources,
    },
    {
      id: 'break-even',
      label: 'Break-even volume',
      value: sim.breakEvenMt === null ? 'not found in the 5–240 MT range' : mt(sim.breakEvenMt),
      provenance: 'derived',
      sourceIds: ['workbook-01'],
    },
    {
      id: 'direct-fill',
      label: 'Direct container fill',
      value: pct(sim.direct.fillRate, 1),
      provenance: simProvenance,
      sourceIds: simSources,
    },
    {
      id: 'direct-containers',
      label: 'Containers on the direct route',
      value: `${num(sim.direct.containers)} container${sim.direct.containers === 1 ? '' : 's'}`,
      provenance: simProvenance,
      sourceIds: simSources,
    },
    {
      id: 'direct-hub-difference',
      label: 'Direct minus hub per saleable kg',
      value: `${signedEur(sim.savingPerKg, 2)}/kg`,
      provenance: 'derived',
      sourceIds: ['workbook-01'],
    },
    {
      id: 'direct-overhead',
      label: 'Direct import overhead in the workbook',
      value: eur(CONST.overheadEur, 0),
      provenance: 'workbook-locked',
      sourceIds: ['workbook-01'],
    },
    {
      id: 'container-payload',
      label: 'Reefer payload',
      value: `${num(CONST.payloadKg)} kg`,
      provenance: 'workbook-locked',
      sourceIds: ['workbook-01', 'fairway-method'],
    },
    {
      id: 'ocean-transit',
      label: 'Ocean leg planning time',
      value: `${CONST.transit.ocean} days`,
      provenance: 'assumption',
      sourceIds: ['fairway-method', 'workbook-01'],
    },
    {
      id: 'feeder-transit',
      label: 'Rotterdam to Helsinki feeder planning time',
      value: `${CONST.transit.feeder} days`,
      provenance: 'assumption',
      sourceIds: ['fairway-method', 'workbook-01'],
    },
    {
      id: 'shelf-life',
      label: 'Chilled shelf life used in the workbook',
      value: `${CONST.shelfLifeChilled} days`,
      provenance: 'workbook-locked',
      sourceIds: ['workbook-01', 'fairway-method'],
    },
    {
      id: 'direct-spoil-rate',
      label: 'Direct spoilage rate at the chosen delay risk',
      value: pct(sim.direct.spoilRate, 2),
      provenance: simProvenance,
      sourceIds: simSources,
    },
    {
      id: 'hub-spoil-rate',
      label: 'Hub spoilage rate at the chosen delay risk',
      value: pct(sim.hub.spoilRate, 2),
      provenance: simProvenance,
      sourceIds: simSources,
    },
    {
      id: 'cheaper-route',
      label: 'Workbook-cheaper route at this volume',
      value: routeLabel(sim.cheaper),
      provenance: 'derived',
      sourceIds: ['workbook-01'],
    },
    {
      id: 'chosen-route',
      label: 'Route in view',
      value: routeLabel(route),
      provenance: 'derived',
      sourceIds: ['workbook-01'],
    },
    {
      id: 'door-direct',
      label: 'Direct door-to-door days before the chosen delay risk',
      value: `${num(sim.doorToDoorDays.direct, 1)} days`,
      provenance: 'assumption',
      sourceIds: ['fairway-method', 'workbook-01'],
    },
    {
      id: 'door-hub',
      label: 'Hub door-to-door days',
      value: `${num(sim.doorToDoorDays.hub, 1)} days`,
      provenance: 'assumption',
      sourceIds: ['fairway-method', 'workbook-01'],
    },
    {
      id: 'shelf-direct',
      label: 'Remaining shelf life, direct',
      value: `${num(sim.remainingShelf.direct, 0)} days`,
      provenance: simProvenance,
      sourceIds: simSources,
    },
    {
      id: 'shelf-hub',
      label: 'Remaining shelf life, hub',
      value: `${num(sim.remainingShelf.hub, 0)} days`,
      provenance: simProvenance,
      sourceIds: simSources,
    },
    {
      id: 'incoterm',
      label: 'Current Incoterm',
      value: inputs.incoterm,
      provenance: 'derived',
      sourceIds: ['icc-incoterms-2020'],
    },
    {
      id: 'pay-term',
      label: 'Current payment term',
      value: inputs.payTerm,
      provenance: 'derived',
      sourceIds: ['workbook-01'],
    },
    {
      id: 'risk-point',
      label: 'Risk transfer point under the current Incoterm',
      value: riskLabel(inputs.incoterm, inputs),
      provenance: 'derived',
      sourceIds: ['icc-incoterms-2020'],
    },
    {
      id: 'duty-note',
      label: 'Tariff note for the workbook lane',
      value: sim.dutyNote,
      provenance: 'workbook-locked',
      sourceIds: ['epa-sadc', 'workbook-01'],
    },
    {
      id: 'regulatory-status',
      label: 'Live market-access caution',
      value: spec.regulatory.status,
      provenance: 'sourced',
      sourceIds: spec.regulatory.sourceIds,
    },
  ]

  if (seat === 'producer') {
    return [
      ...common,
      {
        id: 'producer-invoice',
        label: 'Invoice value under the chosen Incoterm',
        value: eur(books.revenue, 0),
        provenance: 'derived',
        sourceIds: ['workbook-01', 'icc-incoterms-2020'],
        seats: ['producer'],
      },
      {
        id: 'producer-funded-legs',
        label: 'Origin, freight and import legs the producer funds',
        value: eur(books.cost, 0),
        provenance: 'derived',
        sourceIds: ['workbook-01'],
        seats: ['producer'],
      },
      {
        id: 'producer-net',
        label: 'Net receipts after the legs the producer funds',
        value: eur(books.profit, 0),
        provenance: 'derived',
        sourceIds: ['workbook-01', 'fairway-method'],
        seats: ['producer'],
      },
      {
        id: 'producer-cash-days',
        label: 'Producer cash conversion days',
        value: `${num(books.cashDays)} days`,
        provenance: 'derived',
        sourceIds: ['workbook-01'],
        seats: ['producer'],
      },
      {
        id: 'producer-fob',
        label: 'EUR FOB after the FX shift',
        value: eurKg(sim.fobPrice),
        provenance: 'workbook-locked',
        sourceIds: ['workbook-01', 'comtrade-2025', 'ecb-fx'],
        seats: ['producer'],
      },
    ]
  }

  if (seat === 'buyer') {
    return [
      ...common,
      {
        id: 'buyer-revenue',
        label: 'Wholesale sales on saleable kilos',
        value: eur(books.revenue, 0),
        provenance: 'derived',
        sourceIds: ['workbook-01'],
        seats: ['buyer'],
      },
      {
        id: 'buyer-landed',
        label: 'Landed cost of the chosen route',
        value: eur(books.cost, 0),
        provenance: 'derived',
        sourceIds: ['workbook-01'],
        seats: ['buyer'],
      },
      {
        id: 'buyer-gross-margin',
        label: 'Gross buyer margin',
        value: eur(books.profit, 0),
        provenance: 'derived',
        sourceIds: ['workbook-01', 'fairway-method'],
        seats: ['buyer'],
      },
      {
        id: 'buyer-cash-days',
        label: 'Buyer cash conversion days',
        value: `${num(books.cashDays)} days`,
        provenance: 'derived',
        sourceIds: ['workbook-01'],
        seats: ['buyer'],
      },
    ]
  }

  return [
    ...common,
    {
      id: 'hub-current-margin',
      label: 'Hub margin set by the intermediary',
      value: pct(inputs.hubMargin, 2),
      provenance: 'derived',
      sourceIds: ['workbook-01'],
      seats: ['intermediary'],
    },
    {
      id: 'hub-margin-cap',
      label: 'Maximum hub margin that keeps the buyer below direct',
      value: hubMarginCap === null ? 'not available' : pct(hubMarginCap, 2),
      provenance: 'derived',
      sourceIds: ['workbook-01'],
      seats: ['intermediary'],
    },
    {
      id: 'hub-margin-earned',
      label: 'Hub margin earned',
      value: eur(books.profit, 0),
      provenance: 'derived',
      sourceIds: ['workbook-01'],
      seats: ['intermediary'],
    },
    {
      id: 'hub-buy-in',
      label: 'Hub buy-in landed cost before margin',
      value: eur(books.cost, 0),
      provenance: 'derived',
      sourceIds: ['workbook-01'],
      seats: ['intermediary'],
    },
    {
      id: 'buyer-direct-option',
      label: 'Buyer’s direct import alternative',
      value: eurKg(sim.direct.landedPerSaleableKg),
      provenance: 'derived',
      sourceIds: ['workbook-01'],
      seats: ['intermediary'],
    },
    {
      id: 'hub-cash-days',
      label: 'Hub cash conversion days',
      value: `${num(books.cashDays)} days`,
      provenance: 'derived',
      sourceIds: ['workbook-01'],
      seats: ['intermediary'],
    },
  ]
}

export function factsForRole(facts: MissionFact[], seat: MissionRole): MissionFact[] {
  return facts.filter((fact) => !fact.seats || fact.seats.includes(seat))
}

export function checksForSeat(spec: MissionSpec, seat: MissionRole) {
  const selected = spec.checks.filter((check) => !check.role || check.role === seat)
  return selected.sort(
    (a, b) => MASTERY_ORDER.indexOf(a.dimension) - MASTERY_ORDER.indexOf(b.dimension),
  )
}

export function evaluateMastery(
  spec: MissionSpec,
  seat: MissionRole,
  progress: MissionProgress,
): MissionMasteryEntry[] {
  const checks = checksForSeat(spec, seat)
  const rationale = progress.decisions.map((decision) => decision.rationale).join(' ').toLowerCase()

  return MASTERY_ORDER.map((dimension) => {
    const check = checks.find((item) => item.dimension === dimension)
    if (!check) {
      return {
        dimension,
        label: MASTERY_LABELS[dimension],
        level: 0 as const,
        evidence: 'No check is set for this dimension.',
        checkId: '',
        sourceIds: [],
      }
    }
    const answer = progress.checks[check.id]
    let level: 0 | 1 | 2 | 3 = 0
    let evidence = 'Not checked yet.'
    if (answer) {
      level = 1
      evidence = 'Checked, but the answer did not yet match the mission model.'
      if (answer === check.correct) {
        level = 2
        evidence = 'Correct check. The model reasoning was applied correctly.'
        const used = check.keywords.find((keyword) => rationale.includes(keyword.toLowerCase()))
        if (used) {
          level = 3
          evidence = `Correct check and the key idea (“${used}”) appeared in your written rationale.`
        }
      }
    }
    return {
      dimension,
      label: MASTERY_LABELS[dimension],
      level,
      evidence,
      checkId: check.id,
      sourceIds: check.sourceIds,
    }
  })
}

export function missionStateForPhase(
  spec: MissionSpec,
  seat: MissionRole,
  decisions: MissionDecision[],
  phase: MissionPhaseId,
): MissionState {
  if (phase === 'scale') {
    return buildMissionState(spec, seat, decisions, { scope: 'scale', volume: spec.scaleMt })
  }
  if (phase === 'scale-result' || phase === 'debrief') {
    return buildMissionState(spec, seat, decisions, { scope: 'scale' })
  }
  return buildMissionState(spec, seat, decisions, { scope: 'pilot', volume: spec.pilotMt })
}

export function freshProgress(spec: MissionSpec, seat: MissionRole, now = Date.now()): MissionProgress {
  return {
    version: 1,
    missionId: spec.id,
    specVersion: spec.version,
    seat,
    phase: 'brief',
    decisions: [],
    checks: {},
    negotiation: { pilot: 0, scale: 0 },
    startedAt: now,
    updatedAt: now,
  }
}

export function seatSpec(spec: MissionSpec, seat: MissionRole): MissionSeatSpec {
  return spec.seats[seat]
}

export function isRoute(value: string): value is RouteId {
  return (MISSION_ROUTES as readonly string[]).includes(value)
}

export function isIncoterm(value: string): value is Incoterm {
  return (MISSION_INCOTERMS as readonly string[]).includes(value)
}

export function isPayTerm(value: string): value is PayTerm {
  return (MISSION_PAY_TERMS as readonly string[]).includes(value)
}

export function missionSeatValue(seat: Seat): MissionRole | null {
  if (seat === 'exporter') return 'producer'
  if (seat === 'hub') return 'intermediary'
  if (seat === 'buyer') return 'buyer'
  return null
}

export function describeSimulation(sim: Simulation): string {
  return `Direct ${eurKg(sim.direct.landedPerSaleableKg)}, hub ${eurKg(sim.hub.landedPerSaleableKg)}, break-even ${sim.breakEvenMt === null ? 'not found' : mt(sim.breakEvenMt)}.`
}
