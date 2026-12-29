import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial, Vector3 } from 'three'
import type { LonLat } from '../geo'
import { lonLatToVector } from './globeMath'

function offsetPoint(point: LonLat, next: LonLat, side: number, halfWidthDeg: number) {
  const dx = next.lon - point.lon
  const dy = next.lat - point.lat
  const len = Math.hypot(dx, dy) || 1
  return {
    lon: point.lon + (-dy / len) * halfWidthDeg * side,
    lat: point.lat + (dx / len) * halfWidthDeg * side,
  }
}

export function buildRoadRibbon(
  points: LonLat[],
  radiusAt: (lon: number, lat: number) => number,
  halfWidthDeg: number,
  lift: number,
) {
  const positions: number[] = []
  const indices: number[] = []
  const left = new Vector3()
  const right = new Vector3()
  for (let i = 0; i < points.length; i += 1) {
    const prev = points[Math.max(0, i - 1)]
    const next = points[Math.min(points.length - 1, i + 1)]
    const heading = { lon: next.lon - prev.lon, lat: next.lat - prev.lat }
    const aim = Math.hypot(heading.lon, heading.lat) < 1e-8 ? next : { lon: points[i].lon + heading.lon, lat: points[i].lat + heading.lat }
    const a = offsetPoint(points[i], aim, 1, halfWidthDeg)
    const b = offsetPoint(points[i], aim, -1, halfWidthDeg)
    const ra = radiusAt(a.lon, a.lat) + lift
    const rb = radiusAt(b.lon, b.lat) + lift
    lonLatToVector(a.lon, a.lat, ra, left)
    lonLatToVector(b.lon, b.lat, rb, right)
    positions.push(left.x, left.y, left.z, right.x, right.y, right.z)
    if (i < points.length - 1) {
      const n = i * 2
      indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

export function roadMesh(geometry: BufferGeometry, color: string, opacity: number) {
  return new Mesh(
    geometry,
    new MeshBasicMaterial({
      color,
      transparent: opacity < 1,
      opacity,
      depthWrite: false,
      side: DoubleSide,
      toneMapped: false,
    }),
  )
}
