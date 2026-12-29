import { BASELINE, CONST, simulate, type Simulation } from '../model'
import { eur, eurKg, num, pct } from '../format'
import { productById } from '../products'

const LOCK = simulate(BASELINE)

export function Method({ sim }: { sim: Simulation }) {
  const product = productById(sim.inputs.product)
  return (
    <section className="view method-view">
      <header className="view-head">
        <p className="kicker">05 · Method · {product.name} · {sim.laneTitle}</p>
        <h1>One lane stays locked. Every other lane is a planning case.</h1>
        <p>
          Namibia chilled or frozen beef to Helsinki by sea, via Rotterdam,
          stays locked to the Day 1 cost model. Every other product, origin,
          city, haul, hub, and duty choice is a planning case. Those cases use
          the same cost steps, with the assumptions named below. On the locked
          lane, the exchange-rate slider is the only extra control. At 0% the
          figures match the workbook.
        </p>
      </header>

      <div className="method-lock">
        <div>
          <span>This lane · Direct</span>
          <strong>{eurKg(sim.direct.landedPerSaleableKg)}</strong>
        </div>
        <div>
          <span>This lane · {sim.hubName} hub</span>
          <strong>{eurKg(sim.hub.landedPerSaleableKg)}</strong>
        </div>
        <div>
          <span>This lane · duty</span>
          <strong className="method-note">{sim.dutyNote}</strong>
        </div>
        <div>
          <span>This lane · haul</span>
          <strong>{sim.inputs.haul === 'air' ? 'Air' : sim.inputs.haul === 'road' ? 'Road' : 'Ocean'}</strong>
        </div>
      </div>

      <div className="method-lock">
        <div>
          <span>Direct baseline</span>
          <strong>{eurKg(LOCK.direct.landedPerSaleableKg)}</strong>
        </div>
        <div>
          <span>Hub baseline</span>
          <strong>{eurKg(LOCK.hub.landedPerSaleableKg)}</strong>
        </div>
        <div>
          <span>EPA duty</span>
          <strong>0%</strong>
        </div>
        <div>
          <span>ECB USD/EUR</span>
          <strong>{CONST.usdPerEur}</strong>
        </div>
      </div>

      <div className="lock-grid">
        <div>
          <span>Chilled FOB</span>
          <strong>{eurKg(CONST.fobChilled)}</strong>
        </div>
        <div>
          <span>Frozen FOB</span>
          <strong>{eurKg(CONST.fobFrozen)}</strong>
        </div>
        <div>
          <span>Reefer payload</span>
          <strong>{num(CONST.payloadKg, 0)} kg</strong>
        </div>
        <div>
          <span>Baseline volume</span>
          <strong>{BASELINE.annualMt} MT</strong>
        </div>
        <div>
          <span>Ocean freight</span>
          <strong>{eur(CONST.oceanEur, 0)}</strong>
        </div>
        <div>
          <span>Helsinki feeder</span>
          <strong>{eur(CONST.feederEur, 0)}</strong>
        </div>
        <div>
          <span>Hub margin</span>
          <strong>{pct(BASELINE.hubMargin, 0)}</strong>
        </div>
        <div>
          <span>Break-even</span>
          <strong>
            {LOCK.breakEvenMt === null ? '—' : `${num(LOCK.breakEvenMt, 1)} MT`}
          </strong>
        </div>
      </div>

      <div className="source-cols">
        <article>
          <h3>Freight proxies</h3>
          <p>
            ONE January 2026 40ft HC reefer: USD {num(CONST.oceanUsd, 0)} South
            Africa → Rotterdam and USD {num(CONST.feederUsd, 0)} Helsinki
            outport, converted at {CONST.usdPerEur} to {eur(CONST.oceanEur, 0)}{' '}
            and {eur(CONST.feederEur, 0)}.
          </p>
        </article>
        <article>
          <h3>Comtrade 2025</h3>
          <p>
            Namibian chilled boneless beef unit values: {eurKg(CONST.nlUnitEur)}{' '}
            to the Netherlands and {eurKg(CONST.noUnitEur)} to Norway. Default
            prime-mix FOB is {eurKg(CONST.fobChilled)}. The Netherlands took{' '}
            {pct(CONST.nlShare)} of 2025 volume.
          </p>
        </article>
        <article>
          <h3>Cold chain and clearance</h3>
          <p>
            Walvis Bay → Rotterdam is planned at 18–22 days. Rotterdam →
            Helsinki feeder sailing is 3–6 days, with clearance planned at 5–7
            days. Chilled shelf life is 90–120 days. The workbook uses a{' '}
            {CONST.shelfLifeChilled}-day chilled life and a 20-day ocean leg.
          </p>
        </article>
      </div>

      <div className="method-notes">
        <article>
          <h3>What the Incoterm does not do</h3>
          <p>
            On a delivered comparison, changing the Incoterm does not
            change landed cost. It changes who arranges each leg and where risk
            transfers. CIF still passes risk at the load point. On the workbook
            lane that point is Walvis Bay.
          </p>
        </article>
        <article>
          <h3>Planning cases</h3>
          <p>
            Ocean planning freight is €1,600 plus €0.38 per kilometre to the
            hub, and €700 plus €0.55 per kilometre onward. A 20ft container is
            planned at 62% of the 40ft freight and a 10-tonne payload. Road is
            €1.35 per kilometre. Air is a per-kilo planning rate. Last mile can
            be a feeder or a truck. Moderate congestion adds 3 days and
            €180 a box; severe adds 8 days and €420. Third-country beef and
            lamb on an out-of-quota basis use the EU MFN rate for boneless
            cuts: 12.8% plus €3.034/kg chilled or €3.041/kg frozen. Other
            products use a planning ad valorem MFN rate named on the desk.
            In-quota is a planning 20% of FOB. These are teaching proxies, not
            a customs ruling or a live freight quote.
          </p>
        </article>
        <article>
          <h3>Regulation (EU) 2026/2238</h3>
          <p>
            Fresh Namibian beef is temporarily suspended from the EU after the
            October 2026 foot-and-mouth outbreak. This site models normal
            EU–SADC EPA trade, with 0% duty on originating Namibian beef. It is
            a teaching case, not a live clearance.
          </p>
        </article>
        <article>
          <h3>Globe and fleet</h3>
          <p>
            The voyage globe uses NASA Blue Marble Next Generation topography
            and bathymetry, NASA Black Marble night lights, and GEBCO elevation
            and bathymetry. The cloud layer is the NASA cloud composite. Those
            images are public domain; NASA asks for credit. Close shots stream
            Sentinel-2 cloudless tiles: EOxCloudless https://cloudless.eox.at by
            EOX IT Services GmbH (Contains modified Copernicus Sentinel data
            2020). The 2020 viewing tiles are CC BY-NC-SA 4.0 and are used here
            for this non-commercial teaching project, with the credit kept on
            the map. Local relief near the
            Namibian escarpment and the Baltic coast uses Terrain Tiles from
            Mapzen and AWS, which combine public elevation sources. The inland
            truck follows the B2 road alignment from OpenStreetMap, ©
            OpenStreetMap contributors. Country
            borders are a thin Natural Earth overlay. The container ship,
            freighter, cargo aircraft, tractor, and refrigerated trailer are CC0
            models from Mint. Credit is not required; they are named here so the
            sources stay visible.
          </p>
        </article>
      </div>
    </section>
  )
}
