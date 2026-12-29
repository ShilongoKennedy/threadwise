import { incotermLabel, type Incoterm, type Inputs, type PayTerm } from '../model'
import { originById, type CongestionId, type ContainerId, type InsuranceId, type LastMileId } from '../lanes'
import { PRODUCTS, modeFor, productById } from '../products'
import { pct } from '../format'

const INCOTERMS: Incoterm[] = [
  'EXW Windhoek',
  'FOB Walvis Bay',
  'CIF Helsinki',
  'DDP Helsinki',
]
const PAY: PayTerm[] = [
  '100% Prepay',
  'Letter of Credit (LC)',
  'Net 30',
  'Net 60',
]

interface Props {
  inputs: Inputs
  fillRate: number
  containers: number
  onChange: (patch: Partial<Inputs>) => void
  onReset: () => void
}

function Slider({
  label,
  value,
  display,
  min,
  max,
  step,
  ticks,
  onChange,
}: {
  label: string
  value: number
  display: string
  min: number
  max: number
  step: number
  ticks: string[]
  onChange: (value: number) => void
}) {
  return (
    <label className="slider">
      <span>
        {label}
        <b>{display}</b>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <i className="ticks">
        {ticks.map((tick) => (
          <em key={tick}>{tick}</em>
        ))}
      </i>
    </label>
  )
}

export function ControlDeck({
  inputs,
  fillRate,
  containers,
  onChange,
  onReset,
}: Props) {
  return (
    <section className="dock" aria-label="Live control dock">
      <div className="dock-head">
        <p className="kicker">More controls</p>
        <button type="button" className="text-btn" onClick={onReset}>
          Restore the locked lane
        </button>
      </div>

      <div className="dock-grid">
        <div className="dock-block">
          <p>Handling</p>
          <div className="choice">
            {productById(inputs.product).modes.map((mode) => (
              <button
                key={mode}
                type="button"
                className={inputs.mode === mode ? 'on' : ''}
                onClick={() => onChange({ mode })}
              >
                {mode === 'Chilled' ? 'Chilled' : mode === 'Frozen' ? 'Frozen' : 'Ambient'}
              </button>
            ))}
          </div>
        </div>

        <div className="dock-block">
          <p>Goods</p>
          <select
            className="dock-select"
            value={inputs.product}
            onChange={(e) => {
              const next = productById(e.target.value as typeof inputs.product)
              onChange({ product: next.id, mode: modeFor(next, inputs.mode) })
            }}
          >
            {['Food', 'Goods', 'Health'].map((family) => (
              <optgroup key={family} label={family}>
                {PRODUCTS.filter((item) => item.family === family).map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        <Slider
          label="Annual demand"
          value={inputs.annualMt}
          display={`${inputs.annualMt} MT`}
          min={5}
          max={240}
          step={1}
          ticks={['5', '44', '110', '240']}
          onChange={(annualMt) => onChange({ annualMt })}
        />

        <div className="dock-block span">
          <p>Incoterms 2020</p>
          <div className="choice">
            {INCOTERMS.map((term) => (
              <button
                key={term}
                type="button"
                className={inputs.incoterm === term ? 'on' : ''}
                onClick={() => onChange({ incoterm: term })}
              >
                {incotermLabel(term, inputs)}
              </button>
            ))}
          </div>
        </div>

        <div className="dock-block span">
          <p>Payment terms</p>
          <div className="choice">
            {PAY.map((term) => (
              <button
                key={term}
                type="button"
                className={inputs.payTerm === term ? 'on' : ''}
                onClick={() => onChange({ payTerm: term })}
              >
                {term}
              </button>
            ))}
          </div>
        </div>

        <Slider
          label={`${originById(inputs.origin).country} chain · hub margin`}
          value={inputs.hubMargin}
          display={pct(inputs.hubMargin, 0)}
          min={0.06}
          max={0.22}
          step={0.01}
          ticks={['6%', '12%', '22%']}
          onChange={(hubMargin) => onChange({ hubMargin })}
        />

        <Slider
          label={productById(inputs.product).cold ? 'Cold-chain delay risk' : 'Delay and damage risk'}
          value={inputs.delayRisk}
          display={pct(inputs.delayRisk, 1)}
          min={0}
          max={0.08}
          step={0.001}
          ticks={['0%', '1.5%', '5.5%', '8%']}
          onChange={(delayRisk) => onChange({ delayRisk })}
        />

        <Slider
          label={`${originById(inputs.origin).fxName} FX shift`}
          value={inputs.fxShift}
          display={`${inputs.fxShift > 0 ? '+' : ''}${pct(inputs.fxShift, 0)}`}
          min={-0.15}
          max={0.15}
          step={0.01}
          ticks={['−15%', '0%', '+15%']}
          onChange={(fxShift) => onChange({ fxShift })}
        />

        <div className="dock-block">
          <p>Container</p>
          <div className="choice">
            {([
              ['40hc', productById(inputs.product).cold ? '40ft HC reefer' : '40ft HC container'],
              ['20rf', productById(inputs.product).cold ? '20ft reefer' : '20ft container'],
            ] as [ContainerId, string][]).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={inputs.container === id ? 'on' : ''}
                onClick={() => onChange({ container: id })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="dock-block">
          <p>Insurance</p>
          <div className="choice">
            {([
              ['icc-a', 'ICC (A)'],
              ['icc-c', 'ICC (C)'],
              ['none', 'Uninsured'],
            ] as [InsuranceId, string][]).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={inputs.insurance === id ? 'on' : ''}
                onClick={() => onChange({ insurance: id })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="dock-block">
          <p>Last mile</p>
          <div className="choice">
            {(inputs.haul === 'ocean'
              ? ([
                  ['feeder', 'Feeder vessel'],
                  ['truck', productById(inputs.product).cold ? 'Reefer truck' : 'Road truck'],
                ] as [LastMileId, string][])
              : ([['truck', productById(inputs.product).cold ? 'Reefer truck' : 'Road truck']] as [LastMileId, string][])
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={inputs.lastMile === id || inputs.haul !== 'ocean' ? 'on' : ''}
                onClick={() => onChange({ lastMile: id })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="dock-block">
          <p>Port congestion</p>
          <div className="choice">
            {([
              ['clear', 'Clear'],
              ['moderate', 'Moderate'],
              ['severe', 'Severe'],
            ] as [CongestionId, string][]).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={inputs.congestion === id ? 'on' : ''}
                onClick={() => onChange({ congestion: id })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="fill-readout">
          <p>{inputs.container === '20rf' ? '20ft' : '40ft'} container utilisation</p>
          <strong>{pct(fillRate)}</strong>
          <div className="fill-track">
            <span style={{ width: `${Math.min(100, fillRate * 100)}%` }} />
          </div>
          <small>
            {containers} {containers === 1 ? 'container' : 'containers'} paid on Direct.
            A negative FX shift raises the euro FOB price. Changing container,
            insurance, last mile or congestion leaves the workbook lock.
          </small>
        </div>
      </div>
    </section>
  )
}
