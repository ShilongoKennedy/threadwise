import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  ShaderMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three'
import { assetUrl } from '../assetUrl'
import { GLOBE_RADIUS, lonLatToVector, smoothstep } from './globeMath'
import { radiusAt, type HeightField } from './earthScene'

interface ReliefMap {
  west: number
  south: number
  east: number
  north: number
  width: number
  height: number
  pixels: Uint8ClampedArray
}

interface PatchState {
  west: number
  south: number
  east: number
  north: number
  zoom: number
}

const EOX =
  'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/GoogleMapsCompatible'

export const EOX_CREDIT =
  'Sentinel-2 cloudless · EOX · modified Copernicus 2020'

const PATCH_LIFT = 0.016

function mercatorY(lat: number) {
  const clamped = Math.max(-85.05, Math.min(85.05, lat))
  const rad = (clamped * Math.PI) / 180
  return (1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2
}

function tileOf(lon: number, lat: number, zoom: number) {
  const n = 2 ** zoom
  return {
    x: ((lon + 180) / 360) * n,
    y: mercatorY(lat) * n,
  }
}

export type PatchLayer = 'near' | 'far'

function tileBudget(mobile: boolean, layer: PatchLayer) {
  if (layer === 'far') return mobile ? 12 : 16
  return mobile ? 9 : 12
}

function horizonDeg(cameraHeight: number) {
  const height = Math.max(0.03, cameraHeight)
  return (Math.acos(Math.min(0.9999, GLOBE_RADIUS / (GLOBE_RADIUS + height))) * 180) / Math.PI
}

function lodFor(altitude: number, cameraHeight: number, mobile: boolean, layer: PatchLayer) {
  if (altitude > 34) return { zoom: 0, halfSpan: 0 }
  const budget = tileBudget(mobile, layer)
  const horizon = horizonDeg(cameraHeight)
  const need =
    layer === 'far'
      ? altitude < 2.2
        ? Math.max(horizon * 1.08, mobile ? 1.3 : 1.15)
        : Math.max(altitude * 0.92, mobile ? 1.6 : 1.4)
      : Math.max(mobile ? 0.22 : 0.16, Math.min(horizon * 0.55, altitude * (mobile ? 0.72 : 0.58)))
  let zoom = layer === 'far' ? (mobile ? 11 : 12) : mobile ? 14 : 15
  const minZoom = layer === 'far' ? 6 : 8
  while (zoom > minZoom) {
    const cover = (360 / 2 ** zoom) * budget * 0.92
    if (cover >= need * 2) break
    zoom -= 1
  }
  const cover = (360 / 2 ** zoom) * budget * 0.92
  return { zoom, halfSpan: Math.min(Math.max(need, cover * 0.46), cover / 2) }
}

function terrarium(pixels: Uint8ClampedArray, width: number, height: number, u: number, v: number) {
  const x = Math.min(width - 1, Math.max(0, u * (width - 1)))
  const y = Math.min(height - 1, Math.max(0, v * (height - 1)))
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const x1 = Math.min(width - 1, x0 + 1)
  const y1 = Math.min(height - 1, y0 + 1)
  const tx = x - x0
  const ty = y - y0
  const sample = (ix: number, iy: number) => {
    const i = (iy * width + ix) * 4
    return pixels[i] * 256 + pixels[i + 1] + pixels[i + 2] / 256 - 32768
  }
  const a = sample(x0, y0) * (1 - tx) + sample(x1, y0) * tx
  const b = sample(x0, y1) * (1 - tx) + sample(x1, y1) * tx
  return a * (1 - ty) + b * ty
}

function reliefRadius(meters: number) {
  if (meters <= 0) return GLOBE_RADIUS + Math.max(-0.018, meters / 180000)
  return GLOBE_RADIUS + Math.min(0.042, (meters / 1000) * 0.009)
}

async function loadRelief(
  name: 'namibia' | 'baltic',
  bounds: { west: number; south: number; east: number; north: number },
) {
  const image = new Image()
  image.src = assetUrl(`earth/relief-${name}.png`)
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Relief canvas failed')
  ctx.drawImage(image, 0, 0)
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data
  return { ...bounds, width: canvas.width, height: canvas.height, pixels } satisfies ReliefMap
}

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(url))
    image.src = url
  })
}

async function mapPool<T>(items: T[], limit: number, worker: (item: T) => Promise<void>) {
  let index = 0
  const run = async () => {
    while (index < items.length) {
      const current = items[index]
      index += 1
      await worker(current)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => run()))
}

export class DetailPatch {
  readonly mesh: Mesh
  readonly ready: Promise<void>
  private material: ShaderMaterial
  private texture: CanvasTexture | null = null
  private field: HeightField | null = null
  private relief: ReliefMap[] = []
  private state: PatchState | null = null
  private pending = ''
  private generation = 0
  private loading = false
  private pendingZoom = 0
  private pendingLon = 0
  private pendingLat = 0
  private pendingWest = 0
  private pendingEast = 0
  private mobile: boolean
  private anisotropy: number
  private layer: PatchLayer
  private lift: number
  credit = ''
  tilesReady = false
  covering = false
  debug = ''

  constructor(mobile: boolean, anisotropy = 1, layer: PatchLayer = 'near') {
    this.mobile = mobile
    this.anisotropy = Math.max(1, anisotropy)
    this.layer = layer
    this.lift = layer === 'far' ? 0.008 : PATCH_LIFT
    this.material = new ShaderMaterial({
      uniforms: {
        uMap: { value: null },
        uSun: { value: new Vector3(0.4, 0.6, 0.3) },
        uOpacity: { value: 0 },
        uEdge: { value: layer === 'near' ? 0.20 : 0.045 },
      },
      transparent: true,
      toneMapped: false,
      depthWrite: true,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      side: DoubleSide,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vWorld;
        void main() {
          vUv = uv;
          vNormal = normalize(mat3(modelMatrix) * normal);
          vec4 world = modelMatrix * vec4(position, 1.0);
          vWorld = world.xyz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform vec3 uSun;
        uniform float uOpacity;
        uniform float uEdge;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vWorld;
        void main() {
          vec3 day = texture2D(uMap, vUv).rgb;
          float edge = smoothstep(0.0, uEdge, vUv.x) * smoothstep(0.0, uEdge, vUv.y)
            * smoothstep(0.0, uEdge, 1.0 - vUv.x) * smoothstep(0.0, uEdge, 1.0 - vUv.y);
          vec3 n = normalize(vNormal);
          vec3 sun = normalize(uSun);
          float ndl = max(dot(n, sun), 0.0);
          float luma = dot(day, vec3(0.299, 0.587, 0.114));
          float yellow = clamp((day.r + day.g) * 0.5 - day.b, 0.0, 1.0);
          vec3 graded = mix(vec3(luma), day, 0.40);
          graded = mix(graded, vec3(luma) * vec3(1.03, 1.00, 0.94), yellow * 0.42);
          graded *= vec3(1.015, 0.998, 0.962);
          graded = pow(max(graded, vec3(0.0)), vec3(0.96));
          graded *= 0.92 + 0.14 * ndl;
          float peak = max(graded.r, max(graded.g, graded.b));
          graded *= 1.0 / (1.0 + max(0.0, peak - 0.88) * 1.8);
          vec3 view = normalize(cameraPosition - vWorld);
          float fresnel = pow(1.0 - max(dot(n, view), 0.0), 3.1);
          float water = smoothstep(0.22, 0.05, luma) * smoothstep(-0.01, 0.035, day.b - day.r + 0.01);
          vec3 ocean = mix(vec3(luma), day, 0.36) * vec3(0.82, 0.92, 1.00);
          ocean += vec3(0.05, 0.08, 0.10);
          float ripple = sin(vWorld.x * 92.0 + vWorld.z * 61.0) * sin(vWorld.y * 74.0 - vWorld.x * 48.0);
          ocean += ripple * 0.008;
          ocean = mix(ocean, vec3(0.20, 0.34, 0.42), 0.42);
          ocean += fresnel * vec3(0.06, 0.10, 0.14);
          ocean *= 0.92 + 0.14 * ndl;
          vec3 color = mix(graded, ocean, water);
          float dist = length(cameraPosition - vWorld);
          float haze = smoothstep(0.18, 2.6, dist);
          vec3 hazeColor = mix(vec3(0.58, 0.60, 0.62), vec3(0.70, 0.68, 0.62), 0.35);
          color = mix(color, hazeColor, haze * 0.38);
          gl_FragColor = vec4(color, uOpacity * edge);
        }
      `,
    })
    this.mesh = new Mesh(new BufferGeometry(), this.material)
    this.mesh.visible = false
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = layer === 'far' ? 1 : 2
    this.ready = this.loadReliefMaps()
  }

  setSun(sun: Vector3) {
    this.material.uniforms.uSun.value.copy(sun)
  }

  setField(field: HeightField) {
    this.field = field
  }

  contains(lon: number, lat: number) {
    if (!this.state) return false
    return lon >= this.state.west && lon <= this.state.east && lat >= this.state.south && lat <= this.state.north
  }

  radius(lon: number, lat: number) {
    const globe = this.field ? radiusAt(this.field, lon, lat) : GLOBE_RADIUS
    const flat = Math.max(globe, GLOBE_RADIUS - 0.02)
    for (const map of this.relief) {
      if (lon < map.west || lon > map.east || lat < map.south || lat > map.north) continue
      const u = (lon - map.west) / (map.east - map.west)
      const v = (map.north - lat) / (map.north - map.south)
      const local = reliefRadius(terrarium(map.pixels, map.width, map.height, u, v))
      const edge = Math.min(
        (lon - map.west) / (map.east - map.west),
        (map.east - lon) / (map.east - map.west),
        (lat - map.south) / (map.north - map.south),
        (map.north - lat) / (map.north - map.south),
      )
      const blend = smoothstep(0, 0.08, edge)
      return (flat * (1 - blend) + local * blend)
    }
    return Math.min(flat, GLOBE_RADIUS + 0.02)
  }

  update(lon: number, lat: number, altitude: number, cameraHeight = altitude) {
    const lod = lodFor(altitude, cameraHeight, this.mobile, this.layer)
    const zoom = lod.zoom
    const opacity = zoom === 0 ? 0 : smoothstep(34, 18, altitude)
    this.material.uniforms.uOpacity.value = opacity
    const covered = this.contains(lon, lat)
    const sharp = Boolean(this.state && this.state.zoom >= zoom - 1)
    this.covering = opacity > 0.82 && this.tilesReady && covered && sharp
    this.mesh.visible = opacity > 0.02 && Boolean(this.texture)
    if (zoom === 0) {
      this.credit = ''
      this.covering = false
      return
    }
    this.credit = EOX_CREDIT
    const span = lod.halfSpan
    const west = lon - span
    const east = lon + span
    const south = lat - span * 0.82
    const north = lat + span * 0.82
    const moved =
      !this.state ||
      this.state.zoom !== zoom ||
      Math.abs(this.state.east - this.state.west) < span * 1.5 ||
      Math.abs((this.state.west + this.state.east) / 2 - lon) > span * 0.28 ||
      Math.abs((this.state.south + this.state.north) / 2 - lat) > span * 0.22
    if (!moved) return
    if (this.loading && this.pendingZoom === zoom) {
      const pendingSpan = Math.max(0.001, (this.pendingEast - this.pendingWest) / 2)
      if (Math.abs(this.pendingLon - lon) < pendingSpan * 0.7 && Math.abs(this.pendingLat - lat) < pendingSpan * 0.55) {
        return
      }
    }
    const key = `${zoom}:${west.toFixed(3)}:${south.toFixed(3)}`
    if (key === this.pending) return
    this.pending = key
    this.pendingZoom = zoom
    this.pendingLon = lon
    this.pendingLat = lat
    this.pendingWest = west
    this.pendingEast = east
    this.loading = true
    const generation = ++this.generation
    if (!this.texture) this.tilesReady = false
    this.covering = opacity > 0.82 && this.tilesReady && covered
    void this.rebuild({ west, south, east, north, zoom }, generation).catch(() => {
      if (generation === this.generation) this.loading = false
    })
  }

  dispose() {
    this.mesh.geometry?.dispose()
    this.texture?.dispose()
    this.material.dispose()
  }

  private async loadReliefMaps() {
    const bounds = (await fetch(assetUrl('earth/relief.json')).then((response) => response.json())) as {
      namibia: { west: number; south: number; east: number; north: number }
      baltic: { west: number; south: number; east: number; north: number }
    }
    this.relief = await Promise.all([loadRelief('namibia', bounds.namibia), loadRelief('baltic', bounds.baltic)])
  }

  private async rebuild(next: PatchState, generation: number) {
    const a = tileOf(next.west, next.north, next.zoom)
    const b = tileOf(next.east, next.south, next.zoom)
    const x0 = Math.floor(a.x)
    const y0 = Math.floor(a.y)
    const cols = Math.max(1, Math.min(tileBudget(this.mobile, this.layer) + 2, Math.floor(b.x) - x0 + 1))
    const rows = Math.max(1, Math.min(tileBudget(this.mobile, this.layer) + 2, Math.floor(b.y) - y0 + 1))
    const canvas = document.createElement('canvas')
    canvas.width = cols * 256
    canvas.height = rows * 256
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      this.loading = false
      return
    }
    ctx.fillStyle = '#0a2230'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    const jobs: { col: number; row: number; url: string }[] = []
    const n = 2 ** next.zoom
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const x = ((x0 + col) % n + n) % n
        const y = y0 + row
        if (y < 0 || y >= n) continue
        jobs.push({
          col,
          row,
          url: `${EOX}/${next.zoom}/${y}/${x}.jpg`,
        })
      }
    }
    await mapPool(jobs, this.mobile ? 4 : 8, async (job) => {
      try {
        const image = await loadImage(job.url)
        if (generation !== this.generation) return
        ctx.drawImage(image, job.col * 256, job.row * 256)
      } catch {
        /* keep the ocean fill if a tile misses */
      }
    })
    if (generation !== this.generation) return
    this.loading = false

    const segments = this.mobile ? 56 : 96
    const positions: number[] = []
    const uvs: number[] = []
    const indices: number[] = []
    const point = new Vector3()
    for (let iy = 0; iy <= segments; iy += 1) {
      const v = iy / segments
      const lat = next.north + (next.south - next.north) * v
      for (let ix = 0; ix <= segments; ix += 1) {
        const u = ix / segments
        const lon = next.west + (next.east - next.west) * u
        lonLatToVector(lon, lat, this.radius(lon, lat) + this.lift, point)
        positions.push(point.x, point.y, point.z)
        const mx = ((lon + 180) / 360) * 2 ** next.zoom
        const my = mercatorY(lat) * 2 ** next.zoom
        uvs.push((mx - x0) / cols, 1 - (my - y0) / rows)
      }
    }
    for (let iy = 0; iy < segments; iy += 1) {
      for (let ix = 0; ix < segments; ix += 1) {
        const i = iy * (segments + 1) + ix
        indices.push(i, i + segments + 1, i + 1, i + 1, i + segments + 1, i + segments + 2)
      }
    }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
    geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    this.mesh.geometry.dispose()
    this.mesh.geometry = geometry

    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    texture.generateMipmaps = true
    texture.minFilter = LinearMipmapLinearFilter
    texture.magFilter = LinearFilter
    texture.anisotropy = this.anisotropy
    texture.needsUpdate = true
    this.texture?.dispose()
    this.texture = texture
    this.material.uniforms.uMap.value = texture
    this.state = next
    this.tilesReady = true
    this.mesh.visible = true
    this.debug = `${next.zoom}:${cols}x${rows}:${next.west.toFixed(2)},${next.east.toFixed(2)}`
  }
}

export const DETAIL_LIFT = PATCH_LIFT
