import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  NoColorSpace,
  RepeatWrapping,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  Vector3,
  WebGLRenderer,
} from 'three'
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js'
import { assetUrl } from '../assetUrl'
import type { CountryShape } from '../geo'
import { GLOBE_RADIUS, lonLatToVector, sampleEquirect, surfaceRadius } from './globeMath'

export interface HeightField {
  pixels: Uint8ClampedArray
  width: number
  height: number
}

export interface EarthTextures {
  day: Texture
  night: Texture
  spec: Texture
  clouds: Texture
}

function textureFlip(texture: Texture) {
  return texture.flipY ? 0 : 1
}

function prepareTexture(texture: Texture, srgb: boolean) {
  texture.colorSpace = srgb ? SRGBColorSpace : NoColorSpace
  texture.anisotropy = 8
  texture.needsUpdate = true
  return texture
}

export async function loadHeightField(): Promise<HeightField> {
  const image = new Image()
  image.src = assetUrl('earth/height-cpu.webp')
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Height canvas failed')
  ctx.drawImage(image, 0, 0)
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data
  return { pixels, width: canvas.width, height: canvas.height }
}

export function heightAt(field: HeightField, lon: number, lat: number) {
  return sampleEquirect(field.pixels, field.width, field.height, lon, lat)
}

export function radiusAt(field: HeightField, lon: number, lat: number) {
  return surfaceRadius(heightAt(field, lon, lat))
}

export function landPoint(field: HeightField, lon: number, lat: number) {
  if (heightAt(field, lon, lat) >= 128 / 255) return { lon, lat }
  for (let step = 1; step <= 12; step += 1) {
    for (let ix = -step; ix <= step; ix += 1) {
      for (let iy = -step; iy <= step; iy += 1) {
        if (Math.max(Math.abs(ix), Math.abs(iy)) !== step) continue
        const nextLon = lon + ix * 0.012
        const nextLat = lat + iy * 0.012
        if (heightAt(field, nextLon, nextLat) >= 128 / 255) return { lon: nextLon, lat: nextLat }
      }
    }
  }
  return { lon, lat }
}

function makeWaveNormal() {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Wave canvas failed')
  const image = ctx.createImageData(size, size)
  const height = (x: number, y: number) =>
    Math.sin(x * 0.11 + y * 0.04) * 0.55 +
    Math.sin(x * 0.27 - y * 0.19) * 0.28 +
    Math.cos(x * 0.07 + y * 0.23) * 0.34
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = height(x + 1, y) - height(x - 1, y)
      const dy = height(x, y + 1) - height(x, y - 1)
      const i = (y * size + x) * 4
      image.data[i] = Math.round(128 + dx * 42)
      image.data[i + 1] = Math.round(128 + dy * 42)
      image.data[i + 2] = 255
      image.data[i + 3] = 255
    }
  }
  ctx.putImageData(image, 0, 0)
  const texture = new CanvasTexture(canvas)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.colorSpace = NoColorSpace
  return texture
}

export function earthMaterial(textures: EarthTextures, sun: Vector3, wave: Texture) {
  return new ShaderMaterial({
    uniforms: {
      uDay: { value: textures.day },
      uNight: { value: textures.night },
      uSpec: { value: textures.spec },
      uWave: { value: wave },
      uSun: { value: sun },
      uTime: { value: 0 },
      uDayFlip: { value: textureFlip(textures.day) },
      uNightFlip: { value: textureFlip(textures.night) },
      uSpecFlip: { value: textureFlip(textures.spec) },
    },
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
      uniform sampler2D uDay;
      uniform sampler2D uNight;
      uniform sampler2D uSpec;
      uniform sampler2D uWave;
      uniform vec3 uSun;
      uniform float uTime;
      uniform float uDayFlip;
      uniform float uNightFlip;
      uniform float uSpecFlip;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vWorld;

      vec2 mapUv(vec2 uv, float flip) {
        return vec2(uv.x, mix(uv.y, 1.0 - uv.y, flip));
      }

      void main() {
        vec2 dayUv = mapUv(vUv, uDayFlip);
        vec2 nightUv = mapUv(vUv, uNightFlip);
        vec2 specUv = mapUv(vUv, uSpecFlip);
        vec3 day = texture2D(uDay, dayUv).rgb;
        vec3 night = texture2D(uNight, nightUv).rgb;
        float specMask = texture2D(uSpec, specUv).r;
        float ocean = smoothstep(0.35, 0.72, specMask);

        vec3 n = normalize(vNormal);
        vec2 waveUv = vUv * vec2(48.0, 24.0) + vec2(uTime * 0.012, uTime * 0.007);
        vec3 wave = texture2D(uWave, waveUv).xyz * 2.0 - 1.0;
        n = normalize(n + vec3(wave.x, wave.y, wave.x * 0.35) * ocean * 0.28);

        vec3 sun = normalize(uSun);
        float ndl = dot(n, sun);
        float light = smoothstep(-0.12, 0.28, ndl);
        vec3 lit = day * (0.045 + 0.955 * max(ndl, 0.0));
        vec3 dark = night * vec3(1.15, 1.05, 0.82) * 1.35 + day * 0.035;
        vec3 color = mix(dark, lit, light);

        vec3 view = normalize(cameraPosition - vWorld);
        vec3 halfV = normalize(sun + view);
        float spec = pow(max(dot(n, halfV), 0.0), 90.0) * ocean * light;
        float fresnel = pow(1.0 - max(dot(n, view), 0.0), 3.0);
        color += spec * vec3(0.86, 0.93, 1.0) * 0.85;
        color += fresnel * ocean * vec3(0.12, 0.22, 0.32) * light;

        color = color / (color + vec3(0.85));
        color = pow(color, vec3(0.92));
        gl_FragColor = vec4(color, 1.0);
      }
    `,
  })
}

export function cloudMaterial(clouds: Texture) {
  return new ShaderMaterial({
    uniforms: {
      uClouds: { value: clouds },
      uSun: { value: new Vector3(0.4, 0.5, 0.3) },
      uFlip: { value: textureFlip(clouds) },
      uTime: { value: 0 },
      uFade: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      void main() {
        vUv = uv;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uClouds;
      uniform vec3 uSun;
      uniform float uFlip;
      uniform float uTime;
      uniform float uFade;
      varying vec2 vUv;
      varying vec3 vNormal;
      void main() {
        vec2 uv = vec2(fract(vUv.x + uTime * 0.004), mix(vUv.y, 1.0 - vUv.y, uFlip));
        float density = texture2D(uClouds, uv).a;
        density = smoothstep(0.18, 0.78, density);
        float light = 0.42 + 0.58 * max(dot(normalize(vNormal), normalize(uSun)), 0.0);
        gl_FragColor = vec4(vec3(light), density * 0.62 * uFade);
      }
    `,
  })
}

export function atmosphereMaterial(sun: Vector3) {
  return new ShaderMaterial({
    uniforms: {
      uSun: { value: sun },
      uColor: { value: new Color('#7eb6ff') },
    },
    transparent: true,
    depthWrite: false,
    side: BackSide,
    blending: AdditiveBlending,
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vWorld;
      void main() {
        vNormal = normalize(mat3(modelMatrix) * normal);
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      uniform vec3 uSun;
      uniform vec3 uColor;
      varying vec3 vNormal;
      varying vec3 vWorld;
      void main() {
        vec3 view = normalize(cameraPosition - vWorld);
        float rim = pow(1.0 - abs(dot(normalize(vNormal), view)), 2.4);
        float sun = 0.45 + 0.55 * max(dot(normalize(vNormal), normalize(uSun)), 0.0);
        gl_FragColor = vec4(uColor, rim * sun * 0.85);
      }
    `,
  })
}

export function buildGlobe(field: HeightField, segments: number) {
  const geometry = new SphereGeometry(GLOBE_RADIUS, segments, Math.round(segments * 0.62))
  const position = geometry.attributes.position
  const uv = geometry.attributes.uv
  const vertex = new Vector3()
  for (let i = 0; i < position.count; i += 1) {
    const u = uv.getX(i)
    const v = uv.getY(i)
    const lon = u * 360 - 180
    const lat = v * 180 - 90
    const radius = radiusAt(field, lon, lat)
    vertex.fromBufferAttribute(position, i).normalize().multiplyScalar(radius)
    position.setXYZ(i, vertex.x, vertex.y, vertex.z)
  }
  position.needsUpdate = true
  geometry.computeVertexNormals()
  return geometry
}

export function buildBorders(countries: CountryShape[], field: HeightField) {
  const positions: number[] = []
  const point = new Vector3()
  for (const country of countries) {
    for (const ring of country.r) {
      if (ring.length < 2) continue
      for (let i = 1; i < ring.length; i += 1) {
        const a = ring[i - 1]
        const b = ring[i]
        const span = Math.hypot(b[0] - a[0], b[1] - a[1])
        const steps = Math.max(1, Math.ceil(span / 1.4))
        for (let s = 0; s < steps; s += 1) {
          const t0 = s / steps
          const t1 = (s + 1) / steps
          const lon0 = a[0] + (b[0] - a[0]) * t0
          const lat0 = a[1] + (b[1] - a[1]) * t0
          const lon1 = a[0] + (b[0] - a[0]) * t1
          const lat1 = a[1] + (b[1] - a[1]) * t1
          lonLatToVector(lon0, lat0, radiusAt(field, lon0, lat0) + 0.08, point)
          positions.push(point.x, point.y, point.z)
          lonLatToVector(lon1, lat1, radiusAt(field, lon1, lat1) + 0.08, point)
          positions.push(point.x, point.y, point.z)
        }
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  return geometry
}

export function buildRouteLine(
  points: { lon: number; lat: number }[],
  field: HeightField,
  lift: number,
  radiusFor?: (lon: number, lat: number) => number,
) {
  const positions: number[] = []
  const point = new Vector3()
  for (const item of points) {
    const radius = radiusFor ? radiusFor(item.lon, item.lat) : radiusAt(field, item.lon, item.lat)
    lonLatToVector(item.lon, item.lat, radius + lift, point)
    positions.push(point.x, point.y, point.z)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  return geometry
}

export async function loadEarthTextures(
  renderer: WebGLRenderer,
  detail: 'full' | 'lite',
  onProgress: (label: string) => void,
): Promise<{ base: EarthTextures; upgrade: () => Promise<EarthTextures> }> {
  const ktx2 = new KTX2Loader().setTranscoderPath(assetUrl('basis/')).detectSupport(renderer)
  const load = async (name: string, srgb: boolean) => {
    const texture = await ktx2.loadAsync(assetUrl(`earth/${name}.ktx2`))
    return prepareTexture(texture, srgb)
  }
  onProgress('Day map')
  const day = await load('day-2k', true)
  onProgress('Night lights')
  const night = await load('night-2k', true)
  onProgress('Ocean')
  const spec = await load('spec-2k', false)
  onProgress('Clouds')
  const clouds = await load('clouds-2k', true)
  const base = { day, night, spec, clouds }
  const upgrade = async () => {
    if (detail === 'lite') {
      const [nightHi, cloudHi] = await Promise.all([load('night-4k', true), load('clouds-4k', true)])
      return { day, night: nightHi, spec, clouds: cloudHi }
    }
    const [dayHi, nightHi, specHi, cloudHi] = await Promise.all([
      load('day-8k', true),
      load('night-4k', true),
      load('spec-4k', false),
      load('clouds-4k', true),
    ])
    return { day: dayHi, night: nightHi, spec: specHi, clouds: cloudHi }
  }
  return { base, upgrade }
}

export function makeWaveTexture() {
  return makeWaveNormal()
}
