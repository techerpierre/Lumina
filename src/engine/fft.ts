const HANN_SIZE = 1024;
const HANN = new Float32Array(HANN_SIZE);
for (let i = 0; i < HANN_SIZE; i++) {
  HANN[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (HANN_SIZE - 1)));
}

/** FFT radix-2 en place. `re` et `im` ont une longueur puissance de deux. */
export function fftRadix2(re: Float32Array, im: Float32Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      const ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
  }

  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wlenRe = Math.cos(ang);
    const wlenIm = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wRe = 1;
      let wIm = 0;
      const half = len >> 1;
      for (let j = 0; j < half; j++) {
        const uRe = re[i + j];
        const uIm = im[i + j];
        const oRe = re[i + j + half];
        const oIm = im[i + j + half];
        const vRe = oRe * wRe - oIm * wIm;
        const vIm = oRe * wIm + oIm * wRe;
        re[i + j] = uRe + vRe;
        im[i + j] = uIm + vIm;
        re[i + j + half] = uRe - vRe;
        im[i + j + half] = uIm - vIm;
        const nextRe = wRe * wlenRe - wIm * wlenIm;
        wIm = wRe * wlenIm + wIm * wlenRe;
        wRe = nextRe;
      }
    }
  }
}

/** Spectre d'amplitude (bins positifs) d'une trame, fenêtre de Hann. */
export function magnitudeSpectrum(frame: Float32Array): Float32Array {
  const n = frame.length;
  const re = new Float32Array(n);
  const im = new Float32Array(n);
  const window = n === HANN_SIZE ? HANN : null;
  for (let i = 0; i < n; i++) {
    const w = window ? window[i] : 0.5 * (1 - Math.cos((2 * Math.PI * i) / (n - 1)));
    re[i] = frame[i] * w;
  }
  fftRadix2(re, im);
  const m = n >> 1;
  const mag = new Float32Array(m);
  for (let k = 0; k < m; k++) mag[k] = Math.hypot(re[k], im[k]);
  return mag;
}
