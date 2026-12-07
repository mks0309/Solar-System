import * as Astronomy from 'astronomy-engine';

export type PlanetId =
  | 'mercury'
  | 'venus'
  | 'earth'
  | 'mars'
  | 'jupiter'
  | 'saturn'
  | 'uranus'
  | 'neptune';

export type BodyId = 'sun' | PlanetId;

export interface MoonSpec {
  id: string;
  name: string;
  radiusRatio: number; // relative to parent planet radius
  orbitDistanceRatio: number; // relative to parent planet radius
  orbitalPeriodDays: number;
  inclinationDeg: number;
  color: string;
  secondaryColor: string;
  initialPhaseRad: number;
}

export interface CelestialBodySpec {
  id: BodyId;
  name: string;
  subtitle: string;
  category: string;
  accentColor: string;
  astronomyBody?: Astronomy.Body;
  radiusKm: number;
  cinematicRadius: number;
  logRadius: number;
  axialTiltDeg: number;
  rotationPeriodHours: number; // negative = retrograde
  orbitalPeriodDays: number;
  meanOrbitAU: number;
  eccentricity: number;
  inclinationDeg: number;
  atmosphereColor?: string;
  atmosphereIntensity?: number;
  hasRings?: boolean;
  ringInnerRatio?: number;
  ringOuterRatio?: number;
  ringTint?: string;
  moons: MoonSpec[];
  description: string;
  surfaceTemp: string;
}

export const SUN_SPEC: CelestialBodySpec = {
  id: 'sun',
  name: 'The Sun',
  subtitle: 'G2V Main-Sequence Star',
  category: 'Yellow Dwarf Star',
  accentColor: '#ffaa33',
  radiusKm: 696340,
  cinematicRadius: 4.8,
  logRadius: 6.2,
  axialTiltDeg: 7.25,
  rotationPeriodHours: 609.12, // ~25.38 days equatorial
  orbitalPeriodDays: 0,
  meanOrbitAU: 0,
  eccentricity: 0,
  inclinationDeg: 0,
  moons: [],
  description:
    'Contains 99.86% of the Solar System’s mass, driving planetary climates and space weather through nuclear fusion at 15 million K.',
  surfaceTemp: '5,778 K',
};

export const PLANETS: CelestialBodySpec[] = [
  {
    id: 'mercury',
    name: 'Mercury',
    subtitle: 'Innermost Terrestrial World',
    category: 'Terrestrial',
    accentColor: '#b7b1a6',
    astronomyBody: Astronomy.Body.Mercury,
    radiusKm: 2439.7,
    cinematicRadius: 0.56,
    logRadius: 0.42,
    axialTiltDeg: 0.03,
    rotationPeriodHours: 1407.6,
    orbitalPeriodDays: 87.969,
    meanOrbitAU: 0.387,
    eccentricity: 0.2056,
    inclinationDeg: 7.0,
    moons: [],
    description:
      'A heavily cratered, airless world locked in a 3:2 spin-orbit resonance with the most eccentric orbit of the eight major planets.',
    surfaceTemp: '167 °C avg',
  },
  {
    id: 'venus',
    name: 'Venus',
    subtitle: 'Super-Rotating Greenhouse World',
    category: 'Terrestrial',
    accentColor: '#e8c47c',
    astronomyBody: Astronomy.Body.Venus,
    radiusKm: 6051.8,
    cinematicRadius: 0.96,
    logRadius: 0.72,
    axialTiltDeg: 177.36,
    rotationPeriodHours: -5832.5, // retrograde
    orbitalPeriodDays: 224.701,
    meanOrbitAU: 0.723,
    eccentricity: 0.0067,
    inclinationDeg: 3.39,
    atmosphereColor: '#f5cf84',
    atmosphereIntensity: 0.72,
    moons: [],
    description:
      'Shrouded in sulfuric acid clouds and spinning backwards on its axis, Venus experiences a runaway greenhouse hotter than Mercury.',
    surfaceTemp: '464 °C',
  },
  {
    id: 'earth',
    name: 'Earth',
    subtitle: 'Oceanic Biosphere',
    category: 'Terrestrial',
    accentColor: '#4da8ff',
    astronomyBody: Astronomy.Body.Earth,
    radiusKm: 6371.0,
    cinematicRadius: 1.05,
    logRadius: 0.75,
    axialTiltDeg: 23.44,
    rotationPeriodHours: 23.9345,
    orbitalPeriodDays: 365.256,
    meanOrbitAU: 1.0,
    eccentricity: 0.0167,
    inclinationDeg: 0.0,
    atmosphereColor: '#4ea8ff',
    atmosphereIntensity: 0.95,
    moons: [
      {
        id: 'moon',
        name: 'Moon',
        radiusRatio: 0.27,
        orbitDistanceRatio: 2.85,
        orbitalPeriodDays: 27.322,
        inclinationDeg: 5.14,
        color: '#c9c6be',
        secondaryColor: '#8d8980',
        initialPhaseRad: 0.8,
      },
    ],
    description:
      'The largest terrestrial planet, shielded by a dipole magnetosphere and nitrogen-oxygen atmosphere sustaining liquid oceans.',
    surfaceTemp: '15 °C avg',
  },
  {
    id: 'mars',
    name: 'Mars',
    subtitle: 'Iron-Oxide Desert World',
    category: 'Terrestrial',
    accentColor: '#e06d44',
    astronomyBody: Astronomy.Body.Mars,
    radiusKm: 3389.5,
    cinematicRadius: 0.74,
    logRadius: 0.54,
    axialTiltDeg: 25.19,
    rotationPeriodHours: 24.6229,
    orbitalPeriodDays: 686.98,
    meanOrbitAU: 1.524,
    eccentricity: 0.0934,
    inclinationDeg: 1.85,
    atmosphereColor: '#e87a4a',
    atmosphereIntensity: 0.45,
    moons: [],
    description:
      'Home to Olympus Mons and Valles Marineris, Mars hosts seasonal carbon-dioxide polar caps and a tenuous dusty atmosphere.',
    surfaceTemp: '-65 °C avg',
  },
  {
    id: 'jupiter',
    name: 'Jupiter',
    subtitle: 'King of the Gas Giants',
    category: 'Gas Giant',
    accentColor: '#d9a973',
    astronomyBody: Astronomy.Body.Jupiter,
    radiusKm: 69911,
    cinematicRadius: 2.75,
    logRadius: 2.25,
    axialTiltDeg: 3.13,
    rotationPeriodHours: 9.925,
    orbitalPeriodDays: 4332.59,
    meanOrbitAU: 5.204,
    eccentricity: 0.0489,
    inclinationDeg: 1.3,
    atmosphereColor: '#e3bb8a',
    atmosphereIntensity: 0.38,
    moons: [
      {
        id: 'io',
        name: 'Io',
        radiusRatio: 0.11,
        orbitDistanceRatio: 1.55,
        orbitalPeriodDays: 1.769,
        inclinationDeg: 0.05,
        color: '#e5cf68',
        secondaryColor: '#b36b28',
        initialPhaseRad: 0.4,
      },
      {
        id: 'europa',
        name: 'Europa',
        radiusRatio: 0.095,
        orbitDistanceRatio: 1.95,
        orbitalPeriodDays: 3.551,
        inclinationDeg: 0.47,
        color: '#d9d3c7',
        secondaryColor: '#9c7f67',
        initialPhaseRad: 2.1,
      },
      {
        id: 'ganymede',
        name: 'Ganymede',
        radiusRatio: 0.145,
        orbitDistanceRatio: 2.45,
        orbitalPeriodDays: 7.155,
        inclinationDeg: 0.2,
        color: '#b4a998',
        secondaryColor: '#726a5e',
        initialPhaseRad: 4.0,
      },
      {
        id: 'callisto',
        name: 'Callisto',
        radiusRatio: 0.13,
        orbitDistanceRatio: 3.05,
        orbitalPeriodDays: 16.689,
        inclinationDeg: 0.19,
        color: '#7c7469',
        secondaryColor: '#4e4841',
        initialPhaseRad: 5.4,
      },
    ],
    description:
      'More than twice as massive as all other planets combined, sculpted by supersonic zonal jets and the centuries-old Great Red Spot.',
    surfaceTemp: '-110 °C',
  },
  {
    id: 'saturn',
    name: 'Saturn',
    subtitle: 'Ringed Gas Giant',
    category: 'Gas Giant',
    accentColor: '#e6cf99',
    astronomyBody: Astronomy.Body.Saturn,
    radiusKm: 58232,
    cinematicRadius: 2.35,
    logRadius: 1.98,
    axialTiltDeg: 26.73,
    rotationPeriodHours: 10.656,
    orbitalPeriodDays: 10759.22,
    meanOrbitAU: 9.582,
    eccentricity: 0.0565,
    inclinationDeg: 2.49,
    atmosphereColor: '#ead5a2',
    atmosphereIntensity: 0.35,
    hasRings: true,
    ringInnerRatio: 1.28,
    ringOuterRatio: 2.42,
    ringTint: '#e5d4b0',
    moons: [
      {
        id: 'titan',
        name: 'Titan',
        radiusRatio: 0.15,
        orbitDistanceRatio: 3.35,
        orbitalPeriodDays: 15.945,
        inclinationDeg: 0.35,
        color: '#dfa854',
        secondaryColor: '#a87129',
        initialPhaseRad: 1.4,
      },
    ],
    description:
      'Adorned by an expansive icy ring system divided by the Cassini Division, with a mean density lower than liquid water.',
    surfaceTemp: '-140 °C',
  },
  {
    id: 'uranus',
    name: 'Uranus',
    subtitle: 'Sideways Ice Giant',
    category: 'Ice Giant',
    accentColor: '#7be0e8',
    astronomyBody: Astronomy.Body.Uranus,
    radiusKm: 25362,
    cinematicRadius: 1.55,
    logRadius: 1.38,
    axialTiltDeg: 97.77,
    rotationPeriodHours: -17.24, // retrograde
    orbitalPeriodDays: 30688.5,
    meanOrbitAU: 19.201,
    eccentricity: 0.0457,
    inclinationDeg: 0.77,
    atmosphereColor: '#7ee6ee',
    atmosphereIntensity: 0.55,
    hasRings: true,
    ringInnerRatio: 1.48,
    ringOuterRatio: 1.95,
    ringTint: '#8ab8c4',
    moons: [],
    description:
      'Tilted 97.8° onto its side with faint vertical rings, Uranus rolls around the Sun experiencing 42-year polar summers and winters.',
    surfaceTemp: '-195 °C',
  },
  {
    id: 'neptune',
    name: 'Neptune',
    subtitle: 'Supersonic Azure Ice Giant',
    category: 'Ice Giant',
    accentColor: '#4c7dff',
    astronomyBody: Astronomy.Body.Neptune,
    radiusKm: 24622,
    cinematicRadius: 1.5,
    logRadius: 1.35,
    axialTiltDeg: 28.32,
    rotationPeriodHours: 16.11,
    orbitalPeriodDays: 60182,
    meanOrbitAU: 30.047,
    eccentricity: 0.0113,
    inclinationDeg: 1.77,
    atmosphereColor: '#4b7bff',
    atmosphereIntensity: 0.65,
    moons: [],
    description:
      'The outermost major planet, whipped by 2,100 km/h methane-tinted winds and discovered purely through mathematical perturbation.',
    surfaceTemp: '-200 °C',
  },
];

export const ALL_BODIES: CelestialBodySpec[] = [SUN_SPEC, ...PLANETS];

export const BODY_MAP: Record<BodyId, CelestialBodySpec> = ALL_BODIES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<BodyId, CelestialBodySpec>
);
