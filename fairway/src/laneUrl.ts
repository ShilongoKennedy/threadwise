import {
  DESTINATIONS,
  HUBS,
  ORIGINS,
  haulAllowed,
  resolveHub,
  type DestinationId,
  type DutyBasis,
  type HaulMode,
  type HubId,
  type OriginId,
} from './lanes'
import { BASELINE, type Inputs, type ProductMode } from './model'
import { PRODUCTS, modeFor, productById, type ProductId } from './products'

const MODES: ProductMode[] = ['Ambient', 'Chilled', 'Frozen']
const HAULS: HaulMode[] = ['ocean', 'air', 'road']
const DUTIES: DutyBasis[] = ['preferential', 'in-quota', 'out-of-quota']

function hashParts(): { path: string; query: URLSearchParams } {
  const raw = window.location.hash.replace(/^#/, '') || '/'
  const cut = raw.indexOf('?')
  if (cut === -1) return { path: raw || '/', query: new URLSearchParams() }
  return {
    path: raw.slice(0, cut) || '/',
    query: new URLSearchParams(raw.slice(cut + 1)),
  }
}

export function hashPath(): string {
  return hashParts().path
}

export function serializeLane(inputs: Inputs): string {
  const query = new URLSearchParams()
  query.set('o', inputs.origin)
  query.set('d', inputs.destination)
  query.set('g', inputs.product)
  query.set('m', inputs.mode)
  query.set('h', inputs.haul)
  query.set('u', inputs.hub)
  query.set('y', inputs.dutyBasis)
  if (inputs.annualMt !== BASELINE.annualMt) query.set('v', String(inputs.annualMt))
  return query.toString()
}

export function laneHref(path: string, inputs: Inputs): string {
  return `#${path}?${serializeLane(inputs)}`
}

function pick<T extends string>(value: string | null, allowed: readonly T[], fallback: T): T {
  return value && (allowed as readonly string[]).includes(value) ? (value as T) : fallback
}

export function inputsFromHash(base: Inputs = BASELINE): Inputs {
  const { query } = hashParts()
  if ([...query.keys()].length === 0) return base
  const product = pick(
    query.get('g'),
    PRODUCTS.map((item) => item.id),
    base.product,
  ) as ProductId
  const annual = Number(query.get('v'))
  const origin = pick(query.get('o'), ORIGINS.map((item) => item.id), base.origin) as OriginId
  const destination = pick(
    query.get('d'),
    DESTINATIONS.map((item) => item.id),
    base.destination,
  ) as DestinationId
  const haul = pick(query.get('h'), HAULS, base.haul)
  return {
    ...base,
    origin,
    destination,
    product,
    mode: modeFor(productById(product), pick(query.get('m'), MODES, base.mode)),
    haul: haulAllowed(origin, haul, destination) ? haul : 'ocean',
    hub: resolveHub(pick(query.get('u'), HUBS.map((item) => item.id), base.hub) as HubId, destination),
    dutyBasis: pick(query.get('y'), DUTIES, base.dutyBasis),
    annualMt:
      Number.isFinite(annual) && annual >= 5 && annual <= 240 ? Math.round(annual) : base.annualMt,
  }
}
