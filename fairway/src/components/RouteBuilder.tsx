import { useId, useState } from 'react'
import {
  DESTINATIONS,
  ORIGINS,
  USUAL_ORIGINS,
  defaultDuty,
  haulAllowed,
  hubsFor,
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
} from '../lanes'
import { PRODUCTS, modeFor, productById } from '../products'
import { eurKg } from '../format'
import type { Inputs, ProductMode } from '../model'

interface Props {
  inputs: Inputs
  onChange: (patch: Partial<Inputs>) => void
  direct?: number
  hub?: number
  hubName?: string
}

function haulWord(haul: HaulMode, cold: boolean) {
  if (haul === 'air') return 'air'
  if (haul === 'road') return cold ? 'road, chilled' : 'road'
  return cold ? 'sea, chilled' : 'sea'
}

export function RouteBuilder({ inputs, onChange, direct, hub, hubName }: Props) {
  const [open, setOpen] = useState(false)
  const drawerId = useId()
  const origin = originById(inputs.origin)
  const product = productById(inputs.product)
  const usual = USUAL_ORIGINS[inputs.product]
  const usualOrigins = ORIGINS.filter((item) => usual.includes(item.id))
  const otherOrigins = ORIGINS.filter((item) => !usual.includes(item.id))
  const hubs = hubsFor(inputs.destination)
  const goodsLabel = `${inputs.mode.toLowerCase()} ${product.name.toLowerCase()}`

  return (
    <section className="route-builder" aria-label="Build a route">
      <p className="route-sentence">
        <span>Ship</span>
        <label>
          <span className="sr-only">Goods and handling</span>
          <select
            value={`${inputs.product}|${modeFor(product, inputs.mode)}`}
            onChange={(e) => {
              const [productId, mode] = e.target.value.split('|') as [ProductId, ProductMode]
              onChange({ product: productId, mode })
            }}
          >
            {['Food', 'Goods', 'Health'].map((family) => (
              <optgroup key={family} label={family}>
                {PRODUCTS.filter((item) => item.family === family).flatMap((item) =>
                  item.modes.map((mode) => (
                    <option key={`${item.id}-${mode}`} value={`${item.id}|${mode}`}>
                      {mode.toLowerCase()} {item.name.toLowerCase()}
                    </option>
                  )),
                )}
              </optgroup>
            ))}
          </select>
        </label>
        <span>from</span>
        <label>
          <span className="sr-only">Origin</span>
          <select
            value={inputs.origin}
            onChange={(e) => {
              const next = e.target.value as OriginId
              onChange({
                origin: next,
                haul: haulAllowed(next, inputs.haul, inputs.destination) ? inputs.haul : 'ocean',
                dutyBasis: defaultDuty(next),
              })
            }}
          >
            <optgroup label="Usual origins">
              {usualOrigins.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.country}
                </option>
              ))}
            </optgroup>
            <optgroup label="Other origins">
              {otherOrigins.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.country}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        <span>to</span>
        <label>
          <span className="sr-only">Destination</span>
          <select
            value={inputs.destination}
            onChange={(e) => {
              const destination = e.target.value as DestinationId
              onChange({
                destination,
                haul: haulAllowed(inputs.origin, inputs.haul, destination) ? inputs.haul : 'ocean',
              })
            }}
          >
            {DESTINATIONS.map((dest) => (
              <option key={dest.id} value={dest.id}>
                {dest.city}
              </option>
            ))}
          </select>
        </label>
        <span>by</span>
        <label>
          <span className="sr-only">Haul</span>
          <select
            value={inputs.haul}
            onChange={(e) => onChange({ haul: e.target.value as HaulMode })}
          >
            <option value="ocean">{haulWord('ocean', product.cold)}</option>
            <option value="air">air</option>
            <option value="road" disabled={!haulAllowed(inputs.origin, 'road', inputs.destination)}>
              road
            </option>
          </select>
        </label>
        <span>via</span>
        <label>
          <span className="sr-only">Hub</span>
          <select
            value={inputs.hub}
            onChange={(e) => onChange({ hub: e.target.value as HubId })}
          >
            {hubs.map((hub) => (
              <option key={hub.id} value={hub.id}>
                {hub.name}
              </option>
            ))}
          </select>
        </label>
      </p>
      <p className="route-readout">
        {goodsLabel} · {origin.country} to{' '}
        {DESTINATIONS.find((item) => item.id === inputs.destination)?.city}
        {direct !== undefined && hub !== undefined
          ? ` · Direct ${eurKg(direct)} · ${hubName ?? 'Hub'} ${eurKg(hub)}`
          : ''}
      </p>
      <button
        type="button"
        className="route-advanced"
        aria-expanded={open}
        aria-controls={drawerId}
        onClick={() => setOpen((value) => !value)}
      >
        <span aria-hidden="true">{open ? '–' : '+'}</span>
        {open ? 'Hide extra choices' : 'Duty, box, insurance, last mile'}
      </button>
      {open && (
        <div className="route-drawer" id={drawerId}>
          <label>
            <span>Duty</span>
            <select
              value={inputs.dutyBasis}
              disabled={origin.regime !== 'third'}
              onChange={(e) => onChange({ dutyBasis: e.target.value as DutyBasis })}
            >
              <option value="preferential">
                {origin.regime === 'eu'
                  ? 'EU goods, no duty'
                  : origin.regime === 'epa'
                    ? 'Trade deal, 0%'
                    : 'Preferential rate'}
              </option>
              <option value="in-quota">Inside the quota</option>
              <option value="out-of-quota">Full duty</option>
            </select>
          </label>
          <label>
            <span>Container</span>
            <select
              value={inputs.container}
              onChange={(e) => onChange({ container: e.target.value as ContainerId })}
            >
              <option value="40hc">{product.cold ? '40 ft chilled box' : '40 ft box'}</option>
              <option value="20rf">{product.cold ? '20 ft chilled box' : '20 ft box'}</option>
            </select>
          </label>
          <label>
            <span>Insurance</span>
            <select
              value={inputs.insurance}
              onChange={(e) => onChange({ insurance: e.target.value as InsuranceId })}
            >
              <option value="icc-a">Full cover</option>
              <option value="icc-c">Basic cover</option>
              <option value="none">No insurance</option>
            </select>
          </label>
          <label>
            <span>Last mile</span>
            <select
              value={inputs.haul === 'ocean' ? inputs.lastMile : 'truck'}
              disabled={inputs.haul !== 'ocean'}
              onChange={(e) => onChange({ lastMile: e.target.value as LastMileId })}
            >
              <option value="feeder">Small feeder ship</option>
              <option value="truck">Truck</option>
            </select>
          </label>
          <label>
            <span>Port delay</span>
            <select
              value={inputs.congestion}
              onChange={(e) => onChange({ congestion: e.target.value as CongestionId })}
            >
              <option value="clear">Clear</option>
              <option value="moderate">Busy</option>
              <option value="severe">Badly delayed</option>
            </select>
          </label>
        </div>
      )}
    </section>
  )
}
