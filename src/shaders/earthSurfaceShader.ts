export const earthVertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

export const earthFragmentShader = /* glsl */ `
  uniform sampler2D uDayMap;
  uniform sampler2D uNightMap;
  uniform sampler2D uRoughnessMap;
  uniform sampler2D uBumpMap;
  uniform vec3 uSunPos;

  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 L = normalize(uSunPos - vWorldPos);
    vec3 V = normalize(cameraPosition - vWorldPos);

    vec3 dayColor = texture2D(uDayMap, vUv).rgb;
    vec3 nightLights = texture2D(uNightMap, vUv).rgb;
    float roughness = texture2D(uRoughnessMap, vUv).r;
    float heightC = texture2D(uBumpMap, vUv).r;

    // Subtle procedural bump relief along tangent approximated from UV derivatives
    vec2 texel = vec2(1.0 / 1024.0, 1.0 / 512.0);
    float heightR = texture2D(uBumpMap, vUv + vec2(texel.x, 0.0)).r;
    float heightU = texture2D(uBumpMap, vUv + vec2(0.0, texel.y)).r;
    float bumpStrength = smoothstep(0.25, 0.8, roughness) * 0.45;
    vec3 upRef = abs(N.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 T = normalize(cross(upRef, N));
    vec3 B = cross(N, T);
    vec3 bumpedN = normalize(N + (T * (heightC - heightR) + B * (heightC - heightU)) * bumpStrength * 4.5);

    float ndotl = dot(bumpedN, L);
    float diffuse = max(ndotl, 0.0);

    // Soft atmospheric wrap across the terminator
    float dayFactor = smoothstep(-0.14, 0.24, dot(N, L));

    // Specular ocean glint (strong where roughness is low = oceans)
    vec3 H = normalize(L + V);
    float oceanMask = 1.0 - smoothstep(0.22, 0.55, roughness);
    float specPower = mix(18.0, 64.0, oceanMask);
    float spec = pow(max(dot(bumpedN, H), 0.0), specPower) * oceanMask * diffuse * 0.72;

    // Subtle Rayleigh Fresnel sheen on the sunlit surface
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2) * dayFactor;
    vec3 atmoTint = vec3(0.26, 0.58, 1.0) * fresnel * 0.42;

    // Warm sunset band right at the twilight terminator
    float terminator = exp(-pow((dot(N, L) + 0.02) / 0.14, 2.0));
    vec3 twilight = vec3(0.95, 0.42, 0.18) * terminator * 0.12;

    // Night side: subtle cosmic bounce + warm glowing metropolitan city lights fading in automatically
    float nightMask = smoothstep(0.12, -0.18, dot(N, L));
    vec3 ambientNight = dayColor * vec3(0.032, 0.046, 0.078);
    vec3 cities = nightLights * nightMask * 2.15;

    vec3 sunlit = dayColor * (diffuse * 1.18 + 0.03) + vec3(1.0, 0.97, 0.92) * spec + atmoTint + twilight;
    vec3 finalColor = mix(ambientNight, sunlit, dayFactor) + cities;

    gl_FragColor = vec4(finalColor, 1.0);
  }
`;
