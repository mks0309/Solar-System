import * as Astronomy from 'astronomy-engine';
import * as THREE from 'three';
import { BODY_MAP, BodyId, PLANETS, PlanetId } from './planetsData';

export const AU_TO_MILLION_KM = 149.5978707;
export const AU_TO_LIGHT_MINUTES = 8.316746397;
const OBLIQUITY_J2000_RAD = (23.4392911 * Math.PI) / 180;
const COS_OBL = Math.cos(OBLIQUITY_J2000_RAD);
const SIN_OBL = Math.sin(OBLIQUITY_J2000_RAD);

export interface EclipticAU {
  x: number;
  y: number; // ecliptic north
  z: number; // -y_ecl so counter-clockwise from +Y
  r: number; // heliocentric distance in AU
  lonDeg: number; // heliocentric ecliptic longitude 0..360
  latDeg: number; // heliocentric ecliptic latitude -90..90
}

export interface LiveTelemetry {
  id: BodyId;
  sunDistanceAU: number;
  sunDistanceMKm: number;
  earthDistanceAU: number;
  earthDistanceMKm: number;
  lightTimeMinutes: number;
  orbitalVelocityKmS: number;
  heliocentricLonDeg: number;
  heliocentricLatDeg: number;
  axialTiltDeg: number;
  rotationPeriodHours: number;
  orbitalPeriodDays: number;
  isRetrograde: boolean;
}

/**
 * Returns heliocentric J2000 ecliptic coordinates in AU mapped to Three.js Y-up space.
 */
export function getHeliocentricEclipticAU(
  bodyId: PlanetId,
  date: Date
): EclipticAU {
  const spec = BODY_MAP[bodyId];
  const vec = Astronomy.HelioVector(spec.astronomyBody!, date);

  // Convert J2000 equatorial (vec.x, vec.y, vec.z) -> J2000 ecliptic
  const xEcl = vec.x;
  const yEcl = vec.y * COS_OBL + vec.z * SIN_OBL;
  const zEcl = -vec.y * SIN_OBL + vec.z * COS_OBL;

  const r = Math.hypot(xEcl, yEcl, zEcl);
  let lonDeg = (Math.atan2(yEcl, xEcl) * 180) / Math.PI;
  if (lonDeg < 0) lonDeg += 360;
  const latDeg = r > 0 ? (Math.asin(Math.max(-1, Math.min(1, zEcl / r))) * 180) / Math.PI : 0;

  return {
    x: xEcl,
    y: zEcl,
    z: -yEcl,
    r,
    lonDeg,
    latDeg,
  };
}

/**
 * Maps heliocentric distance (AU) to 3D scene units in Cinematic mode.
 * Monotonic, smooth, keeps inner planets well-separated and outer giants expansive.
 */
export function mapDistanceCinematic(au: number): number {
  if (au <= 0) return 0;
  // Piecewise-smooth power curve calibrated for 0.38 AU -> ~10.8 and 30 AU -> ~96
  return 5.6 + Math.pow(au, 0.56) * 13.4;
}

/**
 * Maps heliocentric distance (AU) to 3D scene units in Logarithmic True Proportions mode.
 */
export function mapDistanceLogarithmic(au: number): number {
  if (au <= 0) return 0;
  return 7.5 + Math.log10(1 + au * 10.5) * 42.0;
}

/**
 * Blends between Cinematic (scaleMix=0) and Logarithmic (scaleMix=1) scene radii.
 */
export function mapDistanceScene(au: number, scaleMix: number): number {
  const cin = mapDistanceCinematic(au);
  const log = mapDistanceLogarithmic(au);
  return cin + (log - cin) * scaleMix;
}

/**
 * Computes the blended visual radius of a celestial body in scene units.
 */
export function getBodySceneRadius(bodyId: BodyId, scaleMix: number): number {
  const spec = BODY_MAP[bodyId];
  return spec.cinematicRadius + (spec.logRadius - spec.cinematicRadius) * scaleMix;
}

/**
 * Returns the 3D scene position of any body at the given Date and scaleMix.
 */
export function getBodyScenePosition(
  bodyId: BodyId,
  date: Date,
  scaleMix: number,
  out = new THREE.Vector3()
): THREE.Vector3 {
  if (bodyId === 'sun') {
    return out.set(0, 0, 0);
  }
  const ecl = getHeliocentricEclipticAU(bodyId, date);
  const distScene = mapDistanceScene(ecl.r, scaleMix);
  const invR = ecl.r > 1e-8 ? distScene / ecl.r : 0;
  return out.set(ecl.x * invR, ecl.y * invR, ecl.z * invR);
}

/**
 * Computes full closed elliptical orbital points for a planet ending at `referenceDate`,
 * so index 0 is one full orbit behind and index `segments` is the exact live position.
 * This allows a directional comet-like glowing trail behind the planet.
 */
export function computeOrbitTrailPoints(
  planetId: PlanetId,
  referenceDate: Date,
  scaleMix: number,
  segments = 160
): Float32Array {
  const spec = BODY_MAP[planetId];
  const periodMs = spec.orbitalPeriodDays * 86400 * 1000;
  const endMs = referenceDate.getTime();
  const positions = new Float32Array((segments + 1) * 3);
  const tmp = new THREE.Vector3();

  for (let i = 0; i <= segments; i++) {
    const frac = i / segments;
    const t = new Date(endMs - (1 - frac) * periodMs);
    getBodyScenePosition(planetId, t, scaleMix, tmp);
    positions[i * 3] = tmp.x;
    positions[i * 3 + 1] = tmp.y;
    positions[i * 3 + 2] = tmp.z;
  }

  return positions;
}

/**
 * Computes exact live telemetry for any selected celestial body.
 */
export function computeTelemetry(bodyId: BodyId, date: Date): LiveTelemetry {
  const spec = BODY_MAP[bodyId];
  const earthEcl = getHeliocentricEclipticAU('earth', date);

  if (bodyId === 'sun') {
    const earthDistAU = earthEcl.r;
    return {
      id: 'sun',
      sunDistanceAU: 0,
      sunDistanceMKm: 0,
      earthDistanceAU: earthDistAU,
      earthDistanceMKm: earthDistAU * AU_TO_MILLION_KM,
      lightTimeMinutes: earthDistAU * AU_TO_LIGHT_MINUTES,
      orbitalVelocityKmS: 230.0, // Galactic orbital velocity around Milky Way
      heliocentricLonDeg: 0,
      heliocentricLatDeg: 0,
      axialTiltDeg: spec.axialTiltDeg,
      rotationPeriodHours: spec.rotationPeriodHours,
      orbitalPeriodDays: 0,
      isRetrograde: false,
    };
  }

  const ecl = getHeliocentricEclipticAU(bodyId, date);

  // Numerical central-difference velocity over ±600s (1200s window)
  const dtSec = 600;
  const before = getHeliocentricEclipticAU(bodyId, new Date(date.getTime() - dtSec * 1000));
  const after = getHeliocentricEclipticAU(bodyId, new Date(date.getTime() + dtSec * 1000));
  const dAU = Math.hypot(after.x - before.x, after.y - before.y, after.z - before.z);
  const orbitalVelocityKmS = (dAU * AU_TO_MILLION_KM * 1e6) / (2 * dtSec);

  const earthDistAU =
    bodyId === 'earth'
      ? 0
      : Math.hypot(ecl.x - earthEcl.x, ecl.y - earthEcl.y, ecl.z - earthEcl.z);

  return {
    id: bodyId,
    sunDistanceAU: ecl.r,
    sunDistanceMKm: ecl.r * AU_TO_MILLION_KM,
    earthDistanceAU: earthDistAU,
    earthDistanceMKm: earthDistAU * AU_TO_MILLION_KM,
    lightTimeMinutes: earthDistAU * AU_TO_LIGHT_MINUTES,
    orbitalVelocityKmS,
    heliocentricLonDeg: ecl.lonDeg,
    heliocentricLatDeg: ecl.latDeg,
    axialTiltDeg: spec.axialTiltDeg,
    rotationPeriodHours: spec.rotationPeriodHours,
    orbitalPeriodDays: spec.orbitalPeriodDays,
    isRetrograde: spec.rotationPeriodHours < 0,
  };
}

/**
 * Helper to compute all planet scene positions in one pass.
 */
export function getAllPlanetPositions(
  date: Date,
  scaleMix: number
): Record<PlanetId, THREE.Vector3> {
  const out = {} as Record<PlanetId, THREE.Vector3>;
  for (const p of PLANETS) {
    out[p.id as PlanetId] = getBodyScenePosition(p.id, date, scaleMix);
  }
  return out;
}
