/* Coats: natural colourways. Only the fur / body / outfit changes; eyes, nose, teeth, gold and wood keep their own colours. */
import * as THREE from 'three';

const KEEP = /eye|teeth|tongue|mouth|nose|glow|black|beak|gold|wood|belt|strap|material\.011/i;
const LIGHT = /light|secondary|wing|flap|material\.003/i;
const DARK = /grey|dark|horn|ears|hair|material\.001|material\.010/i;
export const roleOf = name => (KEEP.test(name) ? null : LIGHT.test(name) ? 'light' : DARK.test(name) ? 'dark' : 'main');

const cache = new Map();
/* painted characters: re-dye the clothes in the texture, leave skin and metal alone */
function dye(tex, coat) {
  const img = tex.image; if (!img || !img.width) return tex;
  const key = tex.uuid + coat.id; if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
  const data = x.getImageData(0, 0, c.width, c.height), d = data.data;
  const t = {}, p = {}, col = new THREE.Color(coat.color); col.getHSL(t, THREE.SRGBColorSpace);
  for (let i = 0; i < d.length; i += 4) {
    col.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace).getHSL(p, THREE.SRGBColorSpace);
    const skin = p.h > 0.025 && p.h < 0.11 && p.l > 0.5 && p.l < 0.86;
    if (skin || p.s < 0.22 || p.l < 0.08 || p.l > 0.92) continue;
    col.setHSL(t.h, t.s * Math.min(1, p.s * 1.3), Math.max(0, Math.min(1, p.l * 0.6 + t.l * 0.6)), THREE.SRGBColorSpace).convertLinearToSRGB();
    d[i] = col.r * 255; d[i + 1] = col.g * 255; d[i + 2] = col.b * 255;
  }
  x.putImageData(data, 0, 0);
  const out = new THREE.CanvasTexture(c); out.flipY = tex.flipY; out.colorSpace = tex.colorSpace; out.wrapS = tex.wrapS; out.wrapT = tex.wrapT; out.channel = tex.channel;
  cache.set(key, out); return out;
}
export function applyCoat(mat, coat) {
  const role = roleOf(mat.name || '');
  if (!role) return;
  if (mat.map) mat.map = dye(mat.map, coat);
  else mat.color.set(role === 'main' ? coat.color : coat[role]);
}
