/* Headings as real extruded 3D letters: three.js TextGeometry with a downloaded font,
 * rendered once per text into a picture and swapped into the page. Falls back to plain text. */
import * as THREE from 'three';
import { FontLoader } from '../lib/loaders/FontLoader.js';
import { TextGeometry } from '../lib/geometries/TextGeometry.js';

const STYLES = { white: ['#ffffff', '#9fb4ff', '#38468f'], gold: ['#fff2a8', '#ff9a14', '#8a3d00'], red: ['#ffc0c8', '#ff3355', '#6e0a22'], green: ['#d6ffd9', '#35cf6a', '#0d5c2c'] };
const SIZE = 100, cache = new Map();
let font = null, ren = null, broken = false;

export const ready = new FontLoader().loadAsync(new URL('../lib/fonts/helvetiker_bold.typeface.json', import.meta.url).href)
  .then(f => { font = f; }).catch(() => { broken = true; });

const covers = text => Array.from(text).every(c => c === ' ' || font.data.glyphs[c]);

/* returns { url, ratio } or null */
export function textPicture(text, style = 'white') {
  if (!font || broken || !text || !covers(text)) return null;
  const key = style + '|' + text; if (cache.has(key)) return cache.get(key);
  try {
    if (!ren) { ren = new THREE.WebGLRenderer({ antialias: true, alpha: true }); ren.setPixelRatio(1); }
    const [top, bottom, side] = STYLES[style] || STYLES.white;
    const geo = new TextGeometry(text, { font, size: SIZE, depth: 34, height: 34, curveSegments: 5, bevelEnabled: true, bevelThickness: 6, bevelSize: 3.2, bevelSegments: 3 });
    geo.computeBoundingBox();
    const b = geo.boundingBox, pos = geo.attributes.position, col = new Float32Array(pos.count * 3), a = new THREE.Color(bottom), z = new THREE.Color(top), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) { c.lerpColors(a, z, Math.min(1, Math.max(0, pos.getY(i) / (SIZE * 0.75)))); col.set([c.r, c.g, c.b], i * 3); }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.translate(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, -17);
    const face = new THREE.MeshBasicMaterial({ vertexColors: true }), edge = new THREE.MeshLambertMaterial({ color: side });
    const mesh = new THREE.Mesh(geo, [face, edge]); mesh.rotation.set(-0.3, 0, 0);
    const sc = new THREE.Scene(); sc.add(mesh, new THREE.AmbientLight('#ffffff', 1.6));
    const sun = new THREE.DirectionalLight('#ffffff', 1.8); sun.position.set(-0.6, 0.7, 1); sc.add(sun);
    const w = Math.ceil(b.max.x - b.min.x) + 24, h = Math.ceil(b.max.y - b.min.y) + 40;
    const k = Math.min(1, 1400 / w) * 0.9;
    const cam = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, -500, 500); cam.position.z = 100;
    ren.setSize(Math.round(w * k), Math.round(h * k), false);
    ren.render(sc, cam);
    const out = { url: ren.domElement.toDataURL(), ratio: h / SIZE };
    geo.dispose(); face.dispose(); edge.dispose();
    if (cache.size > 160) cache.clear();
    cache.set(key, out); return out;
  } catch (e) { broken = true; return null; }
}

/* turn the text nodes of one element into 3D pictures, keeping icons beside them */
function dress(el) {
  if (el.dataset.t3d === 'off') return;
  const style = el.matches('.res h1') ? (el.style.color.includes('bad') ? 'red' : 'gold') : el.matches('.sname, .mapcard h2, .iname, .logo .l1, .logo .l2') ? 'gold' : 'white';
  const px = parseFloat(getComputedStyle(el).fontSize) || 20;
  for (const n of Array.from(el.childNodes)) {
    if (n.nodeType !== 3) continue;
    const text = n.textContent.replace(/\s+/g, ' ').trim(); if (!text) continue;
    const p = textPicture(text, style); if (!p) continue;
    const img = document.createElement('img'); img.className = 't3d'; img.alt = text; img.src = p.url; img.draggable = false;
    img.style.height = (px * p.ratio).toFixed(1) + 'px';
    n.replaceWith(img);
  }
}
const SELECT = 'h1, h2, h3, .sname, .iname, .logo .l1, .logo .l2';
export function watch(root) {
  ready.then(() => {
    const scan = () => { for (const el of root.querySelectorAll(SELECT)) dress(el); };
    new MutationObserver(scan).observe(root, { childList: true, subtree: true, characterData: true });
    scan();
  });
}
