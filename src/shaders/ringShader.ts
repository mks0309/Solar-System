export const ringVertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;

  void main() {
    vUv = uv;
    vLocalPos = position;
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

export const ringFragmentShader = /* glsl */ `
  uniform vec3 uSunPos;
  uniform vec3 uPlanetPos;
  uniform float uPlanetRadius;
  uniform float uInnerRadius;
  uniform float uOuterRadius;
  uniform vec3 uTint;
  uniform float uIsSaturn;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;

  void main() {
    float r = length(vLocalPos.xy);
    float t = clamp((r - uInnerRadius) / max(uOuterRadius - uInnerRadius, 0.0001), 0.0, 1.0);

    // Discard outside ring bounds
    if (t <= 0.002 || t >= 0.998) discard;

    float density = 0.0;
    vec3 color = uTint;

    if (uIsSaturn > 0.5) {
      // Saturn's C, B, Cassini Division, A, Encke Gap, and F rings
      float cRing = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.18, 0.24, t)) * 0.28;
      float bRing = smoothstep(0.21, 0.26, t) * (1.0 - smoothstep(0.57, 0.61, t)) * 0.92;
      float aRing = smoothstep(0.67, 0.70, t) * (1.0 - smoothstep(0.92, 0.96, t)) * 0.68;
      float fRing = exp(-pow((t - 0.98) / 0.008, 2.0)) * 0.42;

      // Fine concentric ice ringlets
      float ripples = 0.78 + 0.14 * sin(t * 145.0) + 0.08 * sin(t * 320.0 + 1.4);
      // Encke Gap inside A ring
      float enckeGap = 1.0 - exp(-pow((t - 0.87) / 0.011, 2.0)) * 0.88;

      density = (cRing + bRing + aRing * enckeGap + fRing) * ripples;

      // Subtle icy-gold / taupe radial color variation
      vec3 innerWarm = uTint * vec3(0.84, 0.78, 0.68);
      vec3 midBright = uTint * vec3(1.12, 1.06, 0.96);
      vec3 outerCool = uTint * vec3(0.92, 0.93, 0.96);
      color = mix(innerWarm, midBright, smoothstep(0.15, 0.45, t));
      color = mix(color, outerCool, smoothstep(0.62, 0.92, t));
    } else {
      // Uranus: delicate narrow translucent cyan-slate ringlets
      float r1 = exp(-pow((t - 0.18) / 0.025, 2.0)) * 0.32;
      float r2 = exp(-pow((t - 0.42) / 0.032, 2.0)) * 0.38;
      float r3 = exp(-pow((t - 0.68) / 0.02, 2.0)) * 0.28;
      float r4 = exp(-pow((t - 0.89) / 0.028, 2.0)) * 0.48;
      float dust = 0.07 * sin(t * 90.0) + 0.08;
      density = clamp(r1 + r2 + r3 + r4 + dust * 0.5, 0.0, 0.65);
    }

    // Real-time analytic ray-sphere shadow of the planet onto its own rings
    vec3 toSun = normalize(uSunPos - vWorldPos);
    vec3 rel = vWorldPos - uPlanetPos;
    float proj = dot(rel, toSun);
    float shadow = 1.0;
    if (proj < 0.0) {
      // Fragment is on the antisolar side relative to the planet center
      vec3 closest = rel - toSun * proj;
      float distFromAxis = length(closest);
      // Soft penumbra across planet radius
      shadow = smoothstep(uPlanetRadius * 0.96, uPlanetRadius * 1.05, distFromAxis);
    }

    // Subtle phase scattering so rings shimmer gently against the Sun
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float forwardScatter = pow(max(dot(-viewDir, toSun), 0.0), 3.0) * 0.22;
    float lighting = (0.14 + 0.86 * shadow) * (0.92 + forwardScatter);

    float alpha = clamp(density * (0.85 + 0.15 * shadow), 0.0, 0.94);
    if (alpha < 0.015) discard;

    gl_FragColor = vec4(color * lighting, alpha);
  }
`;
