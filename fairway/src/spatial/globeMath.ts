import { Vector3 } from 'three'

export const GLOBE_RADIUS = 100
export const SEA_LEVEL = 128 / 255

export function lonLatToVector(lon: number, lat: number, radius: number, target = new Vector3()) {
  const phi = ((lon + 180) * Math.PI) / 180
  const theta = ((90 - lat) * Math.PI) / 180
  const ring = radius * Math.sin(theta)
  return target.set(-ring * Math.cos(phi), radius * Math.cos(theta), ring * Math.sin(phi))
}

export function vectorToLonLat(point: Vector3) {
  const radius = point.length() || 1
  const lat = 90 - (Math.acos(Math.min(1, Math.max(-1, point.y / radius))) * 180) / Math.PI
  const lon = (Math.atan2(point.z, -point.x) * 180) / Math.PI - 180
  return { lon: lon < -180 ? lon + 360 : lon, lat }
}

export function surfaceRadius(height: number, landLift = 2.15, oceanDrop = 0.42) {
  if (height >= SEA_LEVEL) {
    const rise = (height - SEA_LEVEL) / (1 - SEA_LEVEL)
    return GLOBE_RADIUS + rise * landLift
  }
  const depth = (SEA_LEVEL - height) / SEA_LEVEL
  return GLOBE_RADIUS - depth * oceanDrop
}

export function sampleEquirect(pixels: Uint8ClampedArray, width: number, height: number, lon: number, lat: number) {
  const u = ((lon + 180) / 360) * (width - 1)
  const v = ((90 - lat) / 180) * (height - 1)
  const x0 = Math.floor(u)
  const y0 = Math.floor(v)
  const x1 = Math.min(width - 1, x0 + 1)
  const y1 = Math.min(height - 1, y0 + 1)
  const tx = u - x0
  const ty = v - y0
  const i00 = (y0 * width + x0) * 4
  const i10 = (y0 * width + x1) * 4
  const i01 = (y1 * width + x0) * 4
  const i11 = (y1 * width + x1) * 4
  const a = pixels[i00] * (1 - tx) + pixels[i10] * tx
  const b = pixels[i01] * (1 - tx) + pixels[i11] * tx
  return (a * (1 - ty) + b * ty) / 255
}

export function smoothstep(edge0: number, edge1: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

export function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}
