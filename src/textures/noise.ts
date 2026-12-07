// Fast, deterministic, zero-allocation 3D gradient noise & FBM for seamless spherical planetary textures.

export class SeededNoise3D {
  private perm: Uint8Array;

  constructor(seed = 1337) {
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;

    let s = seed >>> 0;
    for (let i = 255; i > 0; i--) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      const j = s % (i + 1);
      const tmp = p[i];
      p[i] = p[j];
      p[j] = tmp;
    }

    this.perm = new Uint8Array(512);
    for (let i = 0; i < 512; i++) {
      this.perm[i] = p[i & 255];
    }
  }

  private static fade(t: number): number {
    return t * t * t * (t * (t * 6 - 15) + 10);
  }

  private static lerp(a: number, b: number, t: number): number {
    return a + t * (b - a);
  }

  private static grad(hash: number, x: number, y: number, z: number): number {
    const h = hash & 15;
    const u = h < 8 ? x : y;
    const v = h < 4 ? y : h === 12 || h === 14 ? x : z;
    return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
  }

  public noise(x: number, y: number, z: number): number {
    const perm = this.perm;
    const X = Math.floor(x) & 255;
    const Y = Math.floor(y) & 255;
    const Z = Math.floor(z) & 255;

    const xf = x - Math.floor(x);
    const yf = y - Math.floor(y);
    const zf = z - Math.floor(z);

    const u = SeededNoise3D.fade(xf);
    const v = SeededNoise3D.fade(yf);
    const w = SeededNoise3D.fade(zf);

    const A = perm[X] + Y;
    const AA = perm[A] + Z;
    const AB = perm[A + 1] + Z;
    const B = perm[X + 1] + Y;
    const BA = perm[B] + Z;
    const BB = perm[B + 1] + Z;

    const x1 = SeededNoise3D.lerp(
      SeededNoise3D.grad(perm[AA], xf, yf, zf),
      SeededNoise3D.grad(perm[BA], xf - 1, yf, zf),
      u
    );
    const x2 = SeededNoise3D.lerp(
      SeededNoise3D.grad(perm[AB], xf, yf - 1, zf),
      SeededNoise3D.grad(perm[BB], xf - 1, yf - 1, zf),
      u
    );
    const y1 = SeededNoise3D.lerp(x1, x2, v);

    const x3 = SeededNoise3D.lerp(
      SeededNoise3D.grad(perm[AA + 1], xf, yf, zf - 1),
      SeededNoise3D.grad(perm[BA + 1], xf - 1, yf, zf - 1),
      u
    );
    const x4 = SeededNoise3D.lerp(
      SeededNoise3D.grad(perm[AB + 1], xf, yf - 1, zf - 1),
      SeededNoise3D.grad(perm[BB + 1], xf - 1, yf - 1, zf - 1),
      u
    );
    const y2 = SeededNoise3D.lerp(x3, x4, v);

    return SeededNoise3D.lerp(y1, y2, w);
  }

  public fbm(x: number, y: number, z: number, octaves = 5, lacunarity = 2.05, gain = 0.5): number {
    let sum = 0;
    let amp = 0.5;
    let freq = 1.0;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += amp * this.noise(x * freq, y * freq, z * freq);
      norm += amp;
      freq *= lacunarity;
      amp *= gain;
    }
    return sum / norm;
  }

  public ridged(x: number, y: number, z: number, octaves = 4): number {
    let sum = 0;
    let amp = 0.5;
    let freq = 1.0;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      const n = 1.0 - Math.abs(this.noise(x * freq, y * freq, z * freq));
      sum += amp * n * n;
      norm += amp;
      freq *= 2.1;
      amp *= 0.5;
    }
    return sum / norm;
  }
}

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
