// Starfield with blackbody color temperatures & gentle scintillation
export const starfieldVertexShader = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vColor = aColor;
    vTwinkle = 0.74 + 0.26 * sin(uTime * (1.2 + mod(aPhase, 1.8)) + aPhase * 6.2831);
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = clamp(aSize * uPixelRatio * (260.0 / max(-mvPosition.z, 1.0)), 1.0, 5.5);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const starfieldFragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float core = exp(-d * d * 24.0);
    float halo = smoothstep(0.5, 0.0, d) * 0.35;
    float alpha = (core + halo) * vTwinkle;
    gl_FragColor = vec4(vColor * (0.85 + core * 0.55), alpha);
  }
`;

// Painterly Milky Way galactic dust band sky dome
export const milkyWayVertexShader = /* glsl */ `
  varying vec3 vDir;

  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const milkyWayFragmentShader = /* glsl */ `
  varying vec3 vDir;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.07 + vec3(1.3, -0.8, 2.1);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    // Tilt galactic plane ~60 degrees relative to ecliptic
    vec3 d = normalize(vDir);
    float c = cos(1.04);
    float s = sin(1.04);
    vec3 gDir = vec3(d.x, d.y * c - d.z * s, d.y * s + d.z * c);

    float galacticLat = abs(gDir.y);
    float band = exp(-pow(galacticLat / 0.24, 2.0));
    float coreBulge = exp(-pow(length(gDir - vec3(0.65, 0.0, -0.76)) / 0.52, 2.0));

    float cloud1 = fbm(gDir * 4.2);
    float cloud2 = fbm(gDir * 9.5 + vec3(cloud1 * 1.4));
    float dustRift = smoothstep(0.36, 0.62, fbm(gDir * 6.5 + vec3(3.1, 0.0, -2.4)));

    vec3 deepSpace = vec3(0.008, 0.011, 0.024);
    vec3 nebulaBlue = vec3(0.045, 0.072, 0.145);
    vec3 nebulaViolet = vec3(0.075, 0.052, 0.125);
    vec3 galacticGold = vec3(0.16, 0.125, 0.085);

    vec3 bandCol = mix(nebulaBlue, nebulaViolet, cloud2);
    bandCol = mix(bandCol, galacticGold, coreBulge * 0.72);

    float intensity = band * (0.35 + 0.65 * cloud1) * (1.0 - dustRift * 0.62);
    vec3 color = deepSpace + bandCol * intensity * 0.78 + galacticGold * coreBulge * band * 0.22;

    gl_FragColor = vec4(color, 1.0);
  }
`;

// Comet-like directional gradient orbital trail
export const orbitTrailVertexShader = /* glsl */ `
  attribute float aProgress;
  varying float vProgress;

  void main() {
    vProgress = aProgress;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const orbitTrailFragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uHighlight;

  varying float vProgress;

  void main() {
    // Smooth comet-like directional luminance peaking right behind the planet,
    // fading cleanly to 0 right at the planet boundary so lines never pierce spheres in close-up.
    float tail = pow(vProgress, 2.5);
    float headFade = smoothstep(1.0, 0.986, vProgress);
    float baseRing = (0.18 + 0.82 * tail) * headFade;
    vec3 col = mix(uColor * 0.65, uColor * 1.42 + vec3(0.16), tail * (0.6 + 0.4 * uHighlight));
    float alpha = baseRing * uOpacity * (1.0 + uHighlight * 0.55);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
  }
`;
