import {
  Box3,
  CanvasTexture,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  Vector3,
} from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { assetUrl } from '../assetUrl'

export interface Fleet {
  ship: Group
  feeder: Group
  plane: Group
  truck: Group
  last: Group
  wake: Mesh
  contrail: Group
  dust: Mesh
}

function prepare(root: Object3D, length: number) {
  const holder = new Group()
  const model = root.clone(true)
  holder.add(model)
  const box = new Box3().setFromObject(holder)
  const size = box.getSize(new Vector3())
  const center = box.getCenter(new Vector3())
  model.position.x -= center.x
  model.position.z -= center.z
  model.position.y -= box.min.y
  const span = Math.max(size.z, size.x, 0.001)
  holder.scale.setScalar(length / span)
  return holder
}

function assembleTruck(tractorRoot: Object3D, trailerRoot: Object3D) {
  const truck = new Group()
  const tractor = prepare(tractorRoot, 0.0064)
  const trailer = prepare(trailerRoot, 0.0114)
  tractor.position.z = 0.0068
  trailer.position.z = -0.0040
  truck.add(tractor, trailer)
  const box = new Box3().setFromObject(truck)
  truck.position.y -= box.min.y
  return truck
}

function fadeTexture(kind: 'wake' | 'contrail') {
  const canvas = document.createElement('canvas')
  canvas.width = 160
  canvas.height = 320
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Trail canvas failed')
  const image = ctx.createImageData(canvas.width, canvas.height)
  for (let y = 0; y < canvas.height; y += 1) {
    const along = y / (canvas.height - 1)
    for (let x = 0; x < canvas.width; x += 1) {
      const across = Math.abs(x / (canvas.width - 1) - 0.5) * 2
      const spread = kind === 'wake' ? 0.10 + along * 0.90 : 0.22 + along * 0.55
      const edge = Math.max(0, 1 - across / spread)
      const fade = (1 - along) ** (kind === 'wake' ? 2.6 : 1.05)
      const foam =
        kind === 'wake'
          ? 0.62 + 0.38 * Math.sin(x * 0.21 + y * 0.13) * Math.sin(y * 0.09 + x * 0.07)
          : 0.78 + 0.22 * Math.sin(x * 0.4 + y * 0.2)
      const alpha = Math.max(0, edge * edge * fade * foam)
      const i = (y * canvas.width + x) * 4
      image.data[i] = 245
      image.data[i + 1] = 250
      image.data[i + 2] = 255
      image.data[i + 3] = Math.round(Math.min(1, alpha * (kind === 'wake' ? 0.72 : 1.55)) * 255)
    }
  }
  ctx.putImageData(image, 0, 0)
  const texture = new CanvasTexture(canvas)
  texture.needsUpdate = true
  return texture
}

export async function loadFleet(): Promise<Fleet> {
  const loader = new GLTFLoader()
  const [shipGltf, feederGltf, planeGltf, tractorGltf, trailerGltf] = await Promise.all([
    loader.loadAsync(assetUrl('models/cargo-container-ship.glb')),
    loader.loadAsync(assetUrl('models/cargo-freighter-ship.glb')),
    loader.loadAsync(assetUrl('models/cargo-transport-plane.glb')),
    loader.loadAsync(assetUrl('models/semi-truck-tractor.glb')),
    loader.loadAsync(assetUrl('models/refrigerated-semi-trailer.glb')),
  ])

  const wake = new Mesh(
    new PlaneGeometry(0.07, 0.13, 1, 28),
    new MeshBasicMaterial({
      map: fadeTexture('wake'),
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: DoubleSide,
      toneMapped: false,
      opacity: 0.78,
    }),
  )
  wake.rotation.x = -Math.PI / 2
  wake.position.set(0, 0.0018, -0.062)
  wake.renderOrder = 3

  const dustCanvas = document.createElement('canvas')
  dustCanvas.width = 64
  dustCanvas.height = 160
  const dustCtx = dustCanvas.getContext('2d')
  if (!dustCtx) throw new Error('Dust canvas failed')
  const dustImage = dustCtx.createImageData(64, 160)
  for (let y = 0; y < 160; y += 1) {
    const along = y / 159
    for (let x = 0; x < 64; x += 1) {
      const across = Math.abs(x / 63 - 0.5) * 2
      const edge = Math.max(0, 1 - across / (0.28 + along * 0.7))
      const fade = (1 - along) ** 1.8
      const i = (y * 64 + x) * 4
      dustImage.data[i] = 196
      dustImage.data[i + 1] = 168
      dustImage.data[i + 2] = 122
      dustImage.data[i + 3] = Math.round(edge * edge * fade * 140)
    }
  }
  dustCtx.putImageData(dustImage, 0, 0)
  const dustMap = new CanvasTexture(dustCanvas)
  dustMap.needsUpdate = true
  const dust = new Mesh(
    new PlaneGeometry(0.012, 0.048, 1, 8),
    new MeshBasicMaterial({
      map: dustMap,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      toneMapped: false,
    }),
  )
  dust.rotation.x = -Math.PI / 2
  dust.position.set(0, 0.0011, -0.024)
  dust.renderOrder = 3

  const contrail = new Group()
  const contrailMat = new MeshBasicMaterial({
    map: fadeTexture('contrail'),
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: DoubleSide,
    toneMapped: false,
  })
  for (const side of [-0.0034, 0.0034]) {
    const trail = new Mesh(new PlaneGeometry(0.007, 0.22, 1, 12), contrailMat)
    trail.rotation.x = -Math.PI / 2
    trail.position.set(side * 1.15, 0.0024, -0.12)
    trail.renderOrder = 3
    contrail.add(trail)
  }

  return {
    ship: prepare(shipGltf.scene, 0.042),
    feeder: prepare(feederGltf.scene, 0.036),
    plane: prepare(planeGltf.scene, 0.034),
    truck: assembleTruck(tractorGltf.scene, trailerGltf.scene),
    last: assembleTruck(tractorGltf.scene, trailerGltf.scene),
    wake,
    contrail,
    dust,
  }
}

export function tickFleetFx(fleet: Fleet, now: number) {
  const wake = fleet.wake.material as MeshBasicMaterial
  if (wake.map) wake.map.offset.y = (now * 0.00008) % 1
  const trail = fleet.contrail.children[0] as Mesh | undefined
  const material = trail?.material as MeshBasicMaterial | undefined
  if (material?.map) material.map.offset.y = (now * 0.00005) % 1
}
