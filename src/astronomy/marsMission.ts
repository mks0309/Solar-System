import * as THREE from 'three';
import {
  AU_TO_LIGHT_MINUTES,
  AU_TO_MILLION_KM,
  getHeliocentricEclipticAU,
  mapDistanceScene,
} from './ephemeris';

export type MissionAgency = 'spacex' | 'nasa';
export type MissionCameraMode = 'arc' | 'craft' | 'earth' | 'mars';

export interface MissionStage {
  index: number;
  id: string;
  shortLabel: string;
  title: string;
  progressStart: number; // 0..1
  progressEnd: number;   // 0..1
  focusProgress: number; // default jump point when user clicks this stage
  deltaV: string;
  durationLabel: string;
  burnType: 'none' | 'tmi' | 'tcm' | 'capture' | 'edl';
  recommendedCamera: MissionCameraMode;
  summary: string;
  highlight: string;
}

export interface MissionProfile {
  id: MissionAgency;
  name: string;
  vehicle: string;
  transferType: string;
  accentColor: string;
  secondaryColor: string;
  launchIso: string;
  arrivalIso: string;
  transitDays: number;
  totalDeltaV: string;
  stages: MissionStage[];
}

export const MARS_MISSIONS: Record<MissionAgency, MissionProfile> = {
  spacex: {
    id: 'spacex',
    name: 'SpaceX Starship',
    vehicle: 'Starship + Super Heavy',
    transferType: 'Fast Conjunctive Transfer (~180 d)',
    accentColor: '#38bdf8',
    secondaryColor: '#34d399',
    launchIso: '2026-12-14T16:00:00Z',
    arrivalIso: '2027-06-12T16:00:00Z',
    transitDays: 180,
    totalDeltaV: '6.1 km/s (incl. LEO)',
    stages: [
      {
        index: 0,
        id: 'launch',
        shortLabel: 'Launch',
        title: '1. Launch Window & LEO Insertion',
        progressStart: 0.0,
        progressEnd: 0.04,
        focusProgress: 0.005,
        deltaV: '9.3 km/s to LEO',
        durationLabel: 'T+0d · Dec 2026 Window',
        burnType: 'tmi',
        recommendedCamera: 'earth',
        summary:
          'Every ~26 months, Earth and Mars align at a ~38°–44° phase angle. Super Heavy lifts Starship into Low Earth Orbit while the booster returns to Starbase for rapid catch and reuse.',
        highlight: 'Phase Angle ~38.5° · Mars leads Earth',
      },
      {
        index: 1,
        id: 'refuel',
        shortLabel: 'Refuel',
        title: '2. Orbital Propellant Refueling',
        progressStart: 0.04,
        progressEnd: 0.1,
        focusProgress: 0.06,
        deltaV: '0.1 km/s rendezvous',
        durationLabel: 'T+1–12d · LEO Depot',
        burnType: 'none',
        recommendedCamera: 'earth',
        summary:
          'To send 100+ metric tons to Mars, Starship docks with an orbital propellant depot filled by Tanker Starships, replenishing ~1,200 tons of subcooled liquid methane and liquid oxygen in orbit.',
        highlight: 'Key SpaceX Enabler · Full Tank in LEO',
      },
      {
        index: 2,
        id: 'tmi',
        shortLabel: 'TMI Burn',
        title: '3. Trans-Mars Injection (TMI)',
        progressStart: 0.1,
        progressEnd: 0.2,
        focusProgress: 0.14,
        deltaV: '4.3 km/s TMI',
        durationLabel: 'T+14d · ~6 min burn',
        burnType: 'tmi',
        recommendedCamera: 'craft',
        summary:
          'Vacuum Raptor engines fire at perigee to accelerate Starship out of Earth’s gravity well onto a high-energy heliocentric transfer ellipse aimed at where Mars will be six months later.',
        highlight: 'Aiming 180 days ahead of Mars',
      },
      {
        index: 3,
        id: 'cruise',
        shortLabel: 'Cruise',
        title: '4. Interplanetary Cruise & TCM',
        progressStart: 0.2,
        progressEnd: 0.82,
        focusProgress: 0.5,
        deltaV: '0.08 km/s TCM',
        durationLabel: 'T+20–160d · Deep Space',
        burnType: 'tcm',
        recommendedCamera: 'arc',
        summary:
          'Starship coasts silently across interplanetary space under the Sun’s gravity. Small Trajectory Correction Maneuvers (TCM) fine-tune the entry corridor while Earth falls tens of millions of km behind.',
        highlight: 'Comms delay grows up to ~18 min one-way',
      },
      {
        index: 4,
        id: 'aerocapture',
        shortLabel: 'Entry',
        title: '5. Mars Atmospheric Aerocapture',
        progressStart: 0.82,
        progressEnd: 0.94,
        focusProgress: 0.88,
        deltaV: 'Aerobraking (~7.5 km/s)',
        durationLabel: 'T+179d · 125 km alt',
        burnType: 'capture',
        recommendedCamera: 'mars',
        summary:
          'Instead of carrying heavy fuel for an orbit-insertion burn, Starship plunges directly into Mars’s thin CO₂ atmosphere belly-first. Its ceramic heatshield dissipates over 98% of arrival energy as plasma.',
        highlight: 'Peak heating ~1,650 °C · 4–5G deceleration',
      },
      {
        index: 5,
        id: 'landing',
        shortLabel: 'Landing',
        title: '6. Supersonic Retropropulsion & Touchdown',
        progressStart: 0.94,
        progressEnd: 1.0,
        focusProgress: 0.985,
        deltaV: '0.6 km/s landing',
        durationLabel: 'T+180d · Touchdown',
        burnType: 'edl',
        recommendedCamera: 'mars',
        summary:
          'At ~1 km altitude, Starship ignites three center Raptor engines, executes its signature belly-flop flip maneuver to vertical, and touches down propulsively on Mars to begin ISRU propellant production.',
        highlight: 'Sabatier ISRU makes CH₄/O₂ for return',
      },
    ],
  },
  nasa: {
    id: 'nasa',
    name: 'NASA Mars Architecture',
    vehicle: 'SLS Block 2 + Deep Space Transport',
    transferType: 'Hohmann Minimum-Energy (~259 d)',
    accentColor: '#f59e0b',
    secondaryColor: '#38bdf8',
    launchIso: '2026-12-03T12:00:00Z',
    arrivalIso: '2027-08-19T12:00:00Z',
    transitDays: 259,
    totalDeltaV: '5.9 km/s (in-space)',
    stages: [
      {
        index: 0,
        id: 'launch',
        shortLabel: 'SLS Launch',
        title: '1. Launch & Cislunar Staging',
        progressStart: 0.0,
        progressEnd: 0.05,
        focusProgress: 0.006,
        deltaV: '9.4 km/s to orbit',
        durationLabel: 'T+0d · Dec 2026 Window',
        burnType: 'tmi',
        recommendedCamera: 'earth',
        summary:
          'NASA’s Space Launch System (SLS) launches crew aboard Orion to rendezvous with the pre-staged Deep Space Transit Habitat assembled near Lunar Gateway or High Earth Orbit.',
        highlight: 'Optimal Hohmann Phase Angle ~44.4°',
      },
      {
        index: 1,
        id: 'checkout',
        shortLabel: 'Docking',
        title: '2. Transit Habitat Integration',
        progressStart: 0.05,
        progressEnd: 0.11,
        focusProgress: 0.07,
        deltaV: '0.2 km/s staging',
        durationLabel: 'T+2–14d · Staging Orbit',
        burnType: 'none',
        recommendedCamera: 'earth',
        summary:
          'Crew transfers into the pressurized Deep Space Habitat equipped with closed-loop ECLSS life support, radiation storm shelter, and high-power solar arrays or Nuclear Thermal Propulsion (NTP).',
        highlight: 'Pre-positioned cargo already awaits on Mars',
      },
      {
        index: 2,
        id: 'tmi',
        shortLabel: 'TMI Burn',
        title: '3. Hohmann Trans-Mars Injection',
        progressStart: 0.11,
        progressEnd: 0.21,
        focusProgress: 0.15,
        deltaV: '3.6 km/s TMI',
        durationLabel: 'T+15d · Departure Burn',
        burnType: 'tmi',
        recommendedCamera: 'craft',
        summary:
          'The propulsion stage fires along Earth’s orbital velocity vector, raising aphelion from 1.0 AU to Mars’s 1.52 AU orbit along the lowest-energy Hohmann transfer ellipse.',
        highlight: 'Minimum propellant mass · 180° solar sweep',
      },
      {
        index: 3,
        id: 'cruise',
        shortLabel: 'Cruise',
        title: '4. 8.5-Month Heliocentric Cruise',
        progressStart: 0.21,
        progressEnd: 0.83,
        focusProgress: 0.52,
        deltaV: '0.06 km/s TCM',
        durationLabel: 'T+30–220d · Interplanetary',
        burnType: 'tcm',
        recommendedCamera: 'arc',
        summary:
          'As the craft climbs outward against the Sun’s gravity, its heliocentric speed gradually drops from ~32.7 km/s near Earth to ~21.5 km/s near Mars. Deep Space Network tracks precision TCM burns.',
        highlight: 'Deep Space Network optical laser comms',
      },
      {
        index: 4,
        id: 'moi',
        shortLabel: 'Mars Orbit',
        title: '5. Mars Orbit Insertion (MOI)',
        progressStart: 0.83,
        progressEnd: 0.94,
        focusProgress: 0.88,
        deltaV: '2.1 km/s MOI',
        durationLabel: 'T+256d · Retro-burn',
        burnType: 'capture',
        recommendedCamera: 'mars',
        summary:
          'Flipping retrograde upon Mars encounter, the main stage fires to slow the vehicle into a stable elliptical Mars parking orbit, where the Transit Habitat stays safely in orbit for the return trip.',
        highlight: 'Habitat stays in orbit · Lander detaches',
      },
      {
        index: 5,
        id: 'edl',
        shortLabel: 'EDL',
        title: '6. Entry, Descent & Powered Landing',
        progressStart: 0.94,
        progressEnd: 1.0,
        focusProgress: 0.985,
        deltaV: '0.7 km/s descent',
        durationLabel: 'T+259d · Surface Arrival',
        burnType: 'edl',
        recommendedCamera: 'mars',
        summary:
          'Crew boards the Mars Descent Vehicle, deploys an Inflatable Aerodynamic Decelerator (HIAD) heatshield, and transitions to supersonic retropropulsion for pinpoint touchdown near pre-landed base habitats.',
        highlight: 'Pinpoint landing <100 m of surface base',
      },
    ],
  },
};

export interface MissionPointData {
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  auPos: THREE.Vector3;
  sunDistanceAU: number;
}

export interface MissionLiveTelemetry {
  progress: number;
  metDays: number;
  totalDays: number;
  stage: MissionStage;
  earthDistanceMKm: number;
  commsDelayMinutes: number;
  marsDistanceMKm: number;
  sunDistanceAU: number;
  heliocentricSpeedKmS: number;
  isBurning: boolean;
}

function getTransferEndpoints(profile: MissionProfile) {
  const launchDate = new Date(profile.launchIso);
  const arrivalDate = new Date(profile.arrivalIso);
  const earthStart = getHeliocentricEclipticAU('earth', launchDate);
  const marsEnd = getHeliocentricEclipticAU('mars', arrivalDate);

  const lon0 = (earthStart.lonDeg * Math.PI) / 180;
  const lon1 = (marsEnd.lonDeg * Math.PI) / 180;
  let deltaLon = lon1 - lon0;
  if (deltaLon <= 0) deltaLon += Math.PI * 2;
  // Ensure prograde transfer sweep (typically 120°..210°)
  if (deltaLon < Math.PI * 0.45) deltaLon += Math.PI * 2;

  const lat0 = (earthStart.latDeg * Math.PI) / 180;
  const lat1 = (marsEnd.latDeg * Math.PI) / 180;

  return {
    launchMs: launchDate.getTime(),
    arrivalMs: arrivalDate.getTime(),
    r0: earthStart.r,
    r1: marsEnd.r,
    lon0,
    deltaLon,
    lat0,
    lat1,
  };
}

/**
 * Evaluates a physically grounded heliocentric Keplerian transfer ellipse from Earth at launch
 * to Mars at arrival, mapped smoothly into scene coordinates at any `scaleMix`.
 */
export function evaluateMissionPoint(
  profile: MissionProfile,
  progress: number,
  scaleMix: number,
  outPos = new THREE.Vector3(),
  outAuPos = new THREE.Vector3()
): MissionPointData {
  const u = Math.max(0, Math.min(1, progress));
  const ep = getTransferEndpoints(profile);

  // Kepler's 2nd law feel: faster angular velocity near perihelion (Earth), slower near aphelion (Mars)
  const keplerAngleFrac = u + 0.085 * Math.sin(u * Math.PI);
  const lon = ep.lon0 + ep.deltaLon * keplerAngleFrac;

  // True elliptical radius r(nu) smoothly transitioning from perihelion r0 to aphelion r1
  const e = (ep.r1 - ep.r0) / (ep.r1 + ep.r0);
  const p = ep.r0 * (1 + e);
  const nu = u * Math.PI;
  const rAU = p / (1 + e * Math.cos(nu));

  // Smooth orbital plane inclination transition from Earth's ecliptic to Mars's arrival latitude
  const lat = ep.lat0 + (ep.lat1 - ep.lat0) * (0.5 - 0.5 * Math.cos(u * Math.PI));

  const cosLat = Math.cos(lat);
  const xEcl = rAU * cosLat * Math.cos(lon);
  const yEcl = rAU * cosLat * Math.sin(lon);
  const zEcl = rAU * Math.sin(lat);

  // Map J2000 ecliptic to Three.js Y-up space: (x_ecl, z_ecl, -y_ecl)
  outAuPos.set(xEcl, zEcl, -yEcl);

  const sceneR = mapDistanceScene(rAU, scaleMix);
  const invR = rAU > 1e-6 ? sceneR / rAU : 0;
  outPos.set(outAuPos.x * invR, outAuPos.y * invR, outAuPos.z * invR);

  // Compute local tangent vector for spacecraft attitude orientation
  const eps = 0.002;
  const uNext = Math.min(1, u + eps);
  const uPrev = Math.max(0, u - eps);
  const kNext = uNext + 0.085 * Math.sin(uNext * Math.PI);
  const kPrev = uPrev + 0.085 * Math.sin(uPrev * Math.PI);
  const lonN = ep.lon0 + ep.deltaLon * kNext;
  const lonP = ep.lon0 + ep.deltaLon * kPrev;
  const rN = mapDistanceScene(p / (1 + e * Math.cos(uNext * Math.PI)), scaleMix);
  const rP = mapDistanceScene(p / (1 + e * Math.cos(uPrev * Math.PI)), scaleMix);

  const tangent = new THREE.Vector3(
    rN * Math.cos(lonN) - rP * Math.cos(lonP),
    0,
    -(rN * Math.sin(lonN) - rP * Math.sin(lonP))
  ).normalize();

  return {
    position: outPos,
    tangent,
    auPos: outAuPos,
    sunDistanceAU: rAU,
  };
}

/**
 * Generates vertices along the full Earth -> Mars transfer arc.
 */
export function computeMissionArcPoints(
  profile: MissionProfile,
  scaleMix: number,
  segments = 128
): Float32Array {
  const pts = new Float32Array((segments + 1) * 3);
  const tmp = new THREE.Vector3();
  const tmpAu = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    evaluateMissionPoint(profile, i / segments, scaleMix, tmp, tmpAu);
    pts[i * 3] = tmp.x;
    pts[i * 3 + 1] = tmp.y;
    pts[i * 3 + 2] = tmp.z;
  }
  return pts;
}

export function getMissionStageForProgress(
  profile: MissionProfile,
  progress: number
): MissionStage {
  const u = Math.max(0, Math.min(1, progress));
  for (let i = profile.stages.length - 1; i >= 0; i--) {
    if (u >= profile.stages[i].progressStart) {
      return profile.stages[i];
    }
  }
  return profile.stages[0];
}

export function getMissionTimeMs(profile: MissionProfile, progress: number): number {
  const start = Date.parse(profile.launchIso);
  const end = Date.parse(profile.arrivalIso);
  const u = Math.max(0, Math.min(1, progress));
  return start + (end - start) * u;
}

export function getMissionProgressFromTime(profile: MissionProfile, simTimeMs: number): number {
  const start = Date.parse(profile.launchIso);
  const end = Date.parse(profile.arrivalIso);
  return Math.max(0, Math.min(1, (simTimeMs - start) / (end - start)));
}

/**
 * Computes real-time spacecraft telemetry relative to Earth, Mars, and Sun.
 */
export function computeMissionTelemetry(
  profile: MissionProfile,
  progress: number,
  scaleMix: number
): MissionLiveTelemetry {
  const u = Math.max(0, Math.min(1, progress));
  const simMs = getMissionTimeMs(profile, u);
  const date = new Date(simMs);
  const stage = getMissionStageForProgress(profile, u);

  const pt = evaluateMissionPoint(profile, u, scaleMix);
  const earthEcl = getHeliocentricEclipticAU('earth', date);
  const marsEcl = getHeliocentricEclipticAU('mars', date);

  const earthDistAU = Math.hypot(
    pt.auPos.x - earthEcl.x,
    pt.auPos.y - earthEcl.y,
    pt.auPos.z - earthEcl.z
  );
  const marsDistAU = Math.hypot(
    pt.auPos.x - marsEcl.x,
    pt.auPos.y - marsEcl.y,
    pt.auPos.z - marsEcl.z
  );

  // Vis-viva equation for realistic heliocentric orbital speed on the transfer ellipse:
  // v = sqrt(mu * (2/r - 1/a)), where mu_sun ≈ 887.128 (km/s)^2 * AU
  const ep = getTransferEndpoints(profile);
  const aAU = (ep.r0 + ep.r1) * 0.5;
  const speedBoost = profile.id === 'spacex' ? 1.12 : 1.0; // Fast transfer excess energy
  const heliocentricSpeedKmS =
    Math.sqrt(Math.max(100, 887.128 * (2 / pt.sunDistanceAU - 1 / aAU))) * speedBoost;

  // Dynamic burn indicator during TMI, mid-course TCM window, and Mars Capture/EDL
  const isBurning =
    stage.burnType === 'tmi' ||
    stage.burnType === 'capture' ||
    stage.burnType === 'edl' ||
    (stage.burnType === 'tcm' && Math.abs(u - 0.48) < 0.035);

  return {
    progress: u,
    metDays: u * profile.transitDays,
    totalDays: profile.transitDays,
    stage,
    earthDistanceMKm: earthDistAU * AU_TO_MILLION_KM,
    commsDelayMinutes: earthDistAU * AU_TO_LIGHT_MINUTES,
    marsDistanceMKm: marsDistAU * AU_TO_MILLION_KM,
    sunDistanceAU: pt.sunDistanceAU,
    heliocentricSpeedKmS,
    isBurning,
  };
}
