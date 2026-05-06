export class AudioProcessor {
  private readonly nFilters = 40;
  private readonly nMfcc = 20;
  private readonly minHz = 80;
  private readonly maxHz = 8000;
  private melFilters: Float32Array[] = [];

  private hz2mel(hz: number): number { return 2595 * Math.log10(1 + hz / 700); }
  private mel2hz(m: number): number { return 700 * (Math.pow(10, m / 2595) - 1); }

  public buildMelFilters(fftSize: number, sr: number): void {
    const bins = fftSize / 2;
    const lo = this.hz2mel(this.minHz);
    const hi = this.hz2mel(Math.min(this.maxHz, sr / 2));
    const pts: number[] = [];

    for (let i = 0; i <= this.nFilters + 1; i++) {
      const m = lo + ((hi - lo) * i) / (this.nFilters + 1);
      pts.push(Math.floor((this.mel2hz(m) / (sr / 2)) * bins));
    }

    this.melFilters = [];
    for (let m = 1; m <= this.nFilters; m++) {
      const f = new Float32Array(bins);
      const [l, c, r] = [pts[m - 1], pts[m], pts[m + 1]];
      for (let k = l; k < c; k++) f[k] = c > l ? (k - l) / (c - l) : 0;
      for (let k = c; k < r; k++) f[k] = r > c ? (r - k) / (r - c) : 0;
      this.melFilters.push(f);
    }
  }

  public computeMFCC(fftData: Uint8Array): Float32Array {
    const mel = this.melFilters.map((f) => {
      let s = 0;
      for (let i = 0; i < f.length; i++) s += f[i] * (fftData[i] / 255) ** 2;
      return Math.log(Math.max(s, 1e-10));
    });

    const out = new Float32Array(this.nMfcc);
    const N = mel.length;
    for (let k = 0; k < this.nMfcc; k++) {
      let s = 0;
      for (let n = 0; n < N; n++) {
        s += mel[n] * Math.cos((Math.PI * k * (n + 0.5)) / N);
      }
      out[k] = s;
    }
    return out;
  }

  public spectralCentroid(fftData: Uint8Array, sr: number, fftSize: number): number {
    let num = 0, den = 0;
    for (let i = 1; i < fftData.length; i++) {
      const hz = (i * sr) / fftSize;
      const mag = fftData[i] / 255;
      num += hz * mag; den += mag;
    }
    return den > 0 ? num / den : 0;
  }

  public spectralSpread(fftData: Uint8Array, sr: number, fftSize: number, centroid: number): number {
    let num = 0, den = 0;
    for (let i = 1; i < fftData.length; i++) {
      const hz = (i * sr) / fftSize;
      const mag = fftData[i] / 255;
      num += Math.pow(hz - centroid, 2) * mag;
      den += mag;
    }
    return den > 0 ? Math.sqrt(num / den) : 0;
  }
}