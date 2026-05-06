export interface ManifoldFrame {
  mfcc: Float32Array;
  px: number;
  py: number;
  centroid: number;
  spread: number;
  energy: number;
  age: number;
  time: number;
}

export class ManifoldEngine {
  public v1: number[] = [];
  public v2: number[] = [];
  public mean: number[] = [];
  private readonly dim = 20;

  private vnorm(v: number[]): number[] {
    const n = Math.sqrt(v.reduce((s, x) => s + x * x, 0));
    if (n < 1e-9) return v;
    return v.map((x) => x / n);
  }

  private matVec(mat: Float64Array, vec: number[]): Float64Array {
    const out = new Float64Array(this.dim);
    for (let i = 0; i < this.dim; i++) {
      for (let j = 0; j < this.dim; j++) {
        out[i] += mat[i * this.dim + j] * vec[j];
      }
    }
    return out;
  }

  public recomputePCA(frameBuf: ManifoldFrame[]): void {
    const n = frameBuf.length;
    if (n < 12) return;

    const mean = new Float64Array(this.dim);
    for (const f of frameBuf) {
      for (let i = 0; i < this.dim; i++) mean[i] += f.mfcc[i];
    }
    for (let i = 0; i < this.dim; i++) mean[i] /= n;

    const cov = new Float64Array(this.dim * this.dim);
    for (const f of frameBuf) {
      const centered = Array.from(f.mfcc).map((v, i) => v - mean[i]);
      for (let i = 0; i < this.dim; i++) {
        for (let j = 0; j < this.dim; j++) {
          cov[i * this.dim + j] += centered[i] * centered[j];
        }
      }
    }
    for (let k = 0; k < this.dim * this.dim; k++) cov[k] /= n - 1;

    let v1 = new Array(this.dim).fill(0).map((_, i) => (i === 0 ? 1 : (Math.random() - 0.5) * 0.01));
    v1 = this.vnorm(v1);
    for (let it = 0; it < 45; it++) {
      const av = Array.from(this.matVec(cov, v1));
      const nv = this.vnorm(av);
      if (!nv.every((x) => isFinite(x))) break;
      v1 = nv;
    }

    const mv = this.matVec(cov, v1);
    let lam1 = v1.reduce((s, x, i) => s + x * mv[i], 0);
    if (!isFinite(lam1)) lam1 = 0;

    const cov2 = new Float64Array(this.dim * this.dim);
    for (let i = 0; i < this.dim; i++) {
      for (let j = 0; j < this.dim; j++) {
        cov2[i * this.dim + j] = cov[i * this.dim + j] - lam1 * v1[i] * v1[j];
      }
    }

    let v2 = new Array(this.dim).fill(0).map((_, i) => (i === 1 ? 1 : (Math.random() - 0.5) * 0.01));
    v2 = this.vnorm(v2);
    for (let it = 0; it < 45; it++) {
      const av = Array.from(this.matVec(cov2, v2));
      const nv = this.vnorm(av);
      if (!nv.every((x) => isFinite(x))) break;
      v2 = nv;
    }

    if (v1.every((x) => isFinite(x)) && v2.every((x) => isFinite(x))) {
      this.v1 = v1;
      this.v2 = v2;
      this.mean = Array.from(mean);
    }
  }

  public project(mfcc: Float32Array): [number, number] {
    if (!this.v1.length || !this.mean.length) {
      return [mfcc[1] * 0.08, mfcc[2] * 0.08];
    }
    const centered = Array.from(mfcc).map((v, i) => v - this.mean[i]);
    const pc1 = centered.reduce((s, v, i) => s + v * this.v1[i], 0);
    const pc2 = centered.reduce((s, v, i) => s + v * this.v2[i], 0);

    if (!isFinite(pc1) || !isFinite(pc2)) {
      return [mfcc[1] * 0.08, mfcc[2] * 0.08];
    }
    return [pc1, pc2];
  }
}