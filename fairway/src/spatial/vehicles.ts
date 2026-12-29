import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshLambertMaterial,
  type Material,
} from 'three'

const hull = new MeshLambertMaterial({ color: '#efe8dc' })
const ink = new MeshLambertMaterial({ color: '#101820' })
const terra = new MeshLambertMaterial({ color: '#b24a28' })
const teal = new MeshLambertMaterial({ color: '#1c5c70' })
const cream = new MeshLambertMaterial({ color: '#e7e0d2' })
const steel = new MeshLambertMaterial({ color: '#8aa0a8' })
const glass = new MeshLambertMaterial({ color: '#d5e4ea' })

function box(w: number, h: number, d: number, material: Material, x: number, y: number, z: number) {
  const mesh = new Mesh(new BoxGeometry(w, h, d), material)
  mesh.position.set(x, y, z)
  return mesh
}

export function makeShip(feeder: boolean) {
  const group = new Group()
  const length = feeder ? 3.4 : 5.2
  const beam = feeder ? 1.05 : 1.35
  group.add(box(length, 0.42, beam, hull, 0, 0.28, 0))
  group.add(box(length * 0.92, 0.08, beam * 0.92, ink, 0, 0.5, 0))
  const bow = new Mesh(new ConeGeometry(beam * 0.48, feeder ? 0.9 : 1.3, 4), hull)
  bow.rotation.z = -Math.PI / 2
  bow.rotation.y = Math.PI / 4
  bow.position.set(length * 0.52, 0.3, 0)
  group.add(bow)
  const rows = feeder ? 2 : 3
  const cols = feeder ? 3 : 5
  const palette = [terra, teal, cream, terra, teal]
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const reefer = box(0.62, 0.38, 0.42, palette[(row + col) % palette.length], -length * 0.28 + col * 0.68, 0.74 + row * 0.4, (row % 2 === 0 ? -1 : 1) * 0.22)
      group.add(reefer)
    }
  }
  group.add(box(0.7, 0.7, beam * 0.7, cream, -length * 0.38, 0.95, 0))
  group.add(box(0.18, 0.55, 0.18, ink, -length * 0.38, 1.5, 0))
  group.userData.kind = feeder ? 'feeder' : 'ship'
  return group
}

export function makePlane() {
  const group = new Group()
  const body = new Mesh(new CylinderGeometry(0.28, 0.34, 3.6, 8), cream)
  body.rotation.z = Math.PI / 2
  body.position.y = 0.2
  group.add(body)
  group.add(box(1.1, 0.08, 4.4, steel, 0.1, 0.18, 0))
  group.add(box(0.7, 0.08, 1.5, steel, -1.45, 0.28, 0))
  group.add(box(0.08, 0.7, 0.7, terra, -1.55, 0.55, 0))
  group.add(box(0.5, 0.22, 0.5, glass, 1.35, 0.32, 0))
  group.userData.kind = 'air'
  return group
}

export function makeTruck(compact: boolean) {
  const group = new Group()
  const length = compact ? 2.2 : 3.1
  group.add(box(length, 0.85, 1.05, cream, -0.15, 0.78, 0))
  group.add(box(0.85, 0.7, 1.0, terra, length * 0.42, 0.7, 0))
  group.add(box(0.4, 0.28, 0.9, glass, length * 0.55, 0.78, 0))
  const wheel = new CylinderGeometry(0.16, 0.16, 0.14, 8)
  for (const x of [-length * 0.28, length * 0.22]) {
    for (const z of [-0.52, 0.52]) {
      const mesh = new Mesh(wheel, ink)
      mesh.rotation.x = Math.PI / 2
      mesh.position.set(x, 0.22, z)
      group.add(mesh)
    }
  }
  group.userData.kind = compact ? 'last' : 'truck'
  return group
}

export function makeWake() {
  const group = new Group()
  const material = new MeshLambertMaterial({ color: '#d7e6ea', transparent: true, opacity: 0.35 })
  group.add(box(2.4, 0.02, 0.18, material, -1.6, 0.04, -0.35))
  group.add(box(2.4, 0.02, 0.18, material, -1.6, 0.04, 0.35))
  return group
}

export function makeContrail() {
  const material = new MeshLambertMaterial({ color: '#f5f2eb', transparent: true, opacity: 0.45 })
  return box(4.8, 0.04, 0.08, material, -3.2, 0.1, 0)
}
