export const atmosphereVertexShader = /* glsl */ `
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

export const atmosphereFragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uSunPos;
  uniform float uIntensity;

  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 normal = normalize(vWorldNormal);
    vec3 sunDir = normalize(uSunPos - vWorldPos);

    // BackSide atmospheric shell: zero alpha at the outer silhouette (viewDot -> 0),
    // peaking smoothly right along the planet's physical limb with exponential Rayleigh decay.
    float viewDot = max(dot(-normal, viewDir), 0.0);
    float outerFade = pow(viewDot, 3.6);
    float limbCurve = pow(1.0 - viewDot * 0.55, 2.2);
    float rim = outerFade * limbCurve;

    // Sunlit side & twilight terminator illumination
    float sunFacing = dot(normal, sunDir);
    float dayMask = smoothstep(-0.32, 0.48, sunFacing);

    // Subtle warm Rayleigh sunset shift right along the terminator
    float terminator = exp(-pow((sunFacing + 0.04) / 0.22, 2.0));
    vec3 scatterColor = mix(uColor, vec3(1.0, 0.54, 0.24), terminator * 0.3);

    float alpha = rim * (0.08 + 0.92 * dayMask) * uIntensity * 2.6;
    gl_FragColor = vec4(scatterColor * (1.05 + dayMask * 0.45), clamp(alpha, 0.0, 0.88));
  }
`;
