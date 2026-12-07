export const sunVertexShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  varying vec3 vViewDir;

  void main() {
    vLocalPos = normalize(position);
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPosition.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

export const sunFragmentShader = /* glsl */ `
  uniform float uTime;

  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  varying vec3 vViewDir;

  // Compact 3D Simplex Noise (Ashima / Gustavson)
  vec4 permute(vec4 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i  = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod(i, 289.0);
    vec4 p = permute(permute(permute(
              i.z + vec4(0.0, i1.z, i2.z, 1.0))
            + i.y + vec4(0.0, i1.y, i2.y, 1.0))
            + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 1.0 / 7.0;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * snoise(p);
      p = p * 2.04 + vec3(1.7, -1.2, 0.9);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    float t = uTime * 0.14;
    vec3 p = vLocalPos * 3.2;

    // Domain-warped boiling convection plasma
    vec3 warp = vec3(
      fbm(p + vec3(t, 0.0, -t * 0.6)),
      fbm(p + vec3(-t * 0.7, t * 0.5, 2.3)),
      fbm(p + vec3(1.4, -t * 0.8, t * 0.4))
    );

    float granules = fbm(p * 1.85 + warp * 1.35 + vec3(0.0, t * 0.5, 0.0));
    float fineCells = snoise(p * 6.5 + warp * 2.2 - vec3(t * 0.9));
    float activeRegion = smoothstep(0.32, 0.72, fbm(p * 0.95 - vec3(t * 0.3)));
    float sunspot = smoothstep(0.46, 0.78, snoise(vLocalPos * 2.4 + vec3(0.0, t * 0.15, 0.0)));

    float heat = clamp(0.55 + granules * 0.42 + fineCells * 0.14 + activeRegion * 0.25 - sunspot * 0.34, 0.0, 1.0);

    // Physical limb darkening: hotter/whiter at center, deeper fiery orange-red at limb
    float ndotv = max(dot(normalize(vNormal), normalize(vViewDir)), 0.0);
    float limb = pow(ndotv, 0.48);

    vec3 deepRed = vec3(0.85, 0.16, 0.02);
    vec3 moltenOrange = vec3(1.35, 0.52, 0.06);
    vec3 solarGold = vec3(1.85, 1.22, 0.34);
    vec3 whiteCore = vec3(2.35, 2.15, 1.65);

    vec3 col = mix(deepRed, moltenOrange, smoothstep(0.05, 0.42, heat));
    col = mix(col, solarGold, smoothstep(0.4, 0.78, heat));
    col = mix(col, whiteCore, smoothstep(0.75, 1.0, heat) * limb);

    // Apply limb darkening & subtle fiery rim prominence glow
    col *= mix(0.62, 1.15, limb);
    float rimFlare = pow(1.0 - ndotv, 3.0) * (0.45 + 0.55 * activeRegion);
    col += vec3(1.5, 0.48, 0.08) * rimFlare * 0.65;

    gl_FragColor = vec4(col, 1.0);
  }
`;

export const coronaVertexShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = normalize(position);
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPosition.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

export const coronaFragmentShader = /* glsl */ `
  uniform float uTime;

  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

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

  void main() {
    // Rendered on BackSide shell larger than Sun with soft volumetric falloff to 0 at edge
    float ndotv = max(dot(normalize(-vNormal), normalize(vViewDir)), 0.0);
    float glow = pow(ndotv, 2.75);

    float streamer = noise(vLocalPos * 4.5 + vec3(uTime * 0.14, -uTime * 0.1, uTime * 0.08));
    float streamer2 = noise(vLocalPos * 9.0 - vec3(uTime * 0.2));
    float intensity = glow * (0.76 + 0.45 * streamer + 0.24 * streamer2);

    vec3 innerCol = vec3(1.9, 1.08, 0.38);
    vec3 outerCol = vec3(1.18, 0.36, 0.05);
    vec3 color = mix(outerCol, innerCol, pow(ndotv, 1.4));

    gl_FragColor = vec4(color * intensity * 1.38, clamp(intensity * 0.92, 0.0, 0.95));
  }
`;
