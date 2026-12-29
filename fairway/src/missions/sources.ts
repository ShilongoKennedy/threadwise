import type { MissionSource } from './types'

export const REGULATORY_SOURCE_IDS = ['reg-eu-2026-2238', 'epa-sadc'] as const

export const MISSION_SOURCES: MissionSource[] = [
  {
    id: 'workbook-01',
    title: 'Fairway Day 1 landed-cost workbook and locked model',
    publisher: 'Fairway / LUT University Master’s in Supply Management',
    asOf: '2026-12-29',
    status: 'internal',
    note:
      'The fixed teaching baseline: Direct €16.01/kg, Rotterdam hub €17.39/kg, break-even 12.1 MT. The original workbook file is not stored in this repository; the lock is the constants in src/model.ts and scripts/verify-model.ts.',
  },
  {
    id: 'fairway-method',
    title: 'Fairway Method and planning assumptions',
    publisher: 'Fairway teaching desk',
    asOf: '2026-12-29',
    status: 'internal',
    note:
      'Explains the freight proxies, unit values, cold-chain planning assumptions and which lanes are planning cases rather than the locked workbook lane.',
  },
  {
    id: 'epa-sadc',
    title: 'EU–SADC Economic Partnership Agreement',
    publisher: 'European Commission, Access2Markets',
    url: 'https://trade.ec.europa.eu/access-to-markets/en/non-eu-markets/ZA',
    asOf: '2026-12-29',
    status: 'verified',
    note:
      'Duty-free access for originating goods is not the same as market access. Proof of origin and EU sanitary and phytosanitary requirements still apply.',
  },
  {
    id: 'reg-eu-2026-2238',
    title: 'Commission Implementing Regulation (EU) 2026/2238',
    publisher: 'Official Journal of the European Union',
    url: 'https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A32026R2238',
    asOf: '2026-10-05',
    status: 'verified',
    note:
      'Amends the Namibia entries in Annexes XIII and XV to Implementing Regulation (EU) 2021/404 after the September 2026 foot-and-mouth outbreak. The exact product and zone scope must be read from the annexes.',
  },
  {
    id: 'icc-incoterms-2020',
    title: 'Incoterms® 2020',
    publisher: 'International Chamber of Commerce',
    url: 'https://iccwbo.org/business-solutions/incoterms-rules/',
    asOf: '2020-01-01',
    status: 'verified',
    note:
      'CIF transfers risk at the port of shipment and requires minimum Institute Cargo Clauses (C) cover; CIP requires ICC(A). FCA is the preferred rule for containerised cargo.',
  },
  {
    id: 'comtrade-2025',
    title: 'Namibia chilled boneless beef unit values, 2025',
    publisher: 'United Nations Comtrade',
    url: 'https://comtradeplus.un.org/',
    asOf: '2025-12-31',
    status: 'provisional',
    note:
      'The FOB proxy behind the locked lane. The original extraction query and access date still need to be attached to the source register.',
  },
  {
    id: 'one-freight-jan-2026',
    title: 'ONE January 2026 40ft HC reefer proxy',
    publisher: 'Ocean Network Express, as recorded in Fairway Method',
    asOf: '2026-01-01',
    status: 'provisional',
    note:
      'A teaching proxy, not a live quote. The quote date, port pair, equipment, valid period and surcharge scope still need to be documented.',
  },
  {
    id: 'ecb-fx',
    title: 'ECB euro foreign exchange reference rates',
    publisher: 'European Central Bank',
    url: 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml',
    asOf: '2026-12-29',
    status: 'provisional',
    note:
      'The locked model uses USD/EUR 1.0677. The rate date and the convention used to convert USD freight into EUR need to be recorded.',
  },
  {
    id: 'eox-cloudless',
    title: 'Sentinel-2 cloudless 2020 viewing tiles',
    publisher: 'EOX IT Services GmbH',
    url: 'https://cloudless.eox.at',
    asOf: '2020-01-01',
    status: 'verified',
    licence: 'CC BY-NC-SA 4.0 (contains modified Copernicus Sentinel data 2020)',
    note:
      'Used for the close-up map imagery. The non-commercial licence must be resolved before any commercial use.',
  },
]
