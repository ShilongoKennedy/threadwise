import type { ProductId } from './products.ts'

export type { ProductId }

export type OriginId =
  | 'namibia'
  | 'botswana'
  | 'southafrica'
  | 'brazil'
  | 'argentina'
  | 'uruguay'
  | 'paraguay'
  | 'australia'
  | 'newzealand'
  | 'ireland'
  | 'poland'
  | 'usa'
  | 'canada'
  | 'vietnam'
  | 'china'
  | 'colombia'
  | 'chile'
  | 'kenya'
  | 'india'
  | 'thailand'
  | 'italy'
  | 'spain'

export type DestinationId =
  | 'helsinki'
  | 'stockholm'
  | 'oslo'
  | 'copenhagen'
  | 'hamburg'
  | 'rotterdam'
  | 'antwerp'
  | 'lehavre'
  | 'barcelona'
  | 'milan'
  | 'warsaw'
  | 'london'

export type HubId =
  | 'rotterdam'
  | 'hamburg'
  | 'antwerp'
  | 'bremerhaven'
  | 'algeciras'
  | 'felixstowe'

export type HaulMode = 'ocean' | 'air' | 'road'
export type DutyBasis = 'preferential' | 'in-quota' | 'out-of-quota'
export type TradeRegime = 'epa' | 'eu' | 'third'
export type Region = 'africa' | 'samerica' | 'oceania' | 'europe' | 'namerica' | 'asia'
export type ContainerId = '40hc' | '20rf'
export type InsuranceId = 'icc-a' | 'icc-c' | 'none'
export type LastMileId = 'feeder' | 'truck'
export type CongestionId = 'clear' | 'moderate' | 'severe'

export interface Place {
  name: string
  lon: number
  lat: number
}

export interface Origin {
  id: OriginId
  country: string
  mapName: string
  region: Region
  plant: Place
  port: Place
  airport: Place
  regime: TradeRegime
  inlandEur: number
  docsEur: number
  fob: Partial<Record<ProductId, { chilled: number; frozen: number }>>
  sps: string
  fxName: string
}

export interface Destination {
  id: DestinationId
  country: string
  mapName: string
  city: string
  cityPlace: Place
  port: Place
  airport: Place
  inlandEur: number
  wholesale: { chilled: number; frozen: number }
}

export interface Hub {
  id: HubId
  name: string
  port: Place
}

export const ORIGINS: Origin[] = [
  {
    id: 'namibia',
    country: 'Namibia',
    mapName: 'Namibia',
    region: 'africa',
    plant: { name: 'Windhoek', lon: 17.08, lat: -22.56 },
    port: { name: 'Walvis Bay', lon: 14.51, lat: -22.96 },
    airport: { name: 'Hosea Kutako', lon: 17.47, lat: -22.48 },
    regime: 'epa',
    inlandEur: 1350,
    docsEur: 420,
    fob: { beef: { chilled: 14.5, frozen: 10.2 }, lamb: { chilled: 12.8, frozen: 9.4 } },
    sps: 'EU-approved plants, with foot-and-mouth controls on the export file.',
    fxName: 'EUR/NAD',
  },
  {
    id: 'botswana',
    country: 'Botswana',
    mapName: 'Botswana',
    region: 'africa',
    plant: { name: 'Lobatse', lon: 25.68, lat: -25.22 },
    port: { name: 'Walvis Bay', lon: 14.51, lat: -22.96 },
    airport: { name: 'Gaborone', lon: 25.92, lat: -24.56 },
    regime: 'epa',
    inlandEur: 2100,
    docsEur: 460,
    fob: { beef: { chilled: 13.9, frozen: 9.8 }, lamb: { chilled: 12.2, frozen: 9.1 } },
    sps: 'SADC origin moving through Walvis Bay, with the same EU veterinary file as other EPA beef.',
    fxName: 'EUR/BWP',
  },
  {
    id: 'southafrica',
    country: 'South Africa',
    mapName: 'South Africa',
    region: 'africa',
    plant: { name: 'Johannesburg', lon: 28.05, lat: -26.2 },
    port: { name: 'Cape Town', lon: 18.43, lat: -33.91 },
    airport: { name: 'OR Tambo', lon: 28.25, lat: -26.13 },
    regime: 'epa',
    inlandEur: 1680,
    docsEur: 440,
    fob: { beef: { chilled: 12.8, frozen: 9.1 }, lamb: { chilled: 12.4, frozen: 9.2 } },
    sps: 'EPA origin. Cape Town is the usual reefer gate for the Western Cape and Gauteng plants.',
    fxName: 'EUR/ZAR',
  },
  {
    id: 'brazil',
    country: 'Brazil',
    mapName: 'Brazil',
    region: 'samerica',
    plant: { name: 'São Paulo', lon: -46.63, lat: -23.55 },
    port: { name: 'Santos', lon: -46.3, lat: -23.96 },
    airport: { name: 'Guarulhos', lon: -46.47, lat: -23.43 },
    regime: 'third',
    inlandEur: 980,
    docsEur: 390,
    fob: { beef: { chilled: 9.8, frozen: 7.6 }, lamb: { chilled: 10.4, frozen: 8.2 } },
    sps: 'Third-country origin. EU approval and a border control post decide whether the lot can enter.',
    fxName: 'EUR/BRL',
  },
  {
    id: 'argentina',
    country: 'Argentina',
    mapName: 'Argentina',
    region: 'samerica',
    plant: { name: 'Buenos Aires', lon: -58.38, lat: -34.6 },
    port: { name: 'Buenos Aires', lon: -58.37, lat: -34.58 },
    airport: { name: 'Ezeiza', lon: -58.54, lat: -34.82 },
    regime: 'third',
    inlandEur: 860,
    docsEur: 390,
    fob: { beef: { chilled: 10.6, frozen: 8.1 }, lamb: { chilled: 10.8, frozen: 8.4 } },
    sps: 'Third-country origin, often sold against a high-quality beef quota.',
    fxName: 'EUR/ARS',
  },
  {
    id: 'uruguay',
    country: 'Uruguay',
    mapName: 'Uruguay',
    region: 'samerica',
    plant: { name: 'Montevideo', lon: -56.16, lat: -34.9 },
    port: { name: 'Montevideo', lon: -56.21, lat: -34.9 },
    airport: { name: 'Carrasco', lon: -56.03, lat: -34.84 },
    regime: 'third',
    inlandEur: 640,
    docsEur: 360,
    fob: { beef: { chilled: 10.9, frozen: 8.3 }, lamb: { chilled: 11.1, frozen: 8.6 } },
    sps: 'Third-country origin with a smaller export programme and the same EU veterinary gate.',
    fxName: 'EUR/UYU',
  },
  {
    id: 'paraguay',
    country: 'Paraguay',
    mapName: 'Paraguay',
    region: 'samerica',
    plant: { name: 'Asunción', lon: -57.58, lat: -25.28 },
    port: { name: 'Montevideo', lon: -56.21, lat: -34.9 },
    airport: { name: 'Silvio Pettirossi', lon: -57.52, lat: -25.24 },
    regime: 'third',
    inlandEur: 1540,
    docsEur: 410,
    fob: { beef: { chilled: 9.4, frozen: 7.2 }, lamb: { chilled: 10.1, frozen: 7.9 } },
    sps: 'Landlocked origin. The planning case trucks to Montevideo, then sails.',
    fxName: 'EUR/PYG',
  },
  {
    id: 'australia',
    country: 'Australia',
    mapName: 'Australia',
    region: 'oceania',
    plant: { name: 'Melbourne', lon: 144.96, lat: -37.81 },
    port: { name: 'Melbourne', lon: 144.92, lat: -37.84 },
    airport: { name: 'Tullamarine', lon: 144.84, lat: -37.67 },
    regime: 'third',
    inlandEur: 720,
    docsEur: 410,
    fob: { beef: { chilled: 11.4, frozen: 8.7 }, lamb: { chilled: 12.6, frozen: 9.5 } },
    sps: 'Long-haul third-country origin. Chilled shelf life is the constraint, not the sailing alone.',
    fxName: 'EUR/AUD',
  },
  {
    id: 'newzealand',
    country: 'New Zealand',
    mapName: 'New Zealand',
    region: 'oceania',
    plant: { name: 'Hastings', lon: 176.84, lat: -39.64 },
    port: { name: 'Napier', lon: 176.92, lat: -39.48 },
    airport: { name: 'Auckland', lon: 174.79, lat: -37.01 },
    regime: 'third',
    inlandEur: 540,
    docsEur: 400,
    fob: { beef: { chilled: 11.8, frozen: 8.9 }, lamb: { chilled: 13.1, frozen: 9.8 } },
    sps: 'Long-haul origin. Lamb is the usual programme; chilled beef only works if the shelf clock is honest.',
    fxName: 'EUR/NZD',
  },
  {
    id: 'ireland',
    country: 'Ireland',
    mapName: 'Ireland',
    region: 'europe',
    plant: { name: 'Dublin', lon: -6.26, lat: 53.35 },
    port: { name: 'Dublin', lon: -6.22, lat: 53.35 },
    airport: { name: 'Dublin Airport', lon: -6.27, lat: 53.43 },
    regime: 'eu',
    inlandEur: 280,
    docsEur: 90,
    fob: { beef: { chilled: 11.6, frozen: 8.4 }, lamb: { chilled: 13.4, frozen: 10.1 } },
    sps: 'EU origin. No third-country border control post on arrival.',
    fxName: 'EUR',
  },
  {
    id: 'poland',
    country: 'Poland',
    mapName: 'Poland',
    region: 'europe',
    plant: { name: 'Warsaw', lon: 21.01, lat: 52.23 },
    port: { name: 'Gdańsk', lon: 18.66, lat: 54.4 },
    airport: { name: 'Chopin', lon: 20.97, lat: 52.17 },
    regime: 'eu',
    inlandEur: 360,
    docsEur: 80,
    fob: { beef: { chilled: 10.4, frozen: 7.8 }, lamb: { chilled: 11.2, frozen: 8.6 } },
    sps: 'EU origin. Road reefer is the usual haul into the Nordic and German markets.',
    fxName: 'EUR/PLN',
  },
  {
    id: 'usa',
    country: 'United States',
    mapName: 'United States of America',
    region: 'namerica',
    plant: { name: 'Omaha', lon: -95.93, lat: 41.26 },
    port: { name: 'Savannah', lon: -81.1, lat: 32.08 },
    airport: { name: 'Atlanta', lon: -84.43, lat: 33.64 },
    regime: 'third',
    inlandEur: 1860,
    docsEur: 430,
    fob: { beef: { chilled: 12.2, frozen: 8.8 }, lamb: { chilled: 12.9, frozen: 9.6 } },
    sps: 'Third-country origin. Hormone rules and the EU quota decide whether the lot is commercial.',
    fxName: 'EUR/USD',
  },
  {
    id: 'canada',
    country: 'Canada',
    mapName: 'Canada',
    region: 'namerica',
    plant: { name: 'Calgary', lon: -114.07, lat: 51.05 },
    port: { name: 'Montreal', lon: -73.55, lat: 45.56 },
    airport: { name: 'Toronto Pearson', lon: -79.63, lat: 43.68 },
    regime: 'third',
    inlandEur: 2240,
    docsEur: 420,
    fob: { beef: { chilled: 12.6, frozen: 9.0 }, lamb: { chilled: 12.7, frozen: 9.4 } },
    sps: 'Third-country origin under the EU–Canada trade agreement, still behind a veterinary border post.',
    fxName: 'EUR/CAD',
  },
  {
    id: 'vietnam',
    country: 'Vietnam',
    mapName: 'Vietnam',
    region: 'asia',
    plant: { name: 'Ho Chi Minh City', lon: 106.7, lat: 10.78 },
    port: { name: 'Cat Lai', lon: 106.79, lat: 10.76 },
    airport: { name: 'Tan Son Nhat', lon: 106.66, lat: 10.82 },
    regime: 'third',
    inlandEur: 420,
    docsEur: 280,
    fob: {},
    sps: 'Third-country origin. Coffee, apparel and seafood move through Cat Lai under the EU–Vietnam agreement when the preference is claimed.',
    fxName: 'EUR/VND',
  },
  {
    id: 'china',
    country: 'China',
    mapName: 'China',
    region: 'asia',
    plant: { name: 'Shanghai', lon: 121.47, lat: 31.23 },
    port: { name: 'Yangshan', lon: 122.06, lat: 30.63 },
    airport: { name: 'Pudong', lon: 121.81, lat: 31.14 },
    regime: 'third',
    inlandEur: 380,
    docsEur: 260,
    fob: {},
    sps: 'Third-country origin. Electronics, apparel and parts usually sail from Yangshan; food lots still face a veterinary border post.',
    fxName: 'EUR/CNY',
  },
  {
    id: 'colombia',
    country: 'Colombia',
    mapName: 'Colombia',
    region: 'samerica',
    plant: { name: 'Bogotá', lon: -74.07, lat: 4.71 },
    port: { name: 'Buenaventura', lon: -77.03, lat: 3.88 },
    airport: { name: 'El Dorado', lon: -74.15, lat: 4.7 },
    regime: 'third',
    inlandEur: 980,
    docsEur: 340,
    fob: {},
    sps: 'Third-country origin. Coffee and fruit leave Buenaventura for the Pacific and the Panama Canal.',
    fxName: 'EUR/COP',
  },
  {
    id: 'chile',
    country: 'Chile',
    mapName: 'Chile',
    region: 'samerica',
    plant: { name: 'Santiago', lon: -70.67, lat: -33.45 },
    port: { name: 'Valparaíso', lon: -71.63, lat: -33.05 },
    airport: { name: 'Santiago airport', lon: -70.79, lat: -33.39 },
    regime: 'third',
    inlandEur: 640,
    docsEur: 320,
    fob: {},
    sps: 'Third-country origin. Fruit, wine and seafood sail from Valparaíso, usually through Panama.',
    fxName: 'EUR/CLP',
  },
  {
    id: 'kenya',
    country: 'Kenya',
    mapName: 'Kenya',
    region: 'africa',
    plant: { name: 'Nairobi', lon: 36.82, lat: -1.29 },
    port: { name: 'Mombasa', lon: 39.66, lat: -4.04 },
    airport: { name: 'Jomo Kenyatta', lon: 36.93, lat: -1.32 },
    regime: 'third',
    inlandEur: 890,
    docsEur: 310,
    fob: {},
    sps: 'Third-country origin. Coffee and horticulture leave Mombasa for Suez and the Mediterranean.',
    fxName: 'EUR/KES',
  },
  {
    id: 'india',
    country: 'India',
    mapName: 'India',
    region: 'asia',
    plant: { name: 'Pune', lon: 73.86, lat: 18.52 },
    port: { name: 'Nhava Sheva', lon: 72.95, lat: 18.95 },
    airport: { name: 'Mumbai', lon: 72.87, lat: 19.09 },
    regime: 'third',
    inlandEur: 460,
    docsEur: 290,
    fob: {},
    sps: 'Third-country origin. Tea, rice, textiles and packaged medicines usually sail from Nhava Sheva.',
    fxName: 'EUR/INR',
  },
  {
    id: 'thailand',
    country: 'Thailand',
    mapName: 'Thailand',
    region: 'asia',
    plant: { name: 'Bangkok', lon: 100.5, lat: 13.76 },
    port: { name: 'Laem Chabang', lon: 100.88, lat: 13.08 },
    airport: { name: 'Suvarnabhumi', lon: 100.75, lat: 13.69 },
    regime: 'third',
    inlandEur: 410,
    docsEur: 270,
    fob: {},
    sps: 'Third-country origin. Rice, seafood and electronics leave Laem Chabang for the Malacca Strait and Suez.',
    fxName: 'EUR/THB',
  },
  {
    id: 'italy',
    country: 'Italy',
    mapName: 'Italy',
    region: 'europe',
    plant: { name: 'Verona', lon: 10.99, lat: 45.44 },
    port: { name: 'Genoa', lon: 8.93, lat: 44.41 },
    airport: { name: 'Malpensa', lon: 8.73, lat: 45.63 },
    regime: 'eu',
    inlandEur: 320,
    docsEur: 90,
    fob: {},
    sps: 'EU origin. Wine, olive oil, cheese and footwear move inside the Union with no third-country border post.',
    fxName: 'EUR',
  },
  {
    id: 'spain',
    country: 'Spain',
    mapName: 'Spain',
    region: 'europe',
    plant: { name: 'Valencia', lon: -0.38, lat: 39.47 },
    port: { name: 'Valencia', lon: -0.32, lat: 39.45 },
    airport: { name: 'Valencia Airport', lon: -0.48, lat: 39.49 },
    regime: 'eu',
    inlandEur: 280,
    docsEur: 85,
    fob: {},
    sps: 'EU origin. Citrus, olive oil and wine usually leave Valencia for northern European markets.',
    fxName: 'EUR',
  },
]

const PRICE_INDEX: Record<OriginId, number> = {
  namibia: 1,
  botswana: 0.96,
  southafrica: 0.94,
  brazil: 0.82,
  argentina: 0.86,
  uruguay: 0.88,
  paraguay: 0.8,
  australia: 0.98,
  newzealand: 1.02,
  ireland: 1.04,
  poland: 0.9,
  usa: 1.06,
  canada: 1.04,
  vietnam: 0.72,
  china: 0.7,
  colombia: 0.84,
  chile: 0.9,
  kenya: 0.86,
  india: 0.68,
  thailand: 0.74,
  italy: 1.08,
  spain: 0.96,
}

export const USUAL_ORIGINS: Record<ProductId, OriginId[]> = {
  beef: ['namibia', 'botswana', 'southafrica', 'brazil', 'argentina', 'uruguay', 'ireland', 'poland'],
  lamb: ['newzealand', 'australia', 'ireland', 'southafrica', 'uruguay'],
  pork: ['spain', 'poland', 'brazil', 'usa', 'canada'],
  poultry: ['brazil', 'poland', 'thailand', 'usa'],
  fish: ['chile', 'thailand', 'spain', 'namibia'],
  cheese: ['italy', 'ireland', 'poland', 'spain'],
  butter: ['ireland', 'poland', 'italy'],
  apples: ['poland', 'italy', 'chile', 'southafrica'],
  citrus: ['spain', 'southafrica', 'chile'],
  coffee: ['vietnam', 'colombia', 'brazil', 'kenya', 'india'],
  cocoa: ['colombia', 'brazil'],
  tea: ['kenya', 'india', 'china'],
  rice: ['thailand', 'india', 'vietnam'],
  oliveoil: ['spain', 'italy'],
  wine: ['chile', 'spain', 'italy', 'australia', 'southafrica'],
  apparel: ['vietnam', 'china', 'india', 'thailand'],
  textiles: ['india', 'china', 'vietnam'],
  footwear: ['vietnam', 'china', 'italy', 'india'],
  furniture: ['china', 'vietnam', 'poland', 'italy'],
  electronics: ['china', 'vietnam', 'thailand'],
  pharma: ['india', 'china', 'ireland'],
  autoparts: ['china', 'poland', 'spain', 'thailand'],
}

export function priceIndex(id: OriginId): number {
  return PRICE_INDEX[id] ?? 1
}

export const DESTINATIONS: Destination[] = [
  dest('helsinki', 'Finland', 'Finland', 'Helsinki', 24.94, 60.17, 'Vuosaari', 25.18, 60.21, 'Helsinki-Vantaa', 24.96, 60.32, 650, 24, 17),
  dest('stockholm', 'Sweden', 'Sweden', 'Stockholm', 18.07, 59.33, 'Stockholm', 18.07, 59.33, 'Arlanda', 17.92, 59.65, 540, 23.4, 16.6),
  dest('oslo', 'Norway', 'Norway', 'Oslo', 10.75, 59.91, 'Oslo', 10.75, 59.91, 'Gardermoen', 11.1, 60.19, 580, 25.2, 17.8),
  dest('copenhagen', 'Denmark', 'Denmark', 'Copenhagen', 12.57, 55.68, 'Copenhagen', 12.57, 55.68, 'Kastrup', 12.66, 55.62, 420, 22.8, 16.2),
  dest('hamburg', 'Germany', 'Germany', 'Hamburg', 9.99, 53.55, 'Hamburg', 9.97, 53.54, 'Hamburg Airport', 9.99, 53.63, 380, 21.6, 15.4),
  dest('rotterdam', 'Netherlands', 'Netherlands', 'Rotterdam', 4.48, 51.92, 'Rotterdam', 4.48, 51.9, 'Rotterdam The Hague', 4.44, 51.96, 320, 21.2, 15.1),
  dest('antwerp', 'Belgium', 'Belgium', 'Antwerp', 4.4, 51.22, 'Antwerp', 4.4, 51.23, 'Brussels Airport', 4.48, 50.9, 340, 21.4, 15.2),
  dest('lehavre', 'France', 'France', 'Le Havre', 0.11, 49.49, 'Le Havre', 0.11, 49.49, 'Le Havre Octeville', 0.09, 49.53, 460, 22.6, 16.0),
  dest('barcelona', 'Spain', 'Spain', 'Barcelona', 2.17, 41.39, 'Barcelona', 2.18, 41.35, 'El Prat', 2.08, 41.3, 410, 20.8, 14.8),
  dest('milan', 'Italy', 'Italy', 'Milan', 9.19, 45.46, 'Genoa', 8.93, 44.41, 'Malpensa', 8.73, 45.63, 520, 22.1, 15.6),
  dest('warsaw', 'Poland', 'Poland', 'Warsaw', 21.01, 52.23, 'Gdańsk', 18.66, 54.4, 'Chopin', 20.97, 52.17, 470, 19.4, 14.2),
  dest('london', 'United Kingdom', 'United Kingdom', 'London', -0.13, 51.51, 'London Gateway', 0.48, 51.5, 'Heathrow', -0.45, 51.47, 490, 23.8, 16.9),
]

export const HUBS: Hub[] = [
  { id: 'rotterdam', name: 'Rotterdam', port: { name: 'Rotterdam', lon: 4.48, lat: 51.9 } },
  { id: 'hamburg', name: 'Hamburg', port: { name: 'Hamburg', lon: 9.97, lat: 53.54 } },
  { id: 'antwerp', name: 'Antwerp', port: { name: 'Antwerp', lon: 4.4, lat: 51.23 } },
  { id: 'bremerhaven', name: 'Bremerhaven', port: { name: 'Bremerhaven', lon: 8.58, lat: 53.55 } },
  { id: 'algeciras', name: 'Algeciras', port: { name: 'Algeciras', lon: -5.44, lat: 36.13 } },
  { id: 'felixstowe', name: 'Felixstowe', port: { name: 'Felixstowe', lon: 1.35, lat: 51.96 } },
]

function dest(
  id: DestinationId,
  country: string,
  mapName: string,
  city: string,
  cityLon: number,
  cityLat: number,
  port: string,
  lon: number,
  lat: number,
  airport: string,
  airLon: number,
  airLat: number,
  inlandEur: number,
  chilled: number,
  frozen: number,
): Destination {
  return {
    id,
    country,
    mapName,
    city,
    cityPlace: { name: city, lon: cityLon, lat: cityLat },
    port: { name: port, lon, lat },
    airport: { name: airport, lon: airLon, lat: airLat },
    inlandEur,
    wholesale: { chilled, frozen },
  }
}

export function originById(id: OriginId): Origin {
  return ORIGINS.find((item) => item.id === id) ?? ORIGINS[0]
}

export function destinationById(id: DestinationId): Destination {
  return DESTINATIONS.find((item) => item.id === id) ?? DESTINATIONS[0]
}

export function hubById(id: HubId): Hub {
  return HUBS.find((item) => item.id === id) ?? HUBS[0]
}

export function hubFitsDestination(hub: HubId, destination: DestinationId): boolean {
  return kmBetween(hubById(hub).port, destinationById(destination).port) >= 40
}

export function hubsFor(destination: DestinationId): Hub[] {
  const open = HUBS.filter((hub) => hubFitsDestination(hub.id, destination))
  return open.length ? open : HUBS
}

export function resolveHub(hub: HubId, destination: DestinationId): HubId {
  return hubFitsDestination(hub, destination) ? hub : hubsFor(destination)[0].id
}

const ROAD_ORIGINS: OriginId[] = ['poland', 'italy', 'spain']

export function haulAllowed(
  origin: OriginId,
  haul: HaulMode,
  destination: DestinationId,
): boolean {
  if (haul !== 'road') return true
  return ROAD_ORIGINS.includes(origin) && DESTINATIONS.some((item) => item.id === destination)
}

export function defaultDuty(origin: OriginId): DutyBasis {
  return originById(origin).regime === 'third' ? 'out-of-quota' : 'preferential'
}

export function payloadKg(container: ContainerId): number {
  return container === '20rf' ? 10000 : 22000
}

export function kmBetween(a: Place, b: Place): number {
  const toRad = (n: number) => (n * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLon = toRad(b.lon - a.lon)
  const lat1 = toRad(a.lat)
  const lat2 = toRad(b.lat)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
}
