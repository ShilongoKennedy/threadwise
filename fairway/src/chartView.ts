export interface LonLat {
  lon: number
  lat: number
}

export interface ChartPoint {
  x: number
  y: number
}

export interface DrawnCountry {
  name: string
  continent: string
  d: string
  label: ChartPoint
}

export function mercatorX(lon: number): number {
  return (lon * Math.PI) / 180
}

export function mercatorY(lat: number): number {
  const clamped = Math.max(-78, Math.min(78, lat))
  const rad = (clamped * Math.PI) / 180
  return Math.log(Math.tan(Math.PI / 4 + rad / 2))
}

export function lonFromMercator(x: number): number {
  return (x * 180) / Math.PI
}

export function latFromMercator(y: number): number {
  return ((2 * Math.atan(Math.exp(y)) - Math.PI / 2) * 180) / Math.PI
}

export function projector(
  mercWest: number,
  mercEast: number,
  mercSouth: number,
  mercNorth: number,
  width: number,
  height: number,
) {
  return (lon: number, lat: number): ChartPoint => ({
    x: ((mercatorX(lon) - mercWest) / (mercEast - mercWest)) * width,
    y: ((mercNorth - mercatorY(lat)) / (mercNorth - mercSouth)) * height,
  })
}

export function landFill(
  name: string,
  continent: string,
  originCountry: string,
  destCountry: string,
): string {
  if (name === originCountry) return '#b84a27'
  if (name === destCountry) return '#eef3f4'
  if (continent === 'Europe') return '#d5dee2'
  if (continent === 'Africa') return '#cbbba3'
  if (continent === 'South America') return '#c9b79a'
  if (continent === 'Oceania') return '#c4b49a'
  if (continent === 'North America') return '#cfc3ae'
  return '#c8bba6'
}
