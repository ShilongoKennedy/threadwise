import { memo, useEffect, useRef } from "react";
import {
  ACESFilmicToneMapping,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Line,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from "three";
import { assetUrl } from "../assetUrl";
import { loadAtlas } from "../atlasBrowser";
import type { VehicleKind } from "../components/Vehicle";
import { eurKg } from "../format";
import type { CountryShape } from "../geo";
import { voyageStages, type RouteId, type Simulation } from "../model";
import {
  atmosphereMaterial,
  buildBorders,
  buildGlobe,
  buildRouteLine,
  cloudMaterial,
  earthMaterial,
  loadEarthTextures,
  loadHeightField,
  makeWaveTexture,
  radiusAt,
  type EarthTextures,
  type HeightField,
} from "./earthScene";
import { DETAIL_LIFT, DetailPatch } from "./detailPatch";
import { loadFleet, tickFleetFx, type Fleet } from "./fleet";
import { GLOBE_RADIUS, lonLatToVector, lerp, smoothstep, vectorToLonLat } from "./globeMath";
import {
  B2_WINDHOEK_WALVIS,
  buildLanePath,
  costProgress,
  sampleLane,
  storyProgress,
  vehicleAt,
  type LanePath,
} from "./lanePath";
import type { MissionOps } from "./ops";
import { buildRoadRibbon, roadMesh } from "./road";

interface Props {
  sim: Simulation;
  route: RouteId;
  voyage: number;
  onVoyage: (place: (t: number) => void) => void;
  onFallback: () => void;
  ops?: MissionOps;
}

const OPS_STOP: Record<MissionOps["nodes"][number]["id"], string> = {
  windhoek: "origin",
  walvis: "load",
  rotterdam: "hub",
  helsinki: "destination",
};

const OPS_GEO: Record<MissionOps["nodes"][number]["id"], { lon: number; lat: number }> = {
  windhoek: { lon: 17.0836, lat: -22.5597 },
  walvis: { lon: 14.5053, lat: -22.9575 },
  rotterdam: { lon: 4.4777, lat: 51.9244 },
  helsinki: { lon: 24.9384, lat: 60.1699 },
};

const SEAS = [
  { name: "Atlantic Ocean", lon: -18, lat: 8 },
  { name: "Bay of Biscay", lon: -4.5, lat: 45.2 },
  { name: "North Sea", lon: 3.2, lat: 56.2 },
  { name: "Baltic Sea", lon: 19.5, lat: 57.6 },
];

function runningCost(sim: Simulation, route: RouteId, t: number) {
  const stages = voyageStages(sim, route);
  let running = 0;
  for (let index = 0; index < stages.length; index += 1) {
    const start = index / stages.length;
    const local = Math.min(1, Math.max(0, (t - start) * stages.length));
    running += stages[index].perKg * local;
  }
  return running;
}

function stageLabel(stages: { label: string }[], t: number) {
  let active = stages[0]?.label ?? "";
  for (let index = 0; index < stages.length; index += 1) {
    const start = index / stages.length;
    const local = Math.min(1, Math.max(0, (t - start) * stages.length));
    if (local > 0) active = stages[index].label;
  }
  return active;
}

export const SpatialVoyage = memo(function SpatialVoyage({
  sim,
  route,
  voyage,
  onVoyage,
  onFallback,
  ops,
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const callout = useRef<HTMLDivElement>(null);
  const stack = useRef<HTMLOListElement>(null);
  const credit = useRef<HTMLParagraphElement>(null);
  const loadLabel = useRef<HTMLSpanElement>(null);
  const progress = useRef(voyage);
  const simRef = useRef(sim);
  const routeRef = useRef(route);
  const voyageRef = useRef(onVoyage);
  const fallbackRef = useRef(onFallback);
  const opsRef = useRef(ops);
  simRef.current = sim;
  routeRef.current = route;
  voyageRef.current = onVoyage;
  fallbackRef.current = onFallback;
  opsRef.current = ops;
  const laneKey = `${sim.inputs.origin}|${sim.inputs.destination}|${sim.inputs.haul}|${sim.inputs.hub}|${sim.inputs.lastMile}|${sim.inputs.product}|${route}`;

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    let dead = false;
    let frame = 0;
    let renderer: WebGLRenderer | null = null;
    const scene = new Scene();
    scene.background = new Color("#05080d");
    const camera = new PerspectiveCamera(mobileHint(), 1, 0.004, 900);
    function mobileHint() {
      return window.matchMedia("(max-width: 980px)").matches ? 42 : 36;
    }
    const mobile = window.matchMedia("(max-width: 980px)").matches;
    try {
      renderer = new WebGLRenderer({
        antialias: !mobile,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      fallbackRef.current();
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.6));
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    renderer.domElement.className = "spatial-canvas";
    renderer.domElement.setAttribute("aria-hidden", "true");
    node.appendChild(renderer.domElement);

    const sun = lonLatToVector(6, 16, 1).normalize();
    scene.add(new HemisphereLight("#e7eef4", "#243038", 1.15));
    const key = new DirectionalLight("#fff3e0", 2.4);
    key.position.copy(sun).multiplyScalar(240);
    scene.add(key);
    const wave = makeWaveTexture();
    const earth = new Group();
    scene.add(earth);

    let globe: ReturnType<typeof buildGlobe> | null = null;
    let earthMesh: Mesh | null = null;
    let backdrop: Mesh | null = null;
    let cloudMesh: Mesh | null = null;
    let atmosphere: Mesh | null = null;
    let borders: LineSegments | null = null;
    let field: HeightField | null = null;
    let path: LanePath | null = null;
    let fleet: Fleet | null = null;
    let detail: DetailPatch | null = null;
    let context: DetailPatch | null = null;
    let textures: EarthTextures | null = null;
    let routeLine: Line | null = null;
    let traveled: Line | null = null;
    let roadShoulder: Mesh | null = null;
    let roadAsphalt: Mesh | null = null;
    const vehicles = new Group();
    scene.add(vehicles);

    let cameraPlaced = false;
    const opsMarkers: Array<{ id: MissionOps["nodes"][number]["id"]; sphere: Mesh; beam: Mesh }> =
      [];
    let cardW = mobile ? 132 : 196;
    let cardH = 72;
    let stackW = 168;
    let stackH = 140;
    let hudStamp = "";
    let routeClose = false;
    const look = new Vector3();
    const camTarget = new Vector3();
    const up = new Vector3();
    const forward = new Vector3();
    const right = new Vector3();
    const basis = new Matrix4();
    const projected = new Vector3();
    const cargoPos = new Vector3();
    const aheadPos = new Vector3();
    const stages = voyageStages(sim, route);

    const setLoad = (label: string) => {
      if (loadLabel.current) loadLabel.current.textContent = label;
    };

    const resize = () => {
      if (!renderer || !node) return;
      const width = Math.max(1, node.clientWidth);
      const height = Math.max(1, node.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(node);

    const place = (t: number) => {
      progress.current = t;
    };
    voyageRef.current(place);

    const applyTextures = (next: EarthTextures) => {
      textures = next;
      if (!earthMesh || !cloudMesh) return;
      const material = earthMesh.material as ReturnType<typeof earthMaterial>;
      material.uniforms.uDay.value = next.day;
      material.uniforms.uNight.value = next.night;
      material.uniforms.uSpec.value = next.spec;
      material.uniforms.uDayFlip.value = next.day.flipY ? 0 : 1;
      material.uniforms.uNightFlip.value = next.night.flipY ? 0 : 1;
      material.uniforms.uSpecFlip.value = next.spec.flipY ? 0 : 1;
      if (backdrop) {
        const back = backdrop.material as ReturnType<typeof earthMaterial>;
        back.uniforms.uDay.value = next.day;
        back.uniforms.uNight.value = next.night;
        back.uniforms.uSpec.value = next.spec;
        back.uniforms.uDayFlip.value = next.day.flipY ? 0 : 1;
        back.uniforms.uNightFlip.value = next.night.flipY ? 0 : 1;
        back.uniforms.uSpecFlip.value = next.spec.flipY ? 0 : 1;
      }
      const clouds = cloudMesh.material as ReturnType<typeof cloudMaterial>;
      clouds.uniforms.uClouds.value = next.clouds;
      clouds.uniforms.uFlip.value = next.clouds.flipY ? 0 : 1;
      clouds.uniforms.uSun.value.copy(sun);
    };

    const surfacePoint = (lon: number, lat: number, lift: number, target: Vector3) => {
      const close = Boolean(detail?.covering || context?.covering);
      const sampled = detail?.covering
        ? detail.radius(lon, lat)
        : context?.covering
          ? context.radius(lon, lat)
          : field
            ? radiusAt(field, lon, lat)
            : GLOBE_RADIUS;
      const radius = close ? sampled + DETAIL_LIFT : sampled;
      return lonLatToVector(lon, lat, radius + lift, target);
    };

    const paintHud = (t: number, costT: number, screenX: number, screenY: number) => {
      const card = callout.current;
      const width = node.clientWidth;
      const height = node.clientHeight;
      if (card && path) {
        const day = t * simRef.current.doorToDoorDays[routeRef.current];
        const km = path.totalKm * t;
        const leg = card.querySelector("[data-leg]");
        const meta = card.querySelector("[data-meta]");
        const cost = card.querySelector("[data-cost]");
        if (leg) leg.textContent = stageLabel(stages, costT);
        if (meta)
          meta.textContent = `Day ${day.toFixed(1)} · ${Math.round(km).toLocaleString("en-IE")} km`;
        if (cost)
          cost.textContent = `${simRef.current.coldTarget} · ${eurKg(runningCost(simRef.current, routeRef.current, costT))}`;
        const stamp = `${leg?.textContent}|${meta?.textContent}|${cost?.textContent}`;
        if (stamp !== hudStamp) {
          hudStamp = stamp;
          cardW = card.offsetWidth || cardW;
          cardH = card.offsetHeight || cardH;
        }
        const preferLeft = screenX > width * 0.55;
        const rawLeft = preferLeft ? screenX - cardW - 28 : screenX + 28;
        const left = Math.min(width - cardW - 8, Math.max(8, rawLeft));
        const top = Math.min(height - cardH - 8, Math.max(8, screenY - cardH - 24));
        card.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`;
      }
      const list = stack.current;
      if (list) {
        const items = list.children;
        const runningNode = list.querySelector("[data-running]");
        const runningText = eurKg(runningCost(simRef.current, routeRef.current, costT));
        if (runningNode && runningNode.textContent !== runningText)
          runningNode.textContent = runningText;
        let through = 0;
        for (let index = 0; index < stages.length; index += 1) {
          const start = index / stages.length;
          const local = Math.min(1, Math.max(0, (costT - start) * stages.length));
          const item = items[index + 1] as HTMLElement | undefined;
          const fill = item?.querySelector("i");
          const amount = item?.querySelector("b");
          through += stages[index].perKg * local;
          if (item) item.classList.toggle("on", local > 0.02);
          if (fill) fill.style.transform = `scaleX(${local.toFixed(3)})`;
          if (amount) amount.textContent = eurKg(local > 0 ? through : 0);
        }
        stackW = list.offsetWidth || stackW;
        stackH = list.offsetHeight || stackH;
        list.style.transform = `translate3d(${Math.max(8, width - stackW - 18).toFixed(1)}px, 18px, 0)`;
      }

      const closeEnough = camera.position.length() < GLOBE_RADIUS + 150;
      const pins = [...node.querySelectorAll<HTMLElement>(".spatial-pin")];
      for (const pin of pins) {
        const lon = Number(pin.dataset.lon);
        const lat = Number(pin.dataset.lat);
        surfacePoint(lon, lat, 0.35, projected);
        const facing = projected
          .clone()
          .normalize()
          .dot(camera.position.clone().sub(projected).normalize());
        projected.project(camera);
        const visible = projected.z < 1 && facing > 0.12;
        const px = (projected.x * 0.5 + 0.5) * width;
        const py = (-projected.y * 0.5 + 0.5) * height;
        const place = pin.classList.contains("spatial-place");
        const onScreen =
          visible &&
          px > 10 &&
          py > 10 &&
          px < width - 10 &&
          py < height - 10 &&
          (!place || closeEnough);
        pin.style.opacity = onScreen ? "1" : "0";
        if (!onScreen) {
          pin.style.transform = "translate3d(-999px, -999px, 0)";
          continue;
        }
        const w = pin.offsetWidth || 78;
        const x = pin.dataset.side === "west" ? px - w - 4 : px + 8;
        const lift = pin.dataset.lift === "1" ? 16 : 0;
        pin.style.transform = `translate3d(${x.toFixed(1)}px, ${(py - 8 - lift).toFixed(1)}px, 0)`;
      }
    };

    const cameraFor = (t: number, kind: VehicleKind, cargo: Vector3, ahead: Vector3) => {
      const normal = cargo.clone().normalize();
      const back = ahead.clone().sub(cargo).normalize();
      if (back.lengthSq() < 0.001) back.copy(normal);
      const side = new Vector3().crossVectors(normal, back).normalize();
      if (t < 0.07) {
        const globeLook = lonLatToVector(4, 6, GLOBE_RADIUS);
        const position = globeLook
          .clone()
          .normalize()
          .multiplyScalar(GLOBE_RADIUS + 175);
        position.x += 28;
        return { position, lookAt: globeLook, up: new Vector3(0, 1, 0) };
      }

      const dive = smoothstep(0.07, 0.12, t);
      const follow = smoothstep(0.11, 0.145, t);
      const wide = mobile ? 1.42 : 1;
      let rise = 0.024;
      let trail = 0.054;
      let bank = 0.032;
      let lead = 0.01;
      let sky = 0.004;
      if (kind === "ship" || kind === "feeder") {
        rise = 0.078;
        trail = 0.168;
        bank = 0.092;
        lead = 0.012;
        sky = 0.01;
      } else if (kind === "air") {
        rise = 0.056;
        trail = 0.148;
        bank = 0.076;
        lead = 0.016;
        sky = 0.04;
      }
      if (t > 0.93) {
        rise *= 1.28;
        trail *= 1.18;
        bank *= 1.1;
        lead *= 2.6;
        sky *= 1.4;
      }
      rise *= wide;
      trail *= wide;
      bank *= wide;
      lead *= wide;

      const divePos = cargo
        .clone()
        .addScaledVector(normal, lerp(18, 7.4, dive))
        .addScaledVector(back, -lerp(10, 5.2, dive))
        .addScaledVector(side, lerp(4.2, 3.1, dive));
      const followPos = cargo
        .clone()
        .addScaledVector(normal, rise)
        .addScaledVector(back, -trail)
        .addScaledVector(side, bank);
      const position = divePos.lerp(followPos, follow);
      const lookAt = cargo.clone().addScaledVector(back, lead).addScaledVector(normal, sky);
      const view = lookAt.clone().sub(position).normalize();
      const cameraUp = normal.clone().addScaledVector(view, -normal.dot(view));
      if (cameraUp.lengthSq() < 0.05) cameraUp.copy(normal);
      else cameraUp.normalize();
      return { position, lookAt, up: cameraUp };
    };

    const tick = (now: number) => {
      if (dead || !renderer) return;
      frame = requestAnimationFrame(tick);
      if (earthMesh) {
        const material = earthMesh.material as ReturnType<typeof earthMaterial>;
        material.uniforms.uTime.value = now * 0.001;
      }
      if (backdrop) {
        const material = backdrop.material as ReturnType<typeof earthMaterial>;
        material.uniforms.uTime.value = now * 0.001;
      }
      if (cloudMesh) {
        const material = cloudMesh.material as ReturnType<typeof cloudMaterial>;
        material.uniforms.uTime.value = now * 0.001;
        cloudMesh.rotation.y = now * 0.000008;
      }
      if (!path || !fleet || !field) {
        renderer.render(scene, camera);
        return;
      }
      const scrollT = progress.current;
      const t = storyProgress(scrollT, path);
      const costT = costProgress(t, path, routeRef.current);
      const here = sampleLane(path, t);
      const ahead = sampleLane(path, Math.min(1, t + 0.012));
      const kind = vehicleAt(t, simRef.current, routeRef.current, path);
      const close = Boolean(detail?.covering || context?.covering);
      const lift =
        kind === "air"
          ? close
            ? 0.0036
            : 0.2
          : kind === "truck" || kind === "last"
            ? close
              ? 0.00035
              : 0.05
            : close
              ? 0.0004
              : 0.055;
      const hereLand = here;
      const aheadLand = ahead;
      surfacePoint(hereLand.lon, hereLand.lat, lift, cargoPos);
      surfacePoint(aheadLand.lon, aheadLand.lat, lift, aheadPos);

      fleet.ship.visible = kind === "ship";
      fleet.feeder.visible = kind === "feeder";
      fleet.plane.visible = kind === "air";
      fleet.truck.visible = kind === "truck";
      fleet.last.visible = kind === "last";
      fleet.wake.visible = kind === "ship" || kind === "feeder";
      fleet.contrail.visible = kind === "air";
      fleet.dust.visible = kind === "truck" || kind === "last";

      up.copy(cargoPos).normalize();
      forward.copy(aheadPos).sub(cargoPos);
      forward.addScaledVector(up, -forward.dot(up)).normalize();
      if (forward.lengthSq() < 0.001) forward.set(0, 0, 1);
      right.crossVectors(up, forward).normalize();
      forward.crossVectors(right, up).normalize();
      basis.makeBasis(right, up, forward);
      vehicles.quaternion.setFromRotationMatrix(basis);
      vehicles.position.copy(cargoPos);
      const bob =
        kind === "ship" || kind === "feeder"
          ? Math.sin(now * 0.0016) * (close ? 0.00008 : 0.015)
          : 0;
      vehicles.position.addScaledVector(up, bob);
      tickFleetFx(fleet, now);
      fleet.wake.scale.setScalar(kind === "feeder" ? 0.62 : 1);
      fleet.contrail.scale.setScalar(1);
      fleet.dust.scale.setScalar(1);

      const shot = cameraFor(scrollT, kind, cargoPos, aheadPos);
      const sway = Math.sin(now * 0.00028);
      const dolly = Math.cos(now * 0.00021);
      if (scrollT >= 0.145) {
        const normal = cargoPos.clone().normalize();
        const back = aheadPos.clone().sub(cargoPos).normalize();
        const side = new Vector3().crossVectors(normal, back).normalize();
        shot.position.addScaledVector(side, sway * (mobile ? 0.006 : 0.004));
        shot.position.addScaledVector(back, dolly * 0.003);
      }
      camTarget.copy(shot.position);
      look.copy(shot.lookAt);
      if (!cameraPlaced || camera.position.distanceTo(camTarget) > 2.4) {
        camera.position.copy(camTarget);
        camera.up.copy(shot.up);
        cameraPlaced = true;
      } else {
        camera.position.lerp(camTarget, 0.08);
        camera.up.lerp(shot.up, 0.08).normalize();
      }
      camera.lookAt(look);
      const floor = cargoPos.length() + (mobile ? 0.035 : 0.012);
      if (camera.position.length() < floor) camera.position.setLength(floor);

      const altitude = Math.max(0.02, camera.position.distanceTo(cargoPos));
      camera.near = altitude < 2 ? 0.003 : 0.02;
      camera.updateProjectionMatrix();
      if (cloudMesh) {
        const clouds = cloudMesh.material as ReturnType<typeof cloudMaterial>;
        clouds.uniforms.uFade.value = smoothstep(7, 18, altitude);
        cloudMesh.visible = clouds.uniforms.uFade.value > 0.02;
      }
      if (detail && context) {
        const focus = vectorToLonLat(cargoPos);
        const height = Math.max(0.03, camera.position.length() - cargoPos.length());
        context.update(focus.lon, focus.lat, Math.max(0.04, altitude), height);
        detail.update(focus.lon, focus.lat, Math.max(0.04, altitude), height);
        const cover = context.covering || detail.covering;
        if (earthMesh) earthMesh.visible = !context.covering;
        if (backdrop) backdrop.visible = context.covering;
        if (borders) borders.visible = !cover;
        if (atmosphere) atmosphere.visible = altitude > 4;
        const roadOn =
          cover &&
          hereLand.lon > 14.3 &&
          hereLand.lon < 17.3 &&
          hereLand.lat < -22.2 &&
          hereLand.lat > -23.2;
        if (roadShoulder) roadShoulder.visible = roadOn;
        if (roadAsphalt) roadAsphalt.visible = roadOn;
        if (cover !== routeClose && path && field && routeLine && traveled) {
          routeClose = cover;
          const radiusFor = cover
            ? (lon: number, lat: number) =>
                (detail?.covering ? detail.radius(lon, lat) : context!.radius(lon, lat)) +
                DETAIL_LIFT
            : undefined;
          routeLine.geometry.dispose();
          traveled.geometry.dispose();
          const next = buildRouteLine(path.points, field, cover ? 0.0016 : 0.08, radiusFor);
          routeLine.geometry = next;
          traveled.geometry = next.clone();
          (routeLine.material as LineBasicMaterial).opacity = cover ? 0.62 : 0.18;
          (traveled.material as LineBasicMaterial).opacity = cover ? 0.88 : 0.45;
        }
        node.dataset.alt = altitude.toFixed(2);
        node.dataset.patch = `${context.debug}|${detail.debug}`;
        const creditText = detail.credit || context.credit;
        if (credit.current && credit.current.textContent !== creditText) {
          credit.current.textContent = creditText;
          credit.current.title = creditText
            ? "EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2020)"
            : "";
          credit.current.hidden = !creditText;
        }
        node.dataset.detail = detail.covering && context.covering ? "true" : "false";
        node.dataset.zoom = detail.debug.split(":")[0] || context.debug.split(":")[0] || "";
      }

      if (traveled && path) {
        const count = path.points.length;
        traveled.geometry.setDrawRange(0, Math.max(2, Math.floor(count * t)));
      }

      const width = node.clientWidth;
      const viewH = node.clientHeight;
      const opsNow = opsRef.current;
      for (const marker of opsMarkers) {
        const op = opsNow?.nodes.find((item) => item.id === marker.id);
        const stop = marker.sphere.userData.stop as { lon: number; lat: number } | undefined;
        if (!op || !stop) {
          marker.sphere.visible = false;
          marker.beam.visible = false;
          continue;
        }
        const point = surfacePoint(stop.lon, stop.lat, 0.16, new Vector3());
        const color = op.risk === "elevated" ? "#d67b6b" : op.current ? "#e2a48d" : "#7fbfa4";
        marker.sphere.position.copy(point);
        marker.sphere.visible = true;
        (marker.sphere.material as MeshBasicMaterial).color.set(color);
        (marker.sphere.material as MeshBasicMaterial).opacity = op.current ? 0.98 : 0.72;
        marker.sphere.scale.setScalar(op.current ? 1.35 : 0.85);
        const height = Math.max(
          0.03,
          Math.min(0.7, (op.cargoMt / Math.max(1, opsNow?.volumeMt ?? 1)) * 0.55),
        );
        const normal = point.clone().normalize();
        marker.beam.position.copy(point).addScaledVector(normal, height / 2);
        marker.beam.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), normal);
        marker.beam.scale.y = height;
        marker.beam.visible = true;
        (marker.beam.material as MeshBasicMaterial).color.set(color);
      }

      const missionPins = [...node.querySelectorAll<HTMLElement>(".mission-pin")];
      for (const pin of missionPins) {
        const op = opsNow?.nodes.find((item) => item.id === pin.dataset.node);
        if (!op) continue;
        const lon = Number(pin.dataset.lon);
        const lat = Number(pin.dataset.lat);
        surfacePoint(lon, lat, 0.32, projected);
        const facing = projected
          .clone()
          .normalize()
          .dot(camera.position.clone().sub(projected).normalize());
        projected.project(camera);
        const visible = projected.z < 1 && facing > 0.05;
        const px = (projected.x * 0.5 + 0.5) * width;
        const py = (-projected.y * 0.5 + 0.5) * viewH;
        const onScreen = visible && px > 4 && py > 4 && px < width - 4 && py < viewH - 4;
        pin.style.opacity = onScreen ? "1" : "0";
        pin.style.pointerEvents = onScreen ? "auto" : "none";
        if (!onScreen) {
          pin.style.transform = "translate3d(-999px, -999px, 0)";
          continue;
        }
        pin.classList.toggle("is-current", op.current);
        pin.classList.toggle("is-risk", op.risk === "elevated");
        pin.classList.toggle("is-selected", opsNow?.selected === op.id);
        const label = pin.querySelector("strong");
        if (label)
          label.textContent = `${op.cargoMt > 0 ? `${Math.round(op.cargoMt)} MT` : op.status}`;
        pin.style.transform = `translate3d(${(px + 8).toFixed(1)}px, ${(py - 22).toFixed(1)}px, 0)`;
      }

      projected.copy(cargoPos).project(camera);
      paintHud(t, costT, (projected.x * 0.5 + 0.5) * width, (-projected.y * 0.5 + 0.5) * viewH);
      node.dataset.phase =
        scrollT < 0.07 ? "globe" : scrollT < 0.26 ? "namibia" : scrollT < 0.8 ? "ocean" : "arrival";
      node.dataset.lon = hereLand.lon.toFixed(3);
      node.dataset.lat = hereLand.lat.toFixed(3);
      renderer.render(scene, camera);
    };
    frame = requestAnimationFrame(tick);

    const boot = async () => {
      try {
        setLoad("Chart");
        await loadAtlas();
        if (dead) return;
        setLoad("Relief");
        field = await loadHeightField();
        if (dead || !renderer) return;
        const textureDetail = mobile ? "lite" : "full";
        const loaded = await loadEarthTextures(renderer, textureDetail, setLoad);
        if (dead) return;
        textures = loaded.base;
        setLoad("Globe");
        const anisotropy = renderer.capabilities.getMaxAnisotropy();
        context = new DetailPatch(mobile, anisotropy, "far");
        detail = new DetailPatch(mobile, anisotropy, "near");
        context.setField(field);
        detail.setField(field);
        context.setSun(sun);
        detail.setSun(sun);
        scene.add(context.mesh, detail.mesh);
        globe = buildGlobe(field, mobile ? 160 : 256);
        earthMesh = new Mesh(globe, earthMaterial(textures, sun, wave));
        earth.add(earthMesh);
        backdrop = new Mesh(
          new SphereGeometry(GLOBE_RADIUS - 0.03, mobile ? 96 : 160, mobile ? 60 : 96),
          earthMaterial(textures, sun, wave),
        );
        backdrop.visible = false;
        earth.add(backdrop);
        cloudMesh = new Mesh(
          new SphereGeometry(GLOBE_RADIUS + 1.15, mobile ? 64 : 96, mobile ? 40 : 64),
          cloudMaterial(textures.clouds),
        );
        earth.add(cloudMesh);
        atmosphere = new Mesh(
          new SphereGeometry(GLOBE_RADIUS + 3.4, 64, 40),
          atmosphereMaterial(sun),
        );
        earth.add(atmosphere);

        setLoad("Borders");
        const countries = (await fetch(assetUrl("atlas/countries.json")).then((response) =>
          response.json(),
        )) as CountryShape[];
        if (dead) return;
        borders = new LineSegments(
          buildBorders(countries, field),
          new LineBasicMaterial({ color: "#f3eee4", transparent: true, opacity: 0.32 }),
        );
        earth.add(borders);

        setLoad("Lane");
        path = buildLanePath(simRef.current, routeRef.current);
        const routeGeo = buildRouteLine(path.points, field, 0.08);
        routeLine = new Line(
          routeGeo,
          new LineBasicMaterial({ color: "#d7e4ea", transparent: true, opacity: 0.18 }),
        );
        traveled = new Line(
          routeGeo.clone(),
          new LineBasicMaterial({ color: "#e2a48d", transparent: true, opacity: 0.45 }),
        );
        scene.add(routeLine, traveled);
        const radiusForRoad = (lon: number, lat: number) =>
          (detail?.radius(lon, lat) ?? context?.radius(lon, lat) ?? radiusAt(field!, lon, lat)) +
          DETAIL_LIFT;
        roadShoulder = roadMesh(
          buildRoadRibbon(B2_WINDHOEK_WALVIS, radiusForRoad, 0.00042, 0.00055),
          "#c4b39a",
          0.55,
        );
        roadAsphalt = roadMesh(
          buildRoadRibbon(B2_WINDHOEK_WALVIS, radiusForRoad, 0.00022, 0.00072),
          "#3a3834",
          0.92,
        );
        roadShoulder.renderOrder = 2;
        roadAsphalt.renderOrder = 3;
        roadShoulder.visible = false;
        roadAsphalt.visible = false;
        scene.add(roadShoulder, roadAsphalt);

        setLoad("Fleet");
        fleet = await loadFleet();
        if (dead) return;
        vehicles.add(
          fleet.ship,
          fleet.feeder,
          fleet.plane,
          fleet.truck,
          fleet.last,
          fleet.wake,
          fleet.contrail,
          fleet.dust,
        );

        const pins = node.querySelector(".spatial-pins");
        if (pins) {
          pins.innerHTML = "";
          const addPin = (name: string, lon: number, lat: number, kind: string) => {
            const pin = document.createElement("span");
            pin.className = `spatial-pin spatial-${kind}`;
            pin.dataset.lon = String(lon);
            pin.dataset.lat = String(lat);
            pin.textContent = name;
            pins.appendChild(pin);
            return pin;
          };
          for (const stop of path.stops) {
            if (stop.id === "hub" && routeRef.current === "direct" && !simRef.current.workbook)
              continue;
            if (
              stop.id === "city" &&
              stop.name === path.stops.find((item) => item.id === "destination")?.name
            )
              continue;
            addPin(stop.name, stop.lon, stop.lat, "place");
            const pin = pins.lastElementChild as HTMLElement | null;
            if (pin) {
              pin.dataset.side = stop.id === "load" || stop.lon < 16 ? "west" : "east";
              if (stop.id === "city") pin.dataset.lift = "1";
            }
          }
          for (const sea of SEAS) addPin(sea.name, sea.lon, sea.lat, "sea");
        }

        const opsGroup = new Group();
        scene.add(opsGroup);
        for (const nodeId of Object.keys(OPS_STOP) as Array<keyof typeof OPS_STOP>) {
          const stop = path.stops.find((item) => item.id === OPS_STOP[nodeId]);
          if (!stop) continue;
          const sphere = new Mesh(
            new SphereGeometry(0.32, 18, 18),
            new MeshBasicMaterial({ color: "#e2a48d", transparent: true, opacity: 0.88 }),
          );
          const beam = new Mesh(
            new CylinderGeometry(0.055, 0.055, 1, 8),
            new MeshBasicMaterial({ color: "#e2a48d", transparent: true, opacity: 0.42 }),
          );
          sphere.renderOrder = 9;
          beam.renderOrder = 8;
          sphere.userData.stop = stop;
          beam.userData.stop = stop;
          opsGroup.add(sphere, beam);
          opsMarkers.push({ id: nodeId, sphere, beam });
        }

        const locator = node.querySelector<HTMLCanvasElement>(".spatial-locator");
        if (locator && field) {
          const ctx = locator.getContext("2d");
          if (ctx) {
            locator.width = 168;
            locator.height = 96;
            const preview = new Image();
            preview.src = assetUrl("earth/day-locator.webp");
            void preview
              .decode()
              .then(() => {
                ctx.drawImage(preview, 0, 0, 168, 96);
                ctx.strokeStyle = "rgba(226, 164, 141, 0.95)";
                ctx.lineWidth = 1.4;
                ctx.beginPath();
                path?.points.forEach((point, index) => {
                  const x = ((point.lon + 180) / 360) * 168;
                  const y = ((90 - point.lat) / 180) * 96;
                  if (index === 0) ctx.moveTo(x, y);
                  else ctx.lineTo(x, y);
                });
                ctx.stroke();
              })
              .catch(() => undefined);
            ctx.strokeStyle = "rgba(226, 164, 141, 0.95)";
          }
        }

        node.dataset.ready = "true";
        node.classList.add("is-ready");
        place(progress.current);
        setLoad("Detail");
        void Promise.all([detail.ready, context?.ready])
          .then(() => {
            if (dead || !roadShoulder || !roadAsphalt) return;
            const radiusForRoad = (lon: number, lat: number) =>
              (detail?.radius(lon, lat) ??
                context?.radius(lon, lat) ??
                radiusAt(field!, lon, lat)) + DETAIL_LIFT;
            roadShoulder.geometry.dispose();
            roadAsphalt.geometry.dispose();
            roadShoulder.geometry = buildRoadRibbon(
              B2_WINDHOEK_WALVIS,
              radiusForRoad,
              0.00042,
              0.00055,
            );
            roadAsphalt.geometry = buildRoadRibbon(
              B2_WINDHOEK_WALVIS,
              radiusForRoad,
              0.00022,
              0.00072,
            );
          })
          .catch(() => undefined);
        loaded
          .upgrade()
          .then((hi) => {
            if (!dead) applyTextures(hi);
          })
          .catch(() => undefined);
      } catch {
        if (!dead) fallbackRef.current();
      }
    };
    void boot();

    return () => {
      dead = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      globe?.dispose();
      detail?.dispose();
      context?.dispose();
      wave.dispose();
      renderer?.dispose();
      renderer?.domElement.remove();
      void routeLine;
      void traveled;
      void textures;
      void BufferGeometry;
      void Line;
    };
  }, [laneKey]);

  const stages = voyageStages(sim, route);

  return (
    <section
      className="hero-map cinema spatial-map"
      aria-label="Spatial voyage of the landed-cost lane"
      data-voyage="spatial"
    >
      <div className="map-stage spatial-stage" ref={host}>
        <div className="globe-load" aria-live="polite">
          <i />
          <p>Lighting the lane</p>
          <span ref={loadLabel}>Chart</span>
        </div>
        <div className="spatial-pins" aria-hidden="true" />
        <div className="mission-pins" aria-label="Operational chain nodes">
          {ops?.nodes.map((node) => (
            <button
              key={node.id}
              type="button"
              className={`mission-pin ${node.current ? "is-current" : ""} ${node.risk === "elevated" ? "is-risk" : ""} ${ops.selected === node.id ? "is-selected" : ""}`}
              data-node={node.id}
              data-lon={OPS_GEO[node.id].lon}
              data-lat={OPS_GEO[node.id].lat}
              onClick={() => ops.onSelect?.(node.id)}
            >
              <span>{node.id}</span>
              <strong>{node.cargoMt > 0 ? `${Math.round(node.cargoMt)} MT` : node.status}</strong>
            </button>
          ))}
        </div>
        <canvas className="spatial-locator" aria-hidden="true" />
        <p ref={credit} className="spatial-credit" hidden />
        <div ref={callout} className="voyage-callout spatial-callout" data-side="right">
          <strong data-leg>Farm or plant</strong>
          <span data-meta>Day 0.0 · 0 km</span>
          <span data-cost>
            {sim.coldTarget} · {eurKg(0)}
          </span>
        </div>
        <ol ref={stack} className="spatial-stack" aria-hidden="true">
          <li className="spatial-stack-head">
            Landed cost <b data-running>{eurKg(0)}</b>
          </li>
          {stages.map((stage) => (
            <li key={stage.id}>
              <i />
              <span>{stage.label}</span>
              <b>{eurKg(0)}</b>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
});
