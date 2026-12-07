import * as THREE from 'three';
import { PlanetId } from '../astronomy/planetsData';
import { SeededNoise3D, clamp01, mix, smoothstep } from './noise';

export interface PlanetTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  cloudsMap?: THREE.CanvasTexture;
  nightMap?: THREE.CanvasTexture;
  dispose: () => void;
}

interface Crater {
  x: number;
  y: number;
  z: number;
  radius: number;
  depth: number;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D, ImageData] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  return [canvas, ctx, img];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  img: ImageData,
  isColor: boolean
): THREE.CanvasTexture {
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function generateCraters(seed: number, count: number, minR: number, maxR: number): Crater[] {
  const craters: Crater[] = [];
  let s = seed >>> 0;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    const u = rand() * 2 - 1;
    const theta = rand() * Math.PI * 2;
    const rad = Math.sqrt(1 - u * u);
    const radius = minR + Math.pow(rand(), 2.2) * (maxR - minR);
    craters.push({
      x: rad * Math.cos(theta),
      y: u,
      z: rad * Math.sin(theta),
      radius,
      depth: 0.45 + rand() * 0.55,
    });
  }
  return craters;
}

function generateEarthTextures(): PlanetTextureSet {
  const w = 1024;
  const h = 512;
  const noise = new SeededNoise3D(4219);
  const detail = new SeededNoise3D(8821);
  const cloudNoise = new SeededNoise3D(3107);

  const [cMap, ctxMap, imgMap] = makeCanvas(w, h);
  const [cBump, ctxBump, imgBump] = makeCanvas(w, h);
  const [cRough, ctxRough, imgRough] = makeCanvas(w, h);
  const [cCloud, ctxCloud, imgCloud] = makeCanvas(w, h);
  const [cNight, ctxNight, imgNight] = makeCanvas(w, h);

  const dMap = imgMap.data;
  const dBump = imgBump.data;
  const dRough = imgRough.data;
  const dCloud = imgCloud.data;
  const dNight = imgNight.data;

  for (let y = 0; y < h; y++) {
    const v = (y + 0.5) / h;
    const phi = v * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    const absLat = Math.abs(cosPhi);

    for (let x = 0; x < w; x++) {
      const u = x / w;
      const theta = u * Math.PI * 2;
      const nx = sinPhi * Math.cos(theta);
      const ny = cosPhi;
      const nz = sinPhi * Math.sin(theta);

      // Domain-warped continental elevation
      const wx = noise.fbm(nx * 1.4, ny * 1.4, nz * 1.4, 3) * 0.45;
      const wy = noise.fbm(nx * 1.4 + 4.1, ny * 1.4 + 1.3, nz * 1.4, 3) * 0.45;
      const wz = noise.fbm(nx * 1.4, ny * 1.4 + 6.2, nz * 1.4 + 2.7, 3) * 0.45;

      const cont = noise.fbm((nx + wx) * 1.65, (ny + wy) * 1.65, (nz + wz) * 1.65, 5);
      const ridges = detail.ridged(nx * 5.2, ny * 5.2, nz * 5.2, 4);
      const moisture = detail.fbm(nx * 2.6 + 9.2, ny * 2.6, nz * 2.6 - 3.4, 4);

      const seaLevel = 0.03;
      const idx = (y * w + x) * 4;

      const polarIce = smoothstep(0.84, 0.94, absLat + cont * 0.12);

      let r = 0;
      let g = 0;
      let b = 0;
      let bump = 0.2;
      let rough = 0.22;
      let city = 0;

      if (polarIce > 0.55) {
        // Polar ice caps
        r = mix(215, 242, polarIce);
        g = mix(226, 246, polarIce);
        b = mix(236, 252, polarIce);
        bump = 0.52;
        rough = 0.72;
      } else if (cont < seaLevel) {
        // Deep & coastal ocean
        const depth = clamp01((seaLevel - cont) / 0.42);
        const shelf = 1.0 - smoothstep(0.0, 0.16, depth);
        r = mix(8, 22, shelf);
        g = mix(28, 92, shelf);
        b = mix(72, 138, shelf);
        // Subtle bathymetric variation
        const bathy = (1 - depth) * 16;
        r += bathy * 0.3;
        g += bathy * 0.7;
        b += bathy;
        bump = 0.18;
        rough = 0.19; // Specular sunlit oceans!
      } else {
        // Continents: lush forests, arid desert belts, alpine mountains
        const elev = clamp01((cont - seaLevel) / 0.48);
        const mtn = smoothstep(0.45, 0.85, elev * 0.75 + ridges * 0.55);
        const desertBelt = smoothstep(0.18, 0.42, absLat) * (1 - smoothstep(0.42, 0.65, absLat));
        const aridity = clamp01(desertBelt * 0.85 - moisture * 0.75 + 0.18);

        // Forest green
        let lr = mix(34, 72, clamp01(moisture + 0.5));
        let lg = mix(84, 118, clamp01(moisture + 0.4));
        let lb = mix(42, 54, clamp01(moisture + 0.3));

        // Blend desert ochre/sand
        lr = mix(lr, 186, aridity);
        lg = mix(lg, 156, aridity);
        lb = mix(lb, 108, aridity);

        // High-latitude boreal/tundra
        const tundra = smoothstep(0.62, 0.84, absLat);
        lr = mix(lr, 118, tundra * 0.7);
        lg = mix(lg, 128, tundra * 0.7);
        lb = mix(lb, 114, tundra * 0.7);

        // Mountain rock & snow peaks
        const snow = smoothstep(0.72, 0.92, mtn);
        lr = mix(lr, 115, mtn * 0.65);
        lg = mix(lg, 108, mtn * 0.65);
        lb = mix(lb, 100, mtn * 0.65);

        r = mix(lr, 238, snow);
        g = mix(lg, 241, snow);
        b = mix(lb, 246, snow);

        bump = 0.35 + elev * 0.4 + mtn * 0.25;
        rough = 0.86;

        // Rich warm metropolitan city light clusters & coastal corridors
        const coastal = 1.0 - smoothstep(0.0, 0.28, elev);
        const habitableLat = 1.0 - smoothstep(0.58, 0.86, absLat);
        const urbanCluster = detail.fbm(nx * 10.5, ny * 10.5, nz * 10.5, 3);
        const metroHubs = detail.noise(nx * 36.0, ny * 36.0, nz * 36.0);
        const highwayWeb = detail.ridged(nx * 24.0, ny * 24.0, nz * 24.0, 2);
        if (habitableLat > 0.14 && urbanCluster > 0.04) {
          const clusterStrength = clamp01((urbanCluster - 0.04) * 3.8);
          const spark = smoothstep(0.04, 0.42, metroHubs) * 0.95 + smoothstep(0.7, 0.94, highwayWeb) * 0.55;
          city = clamp01(clusterStrength * spark * (0.55 + coastal * 0.95) * habitableLat * 1.45);
        }
      }

      dMap[idx] = clamp01(r / 255) * 255;
      dMap[idx + 1] = clamp01(g / 255) * 255;
      dMap[idx + 2] = clamp01(b / 255) * 255;
      dMap[idx + 3] = 255;

      const bVal = Math.round(clamp01(bump) * 255);
      dBump[idx] = bVal;
      dBump[idx + 1] = bVal;
      dBump[idx + 2] = bVal;
      dBump[idx + 3] = 255;

      const rVal = Math.round(clamp01(rough) * 255);
      dRough[idx] = rVal;
      dRough[idx + 1] = rVal;
      dRough[idx + 2] = rVal;
      dRough[idx + 3] = 255;

      // Night city lights (warm amber/gold)
      dNight[idx] = Math.round(clamp01(city * 1.15) * 255);
      dNight[idx + 1] = Math.round(clamp01(city * 0.82) * 255);
      dNight[idx + 2] = Math.round(clamp01(city * 0.42) * 255);
      dNight[idx + 3] = 255;

      // Swirling planetary clouds
      const swirl = cloudNoise.fbm(nx * 2.2, ny * 3.1, nz * 2.2, 3) * 0.65;
      const cRaw = cloudNoise.fbm(
        (nx + swirl) * 2.8,
        (ny * 1.35 + swirl * 0.35) * 2.8,
        (nz - swirl) * 2.8,
        5
      );
      const cloudAlpha = smoothstep(0.06, 0.42, cRaw + 0.08);
      dCloud[idx] = 248;
      dCloud[idx + 1] = 250;
      dCloud[idx + 2] = 255;
      dCloud[idx + 3] = Math.round(cloudAlpha * 235);
    }
  }

  const map = finalizeTexture(cMap, ctxMap, imgMap, true);
  const bumpMap = finalizeTexture(cBump, ctxBump, imgBump, false);
  const roughnessMap = finalizeTexture(cRough, ctxRough, imgRough, false);
  const cloudsMap = finalizeTexture(cCloud, ctxCloud, imgCloud, true);
  const nightMap = finalizeTexture(cNight, ctxNight, imgNight, true);

  return {
    map,
    bumpMap,
    roughnessMap,
    cloudsMap,
    nightMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
      cloudsMap.dispose();
      nightMap.dispose();
    },
  };
}

function generateMercuryTextures(): PlanetTextureSet {
  const w = 512;
  const h = 256;
  const noise = new SeededNoise3D(101);
  const craters = generateCraters(202, 72, 0.04, 0.24);

  const [cMap, ctxMap, imgMap] = makeCanvas(w, h);
  const [cBump, ctxBump, imgBump] = makeCanvas(w, h);
  const [cRough, ctxRough, imgRough] = makeCanvas(w, h);

  const dMap = imgMap.data;
  const dBump = imgBump.data;
  const dRough = imgRough.data;

  for (let y = 0; y < h; y++) {
    const phi = ((y + 0.5) / h) * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);

    for (let x = 0; x < w; x++) {
      const theta = (x / w) * Math.PI * 2;
      const nx = sinPhi * Math.cos(theta);
      const ny = cosPhi;
      const nz = sinPhi * Math.sin(theta);

      const base = noise.fbm(nx * 3.4, ny * 3.4, nz * 3.4, 5);
      const fine = noise.fbm(nx * 14.0, ny * 14.0, nz * 14.0, 3);

      let craterHeight = 0;
      let ejecta = 0;
      for (let i = 0; i < craters.length; i++) {
        const c = craters[i];
        const dx = nx - c.x;
        const dy = ny - c.y;
        const dz = nz - c.z;
        const dSq = dx * dx + dy * dy + dz * dz;
        const outer = c.radius * 1.45;
        if (dSq < outer * outer) {
          const d = Math.sqrt(dSq) / c.radius;
          if (d < 1.0) {
            // Bowl + rim
            const bowl = (d * d - 1.0) * 0.55 * c.depth;
            const rim = Math.exp(-Math.pow((d - 0.92) / 0.14, 2)) * 0.26 * c.depth;
            craterHeight += bowl + rim;
          } else {
            const rimFade = Math.exp(-Math.pow((d - 1.0) / 0.22, 2)) * 0.22 * c.depth;
            craterHeight += rimFade;
            ejecta += rimFade * 0.7;
          }
        }
      }

      const hVal = clamp01(0.54 + base * 0.28 + fine * 0.08 + craterHeight * 0.42);
      const shade = clamp01(0.36 + hVal * 0.44 + ejecta * 0.35);

      const idx = (y * w + x) * 4;
      dMap[idx] = Math.round(shade * 212);
      dMap[idx + 1] = Math.round(shade * 202);
      dMap[idx + 2] = Math.round(shade * 190);
      dMap[idx + 3] = 255;

      const bVal = Math.round(hVal * 255);
      dBump[idx] = dBump[idx + 1] = dBump[idx + 2] = bVal;
      dBump[idx + 3] = 255;

      const rVal = Math.round(clamp01(0.84 + fine * 0.12) * 255);
      dRough[idx] = dRough[idx + 1] = dRough[idx + 2] = rVal;
      dRough[idx + 3] = 255;
    }
  }

  const map = finalizeTexture(cMap, ctxMap, imgMap, true);
  const bumpMap = finalizeTexture(cBump, ctxBump, imgBump, false);
  const roughnessMap = finalizeTexture(cRough, ctxRough, imgRough, false);
  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

function generateVenusTextures(): PlanetTextureSet {
  const w = 512;
  const h = 256;
  const noise = new SeededNoise3D(309);

  const [cMap, ctxMap, imgMap] = makeCanvas(w, h);
  const [cBump, ctxBump, imgBump] = makeCanvas(w, h);
  const [cRough, ctxRough, imgRough] = makeCanvas(w, h);

  const dMap = imgMap.data;
  const dBump = imgBump.data;
  const dRough = imgRough.data;

  for (let y = 0; y < h; y++) {
    const phi = ((y + 0.5) / h) * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);

    for (let x = 0; x < w; x++) {
      const theta = (x / w) * Math.PI * 2;
      const nx = sinPhi * Math.cos(theta);
      const ny = cosPhi;
      const nz = sinPhi * Math.sin(theta);

      // Dense super-rotating golden sulfuric cloud chevrons
      const warp = noise.fbm(nx * 2.1, ny * 4.2, nz * 2.1, 4) * 0.75;
      const bands = noise.fbm(nx * 1.5 + warp, ny * 6.5 + warp * 0.35, nz * 1.5 - warp, 5);
      const t = clamp01(0.5 + bands * 0.72 + Math.sin(ny * 9.0 + warp * 3.0) * 0.14);

      const idx = (y * w + x) * 4;
      dMap[idx] = Math.round(mix(188, 246, t));
      dMap[idx + 1] = Math.round(mix(132, 214, t));
      dMap[idx + 2] = Math.round(mix(64, 138, t));
      dMap[idx + 3] = 255;

      const bVal = Math.round(t * 255);
      dBump[idx] = dBump[idx + 1] = dBump[idx + 2] = bVal;
      dBump[idx + 3] = 255;

      const rVal = Math.round(mix(175, 225, 1 - t));
      dRough[idx] = dRough[idx + 1] = dRough[idx + 2] = rVal;
      dRough[idx + 3] = 255;
    }
  }

  const map = finalizeTexture(cMap, ctxMap, imgMap, true);
  const bumpMap = finalizeTexture(cBump, ctxBump, imgBump, false);
  const roughnessMap = finalizeTexture(cRough, ctxRough, imgRough, false);
  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

function generateMarsTextures(): PlanetTextureSet {
  const w = 1024;
  const h = 512;
  const noise = new SeededNoise3D(499);
  const detail = new SeededNoise3D(751);
  const craters = generateCraters(611, 42, 0.03, 0.16);

  const [cMap, ctxMap, imgMap] = makeCanvas(w, h);
  const [cBump, ctxBump, imgBump] = makeCanvas(w, h);
  const [cRough, ctxRough, imgRough] = makeCanvas(w, h);

  const dMap = imgMap.data;
  const dBump = imgBump.data;
  const dRough = imgRough.data;

  for (let y = 0; y < h; y++) {
    const phi = ((y + 0.5) / h) * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    const absLat = Math.abs(cosPhi);

    for (let x = 0; x < w; x++) {
      const theta = (x / w) * Math.PI * 2;
      const nx = sinPhi * Math.cos(theta);
      const ny = cosPhi;
      const nz = sinPhi * Math.sin(theta);

      const base = noise.fbm(nx * 2.2, ny * 2.2, nz * 2.2, 5);
      const maria = detail.fbm(nx * 3.8 + 2.4, ny * 3.8, nz * 3.8 - 1.9, 4);
      const ridges = detail.ridged(nx * 7.0, ny * 7.0, nz * 7.0, 3);

      // Dramatic equatorial canyon (Valles Marineris-inspired)
      const canyonMask =
        Math.exp(-Math.pow((ny + 0.12) / 0.07, 2)) *
        Math.exp(-Math.pow((theta - 2.3) / 0.55, 2));

      let craterDelta = 0;
      for (let i = 0; i < craters.length; i++) {
        const c = craters[i];
        const dx = nx - c.x;
        const dy = ny - c.y;
        const dz = nz - c.z;
        const dSq = dx * dx + dy * dy + dz * dz;
        if (dSq < c.radius * c.radius * 1.44) {
          const d = Math.sqrt(dSq) / c.radius;
          if (d < 1.0) {
            craterDelta += (d * d - 1.0) * 0.38 * c.depth;
          } else {
            craterDelta += Math.exp(-Math.pow((d - 1.0) / 0.16, 2)) * 0.14 * c.depth;
          }
        }
      }

      const elev = clamp01(0.5 + base * 0.32 + ridges * 0.16 + craterDelta - canyonMask * 0.45);
      const polarCap = smoothstep(0.88, 0.96, absLat + base * 0.08);
      const darkBasalt = smoothstep(0.05, 0.38, maria);

      // Rusty terracotta highlands -> dark iron basalt -> canyon shadow
      let r = mix(206, 128, darkBasalt);
      let g = mix(106, 62, darkBasalt);
      let b = mix(64, 44, darkBasalt);

      r = mix(r, 78, canyonMask * 0.72);
      g = mix(g, 38, canyonMask * 0.72);
      b = mix(b, 28, canyonMask * 0.72);

      // Dust-bright highland crests
      const dust = smoothstep(0.58, 0.85, elev);
      r = mix(r, 232, dust * 0.4);
      g = mix(g, 146, dust * 0.4);
      b = mix(b, 98, dust * 0.4);

      // Polar ice caps
      r = mix(r, 244, polarCap);
      g = mix(g, 238, polarCap);
      b = mix(b, 234, polarCap);

      const idx = (y * w + x) * 4;
      dMap[idx] = Math.round(r);
      dMap[idx + 1] = Math.round(g);
      dMap[idx + 2] = Math.round(b);
      dMap[idx + 3] = 255;

      const bVal = Math.round(elev * 255);
      dBump[idx] = dBump[idx + 1] = dBump[idx + 2] = bVal;
      dBump[idx + 3] = 255;

      const rVal = Math.round(mix(226, 170, polarCap));
      dRough[idx] = dRough[idx + 1] = dRough[idx + 2] = rVal;
      dRough[idx + 3] = 255;
    }
  }

  const map = finalizeTexture(cMap, ctxMap, imgMap, true);
  const bumpMap = finalizeTexture(cBump, ctxBump, imgBump, false);
  const roughnessMap = finalizeTexture(cRough, ctxRough, imgRough, false);
  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

function generateJupiterTextures(): PlanetTextureSet {
  const w = 1024;
  const h = 512;
  const noise = new SeededNoise3D(555);
  const turb = new SeededNoise3D(912);

  const [cMap, ctxMap, imgMap] = makeCanvas(w, h);
  const [cBump, ctxBump, imgBump] = makeCanvas(w, h);
  const [cRough, ctxRough, imgRough] = makeCanvas(w, h);

  const dMap = imgMap.data;
  const dBump = imgBump.data;
  const dRough = imgRough.data;

  // Palette for zonal belts & zones
  const palette: [number, number, number][] = [
    [234, 222, 200], // Bright ammonia zone
    [196, 146, 102], // Ochre belt
    [224, 198, 162], // Warm cream zone
    [156, 98, 66],   // Deep chestnut belt
    [214, 184, 144], // Tan zone
    [176, 122, 82],  // Cinnamon belt
  ];

  // Great Red Spot center (~22°S -> ny ≈ -0.37, theta ≈ 1.9)
  const grsLat = -0.37;
  const grsLon = 1.9;

  for (let y = 0; y < h; y++) {
    const phi = ((y + 0.5) / h) * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    const absLat = Math.abs(cosPhi);

    for (let x = 0; x < w; x++) {
      const theta = (x / w) * Math.PI * 2;
      const nx = sinPhi * Math.cos(theta);
      const ny = cosPhi;
      const nz = sinPhi * Math.sin(theta);

      // Zonal jet shear & Kelvin-Helmholtz eddies
      const shear = turb.fbm(nx * 2.8, ny * 11.0, nz * 2.8, 4) * 0.14;
      const fineEddy = noise.fbm(nx * 6.5, ny * 18.0, nz * 6.5, 3) * 0.05;
      const latBand = (ny + shear + fineEddy) * 7.5;
      const bandPos = ((latBand % palette.length) + palette.length) % palette.length;
      const i0 = Math.floor(bandPos);
      const i1 = (i0 + 1) % palette.length;
      const f = smoothstep(0.15, 0.85, bandPos - i0);

      let r = mix(palette[i0][0], palette[i1][0], f);
      let g = mix(palette[i0][1], palette[i1][1], f);
      let b = mix(palette[i0][2], palette[i1][2], f);

      // Subtle festoons
      const festoon = noise.fbm(nx * 8.0 + shear * 4, ny * 22.0, nz * 8.0, 3);
      r += festoon * 20;
      g += festoon * 16;
      b += festoon * 12;

      // Polar storm darkening (slate-ochre poles)
      const polar = smoothstep(0.76, 0.96, absLat);
      r = mix(r, 126, polar * 0.65);
      g = mix(g, 118, polar * 0.65);
      b = mix(b, 112, polar * 0.65);

      // Great Red Spot anticyclonic oval
      let dLon = theta - grsLon;
      if (dLon > Math.PI) dLon -= Math.PI * 2;
      if (dLon < -Math.PI) dLon += Math.PI * 2;
      const dLat = ny - grsLat;
      const ovalDist = Math.hypot(dLon / 0.24, dLat / 0.095);
      if (ovalDist < 1.35) {
        const spotMask = 1.0 - smoothstep(0.45, 1.15, ovalDist);
        const swirlAngle = Math.atan2(dLat / 0.095, dLon / 0.24) + (1.2 - ovalDist) * 3.8;
        const spotSwirl = 0.5 + 0.5 * Math.sin(swirlAngle * 2.0 + ovalDist * 7.0);
        const sr = mix(194, 224, spotSwirl);
        const sg = mix(78, 114, spotSwirl);
        const sb = mix(48, 72, spotSwirl);
        r = mix(r, sr, spotMask * 0.92);
        g = mix(g, sg, spotMask * 0.92);
        b = mix(b, sb, spotMask * 0.92);
      }

      const idx = (y * w + x) * 4;
      dMap[idx] = Math.round(clamp01(r / 255) * 255);
      dMap[idx + 1] = Math.round(clamp01(g / 255) * 255);
      dMap[idx + 2] = Math.round(clamp01(b / 255) * 255);
      dMap[idx + 3] = 255;

      const bVal = Math.round(clamp01(0.5 + festoon * 0.35 + shear) * 255);
      dBump[idx] = dBump[idx + 1] = dBump[idx + 2] = bVal;
      dBump[idx + 3] = 255;

      dRough[idx] = dRough[idx + 1] = dRough[idx + 2] = 205;
      dRough[idx + 3] = 255;
    }
  }

  const map = finalizeTexture(cMap, ctxMap, imgMap, true);
  const bumpMap = finalizeTexture(cBump, ctxBump, imgBump, false);
  const roughnessMap = finalizeTexture(cRough, ctxRough, imgRough, false);
  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

function generateSaturnTextures(): PlanetTextureSet {
  const w = 1024;
  const h = 512;
  const noise = new SeededNoise3D(677);

  const [cMap, ctxMap, imgMap] = makeCanvas(w, h);
  const [cBump, ctxBump, imgBump] = makeCanvas(w, h);
  const [cRough, ctxRough, imgRough] = makeCanvas(w, h);

  const dMap = imgMap.data;
  const dBump = imgBump.data;
  const dRough = imgRough.data;

  for (let y = 0; y < h; y++) {
    const phi = ((y + 0.5) / h) * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    const absLat = Math.abs(cosPhi);

    for (let x = 0; x < w; x++) {
      const theta = (x / w) * Math.PI * 2;
      const nx = sinPhi * Math.cos(theta);
      const ny = cosPhi;
      const nz = sinPhi * Math.sin(theta);

      const warp = noise.fbm(nx * 2.8, ny * 14.0, nz * 2.8, 4) * 0.045;
      const fineJet = noise.fbm(nx * 6.0, ny * 32.0, nz * 6.0, 3) * 0.025;
      const band1 = Math.sin((ny + warp + fineJet) * 28.0) * 0.5 + 0.5;
      const band2 = Math.sin((ny + warp * 1.2) * 11.5 + 0.7) * 0.5 + 0.5;
      const band3 = Math.cos((ny + fineJet * 1.5) * 52.0) * 0.5 + 0.5;
      const t = clamp01(band1 * 0.42 + band2 * 0.42 + band3 * 0.16);

      // Crisp champagne, pale gold, and warm amber-ochre zonal bands
      let r = mix(176, 244, t);
      let g = mix(146, 224, t);
      let b = mix(100, 170, t);

      // Subtle cool slate polar hood
      const polar = smoothstep(0.78, 0.96, absLat);
      r = mix(r, 134, polar * 0.52);
      g = mix(g, 146, polar * 0.42);
      b = mix(b, 148, polar * 0.35);

      const idx = (y * w + x) * 4;
      dMap[idx] = Math.round(r);
      dMap[idx + 1] = Math.round(g);
      dMap[idx + 2] = Math.round(b);
      dMap[idx + 3] = 255;

      const bVal = Math.round(clamp01(0.5 + (band1 - 0.5) * 0.25) * 255);
      dBump[idx] = dBump[idx + 1] = dBump[idx + 2] = bVal;
      dBump[idx + 3] = 255;

      dRough[idx] = dRough[idx + 1] = dRough[idx + 2] = 210;
      dRough[idx + 3] = 255;
    }
  }

  const map = finalizeTexture(cMap, ctxMap, imgMap, true);
  const bumpMap = finalizeTexture(cBump, ctxBump, imgBump, false);
  const roughnessMap = finalizeTexture(cRough, ctxRough, imgRough, false);
  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

function generateUranusTextures(): PlanetTextureSet {
  const w = 512;
  const h = 256;
  const noise = new SeededNoise3D(808);

  const [cMap, ctxMap, imgMap] = makeCanvas(w, h);
  const [cBump, ctxBump, imgBump] = makeCanvas(w, h);
  const [cRough, ctxRough, imgRough] = makeCanvas(w, h);

  const dMap = imgMap.data;
  const dBump = imgBump.data;
  const dRough = imgRough.data;

  for (let y = 0; y < h; y++) {
    const phi = ((y + 0.5) / h) * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);

    for (let x = 0; x < w; x++) {
      const theta = (x / w) * Math.PI * 2;
      const nx = sinPhi * Math.cos(theta);
      const ny = cosPhi;
      const nz = sinPhi * Math.sin(theta);

      const haze = noise.fbm(nx * 2.2, ny * 6.0, nz * 2.2, 3);
      const band = Math.sin(ny * 8.5 + haze * 0.6) * 0.5 + 0.5;
      const polarBright = smoothstep(0.5, 0.95, Math.abs(ny));

      const r = mix(118, 174, band * 0.5 + polarBright * 0.45);
      const g = mix(206, 236, band * 0.45 + polarBright * 0.4);
      const b = mix(218, 242, band * 0.4 + polarBright * 0.35);

      const idx = (y * w + x) * 4;
      dMap[idx] = Math.round(r);
      dMap[idx + 1] = Math.round(g);
      dMap[idx + 2] = Math.round(b);
      dMap[idx + 3] = 255;

      const bVal = Math.round(clamp01(0.5 + haze * 0.15) * 255);
      dBump[idx] = dBump[idx + 1] = dBump[idx + 2] = bVal;
      dBump[idx + 3] = 255;

      dRough[idx] = dRough[idx + 1] = dRough[idx + 2] = 190;
      dRough[idx + 3] = 255;
    }
  }

  const map = finalizeTexture(cMap, ctxMap, imgMap, true);
  const bumpMap = finalizeTexture(cBump, ctxBump, imgBump, false);
  const roughnessMap = finalizeTexture(cRough, ctxRough, imgRough, false);
  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

function generateNeptuneTextures(): PlanetTextureSet {
  const w = 512;
  const h = 256;
  const noise = new SeededNoise3D(909);

  const [cMap, ctxMap, imgMap] = makeCanvas(w, h);
  const [cBump, ctxBump, imgBump] = makeCanvas(w, h);
  const [cRough, ctxRough, imgRough] = makeCanvas(w, h);

  const dMap = imgMap.data;
  const dBump = imgBump.data;
  const dRough = imgRough.data;

  for (let y = 0; y < h; y++) {
    const phi = ((y + 0.5) / h) * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);

    for (let x = 0; x < w; x++) {
      const theta = (x / w) * Math.PI * 2;
      const nx = sinPhi * Math.cos(theta);
      const ny = cosPhi;
      const nz = sinPhi * Math.sin(theta);

      const warp = noise.fbm(nx * 2.5, ny * 7.5, nz * 2.5, 4) * 0.25;
      const bands = Math.sin((ny + warp) * 14.0) * 0.5 + 0.5;
      const cirrusRaw = noise.fbm(nx * 4.5 + warp * 3, ny * 18.0, nz * 4.5, 3);
      const cirrus = smoothstep(0.26, 0.48, cirrusRaw);

      let r = mix(32, 68, bands);
      let g = mix(68, 126, bands);
      let b = mix(176, 236, bands);

      // Great Dark Spot
      let dLon = theta - 3.6;
      if (dLon > Math.PI) dLon -= Math.PI * 2;
      if (dLon < -Math.PI) dLon += Math.PI * 2;
      const spot = 1.0 - smoothstep(0.4, 1.0, Math.hypot(dLon / 0.26, (ny + 0.34) / 0.11));
      r = mix(r, 18, spot * 0.65);
      g = mix(g, 38, spot * 0.65);
      b = mix(b, 118, spot * 0.55);

      // High-altitude bright white methane cirrus streaks
      r = mix(r, 214, cirrus * 0.72);
      g = mix(g, 232, cirrus * 0.72);
      b = mix(b, 255, cirrus * 0.72);

      const idx = (y * w + x) * 4;
      dMap[idx] = Math.round(r);
      dMap[idx + 1] = Math.round(g);
      dMap[idx + 2] = Math.round(b);
      dMap[idx + 3] = 255;

      const bVal = Math.round(clamp01(0.5 + cirrus * 0.3) * 255);
      dBump[idx] = dBump[idx + 1] = dBump[idx + 2] = bVal;
      dBump[idx + 3] = 255;

      dRough[idx] = dRough[idx + 1] = dRough[idx + 2] = 185;
      dRough[idx + 3] = 255;
    }
  }

  const map = finalizeTexture(cMap, ctxMap, imgMap, true);
  const bumpMap = finalizeTexture(cBump, ctxBump, imgBump, false);
  const roughnessMap = finalizeTexture(cRough, ctxRough, imgRough, false);
  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

export function createPlanetTextures(planetId: PlanetId): PlanetTextureSet {
  switch (planetId) {
    case 'mercury':
      return generateMercuryTextures();
    case 'venus':
      return generateVenusTextures();
    case 'earth':
      return generateEarthTextures();
    case 'mars':
      return generateMarsTextures();
    case 'jupiter':
      return generateJupiterTextures();
    case 'saturn':
      return generateSaturnTextures();
    case 'uranus':
      return generateUranusTextures();
    case 'neptune':
      return generateNeptuneTextures();
  }
}

export function createMoonTexture(
  seed: number,
  primaryHex: string,
  secondaryHex: string
): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const noise = new SeededNoise3D(seed);
  const c1 = new THREE.Color(primaryHex);
  const c2 = new THREE.Color(secondaryHex);
  const [canvas, ctx, img] = makeCanvas(w, h);
  const d = img.data;

  for (let y = 0; y < h; y++) {
    const phi = ((y + 0.5) / h) * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    for (let x = 0; x < w; x++) {
      const theta = (x / w) * Math.PI * 2;
      const nx = sinPhi * Math.cos(theta);
      const ny = cosPhi;
      const nz = sinPhi * Math.sin(theta);
      const t = clamp01(0.5 + noise.fbm(nx * 4.5, ny * 4.5, nz * 4.5, 4) * 0.85);
      const idx = (y * w + x) * 4;
      d[idx] = Math.round(mix(c2.r, c1.r, t) * 255);
      d[idx + 1] = Math.round(mix(c2.g, c1.g, t) * 255);
      d[idx + 2] = Math.round(mix(c2.b, c1.b, t) * 255);
      d[idx + 3] = 255;
    }
  }
  return finalizeTexture(canvas, ctx, img, true);
}
