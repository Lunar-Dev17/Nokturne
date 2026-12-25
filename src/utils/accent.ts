const DEFAULT_ACCENT = '#f4f4f5';
function rgbToHsl(r: number, g: number, b: number): [
  number,
  number,
  number
] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h * 360, s * 100, l * 100];
}
export function extractAccentFromDataUrl(dataUrl?: string | null): Promise<string> {
  if (!dataUrl)
    return Promise.resolve(DEFAULT_ACCENT);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 24;
        canvas.height = 24;
        const ctx = canvas.getContext('2d');
        if (!ctx)
          return resolve(DEFAULT_ACCENT);
        ctx.drawImage(img, 0, 0, 24, 24);
        const { data } = ctx.getImageData(0, 0, 24, 24);
        let bestH = 190;
        let bestS = 80;
        let bestScore = -1;
        for (let i = 0; i < data.length; i += 4) {
          const [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
          if (l < 14 || l > 88 || s < 18)
            continue;
          const score = s * (1 - Math.abs(l - 55) / 60);
          if (score > bestScore) {
            bestScore = score;
            bestH = h;
            bestS = s;
          }
        }
        if (bestScore < 0)
          return resolve(DEFAULT_ACCENT);
        const clampedS = Math.min(92, Math.max(58, Math.round(bestS)));
        resolve(`hsl(${Math.round(bestH)}, ${clampedS}%, 62%)`);
      }
      catch {
        resolve(DEFAULT_ACCENT);
      }
    };
    img.onerror = () => resolve(DEFAULT_ACCENT);
    img.src = dataUrl;
  });
}
export function applyLunarAccent(color: string) {
  document.documentElement.style.setProperty('--lunar-accent', color || DEFAULT_ACCENT);
}
