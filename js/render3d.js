/* Three.js renderer: game scene + hero showcase scene (menus). Reads game state, never mutates it. */
import { trailShapes, Scorch, Weather } from './wx3d.js';
import { loadScenery, sceneryMaker, sceneryReady, crate, coinShape, tile, piece, paintFactor } from './scenery.js';
import { buildLandmarks, buildDiorama } from './location.js';
import { islandScenery, stagePads, islandPos } from './map3d.js';
import * as THREE from 'three';
import { GLTFLoader } from '../lib/loaders/GLTFLoader.js';
import { clone } from '../lib/utils/SkeletonUtils.js';
import { mergeGeometries } from '../lib/utils/BufferGeometryUtils.js';
import { WORLDS, ITEMS, ENEMY_TYPES, OLD_GLTF, ANIMALS, TINTS } from './config.js';
import { applyCoat } from './coats.js';
import { GATE, BRICK, CLOSED, WALL } from './stages.js';
import { floorCanvas, stoneCanvas, brickCanvas, gateCanvas, arrowCanvas, rippleCanvas, glowCanvas, skyCanvas, iconCanvas, groundCanvas, labelCanvas, barCanvas, toTex, shade } from './textures.js';
import { mulberry } from './stages.js';

const LIGHT = { grass: 1.8, desert: 1.9, ice: 1.9, lava: 3.2, ocean: 1.8, space: 2.6, haunt: 2.4, city: 1.9 };
LIGHT.candy = LIGHT.grass;
const ANIMS = { idle: ['idle', 'flying_idle'], walk: ['walk', 'run', 'fast_flying', 'flying', 'running_a', 'walking_a'], death: ['death', 'death_a'], dance: ['dance', 'wave', 'yes', 'cheer'] };
const TELE_COL = ['#d27aff', '#5ae0ff', '#ffd23d'];
const MAX_P = 600;
const GROUND = -0.45; // height of the land around the arena
const SW = 17, SH = 13, SCX = 8, SCZ = 6; // showcase diorama size and centre

/* ---------- shared geometry ---------- */
/* a unit block with bevelled upper edges, shaded per face so walls read as solid 3D stone */
function vertexColoredBox() {
  const pos = [], uv = [], col = [], idx = [], b = 0.1;
  const quad = (p, v, shade) => {
    const n = pos.length / 3;
    p.forEach((q, i) => { pos.push(...q); uv.push(...v[i]); col.push(shade, shade, shade); });
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  const h = 0.5, t = 0.5 - b, y = 0.5 - b;
  const ring = (r, yy) => [[-r, yy, r], [r, yy, r], [r, yy, -r], [-r, yy, -r]]; // front-left, front-right, back-right, back-left
  const lo = ring(h, -h), mid = ring(h, y), top = ring(t, h);
  [0.86, 0.72, 0.6, 0.72].forEach((sh, i) => {
    const j = (i + 1) % 4;
    quad([lo[i], lo[j], mid[j], mid[i]], [[0, 0], [1, 0], [1, 1], [0, 1]], sh);
    quad([mid[i], mid[j], top[j], top[i]], [[0, 0.9], [1, 0.9], [0.95, 1], [0.05, 1]], [1.3, 1.12, 0.95, 1.12][i]);
  });
  quad(top, [[0, 0], [1, 0], [1, 1], [0, 1]], 1.05);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/* downloaded models used for the game pieces */
const FLOOR_TILE = { grass: 'd__floor_tile_small', desert: 'h__floor_dirt', ice: 'd__floor_tile_small', city: 'd__floor_tile_large', lava: 'd__floor_tile_small_broken_A', ocean: 'd__floor_wood_small', space: 'd__floor_tile_large', haunt: 'h__floor_dirt' };
FLOOR_TILE.candy = FLOOR_TILE.grass;
/* weather pieces: each a small solid 3D shape with its own silhouette */
function ambientShapes() {
  const flat = (g, x, y, z) => { g.scale(x, y, z); return g; };
  return {
    pollen: flat(new THREE.OctahedronGeometry(0.07, 0), 1, 0.25, 0.6), // petal
    dust: new THREE.DodecahedronGeometry(0.045, 0),
    snow: flat(new THREE.IcosahedronGeometry(0.07, 0), 1, 0.45, 1),
    embers: new THREE.TetrahedronGeometry(0.075, 0),
    bubbles: new THREE.SphereGeometry(0.065, 8, 6),
    stars: new THREE.OctahedronGeometry(0.06, 0),
    fireflies: new THREE.SphereGeometry(0.045, 8, 6)
  };
}
const ITEM_MODEL = { B: 'a__smokebomb', F: 'd__torch_lit', S: 'd__bottle_A_green', H: 'a__shield_badge_color', K: 'n__meteor', R: 'd__key', P: 'a__arrow_bundle', N: 'n__grenade', Z: 'n__crystal', G: 'h__skull', M: 'd__keyring', L: 'n__apple', X: 'a__mug_full', V: 'a__spellbook_closed', T: 'a__crossbow_1handed', Q: 'n__grenade', D: 'p__Dummy_Base', U: 'h__candle' };
const BOOST = { lava: 1.9, space: 1.6, haunt: 1.6 };
const ITEM_PAINT = { Z: '#9fe8ff', K: '#ffa31a' };

/* the "this is you" arrow */
function markCanvas(color) {
  const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d');
  x.beginPath(); x.moveTo(14, 22); x.lineTo(82, 22); x.lineTo(48, 80); x.closePath(); x.lineJoin = 'round';
  x.strokeStyle = '#1a1f45'; x.lineWidth = 16; x.stroke(); x.fillStyle = color; x.strokeStyle = color; x.lineWidth = 5; x.fill(); x.stroke();
  x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(26, 25, 44, 9);
  return c;
}
export class Renderer3D {
  constructor(stage) {
    this.stage = stage;
    this.ren = new THREE.WebGLRenderer({ antialias: !(/Android|iPhone|iPad/i.test(navigator.userAgent) && (navigator.hardwareConcurrency || 4) <= 4), powerPreference: 'high-performance', alpha: false });
    this.canvas = this.ren.domElement;
    this.canvas.id = 'gl';
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none';
    stage.insertBefore(this.canvas, stage.firstChild);
    this.ren.outputColorSpace = THREE.SRGBColorSpace;
    this.ren.toneMapping = THREE.ACESFilmicToneMapping;
    this.ren.toneMappingExposure = 1.08;
    this.ren.shadowMap.type = THREE.PCFShadowMap;
    this.sc = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(40, 1, 1, 160);
    this.sc.fog = new THREE.Fog('#101020', 40, 90);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x556688, 1.8); this.sc.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff4e0, 1.7); this.sun.position.set(6, 14, 9); this.sc.add(this.sun); this.sc.add(this.sun.target);
    this.rim = new THREE.DirectionalLight(0x7ab8ff, 0.6); this.rim.position.set(-8, 8, -6); this.sc.add(this.rim);
    this.torch = new THREE.PointLight(0xffe0a0, 0, 7, 1.6); this.sc.add(this.torch);
    this.worldG = new THREE.Group(); this.gameG = new THREE.Group(); this.showG = new THREE.Group();
    this.mapG = new THREE.Group(); this.mapG.visible = false; this.pads = [];
    this.sc.add(this.worldG, this.gameG, this.showG, this.mapG);
    this.mode = 'showcase'; this.g = null; this.fx = null;
    this.cells = new Map(); this.bm = new Map(); this.fm = new Map(); this.im = new Map(); this.pm = new Map(); this.gimObjs = []; this.dangerPool = [];
    this.inst = null; this.flamePool = []; this.bombPool = []; this.gameRes = []; this.models = new Map(); this.wres = new Map(); this.textures = new Map();
    this.world = -1; this.W = 13; this.H = 11; this.an = 0; this.insets = { top: 0, bottom: 0 }; this.camMode = 'auto'; this.shiftX = 0; this.cb = false; this.rm = false;
    this.pixRatio = 1; this.q = 2; this.qSetting = 'auto'; this.slowAcc = 0; this.slowN = 0; this.lastAdapt = 0;
    this.opt = { shadows: true, scenery: true, weather: true, tilt: 0, bright: 1, danger: true, badges: true, popups: true, tags: true }; this.zoom = 1; this.pan = { x: 0, z: 0 }; this.dark = false; this.ups = 0;
    this.showChar = null; this.showRot = 0; this.showSpin = true; this.cw = 0; this.ch = 0; this.lost = false; this.aoHash = ''; this.noteDom = [];
    this.initShared();
    this.makeOverlay();
    this.setQuality('auto');
    this.canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault(); this.lost = true;
      // most phones give the graphics memory back by themselves; if not, offer a reload instead of a black screen
      setTimeout(() => { const b = document.getElementById('upd'); if (this.lost && b && !document.hidden) { b.textContent = 'Graphics stopped - tap to reload'; b.hidden = false; b.onclick = () => location.reload(); } }, 5000);
    });
    this.canvas.addEventListener('webglcontextrestored', () => { const b = document.getElementById('upd'); if (b && /Graphics/.test(b.textContent)) b.hidden = true; this.lost = false; this.cw = 0; this.world = -1; this.inst = null; if (this.g) this.startGame(this.g, this.fx); });
    new ResizeObserver(() => { this.cw = 0; }).observe(stage);
  }

  /* ---------- shared resources ---------- */
  initShared() {
    this.boxV = vertexColoredBox();
    this.tmpV = new THREE.Vector3();
    this.plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.circle = new THREE.CircleGeometry(0.46, 20).rotateX(-Math.PI / 2);
    this.ringG = new THREE.RingGeometry(0.4, 0.5, 28).rotateX(-Math.PI / 2);
    this.band = new THREE.TorusGeometry(0.45, 0.06, 12, 40).rotateX(Math.PI / 2); this.bandMats = new Map(); // raised, lit team ring
    this.ringThin = new THREE.RingGeometry(0.92, 1, 40).rotateX(-Math.PI / 2);
    this.glowTex = toTex(glowCanvas());
    this.glowMat = new THREE.SpriteMaterial({ map: this.glowTex, color: 0xffa030, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.blobMat = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.32, depthWrite: false });
    this.blobG = new THREE.CircleGeometry(0.38, 16).rotateX(-Math.PI / 2);
    this.bombG = new THREE.SphereGeometry(0.36, 16, 12);
    this.bombM = new THREE.MeshStandardMaterial({ color: '#242a3c', roughness: 0.4, metalness: 0.25, emissive: '#000000' });
    this.fuseG = new THREE.CylinderGeometry(0.035, 0.045, 0.22, 8);
    this.fuseM = new THREE.MeshStandardMaterial({ color: '#caa46a', roughness: 0.7 });
    this.sparkG = new THREE.SphereGeometry(0.08, 8, 8); this.sparkM = new THREE.MeshBasicMaterial({ color: '#ffd23d' });
    this.flameG = new THREE.BoxGeometry(0.92, 0.6, 0.92); this.flameM = new THREE.MeshBasicMaterial({ color: '#ff8f24', transparent: true, opacity: 0.85 });
    this.coreG = new THREE.BoxGeometry(0.55, 0.72, 0.55); this.coreM = new THREE.MeshBasicMaterial({ color: '#fff08a', transparent: true, opacity: 0.95 });
    this.shG = new THREE.SphereGeometry(0.6, 16, 12); this.shGB = new THREE.SphereGeometry(0.95, 16, 12);
    this.shM = new THREE.MeshBasicMaterial({ color: 0xbe82ff, transparent: true, opacity: 0.26, depthWrite: false });
    this.phG = new THREE.SphereGeometry(0.34, 14, 12);
    this.dangerM = new THREE.MeshBasicMaterial({ color: '#ff3b3b', transparent: true, opacity: 0.3, depthWrite: false });
    this.ringMats = new Map(); this.phMats = new Map(); this.iconTex = new Map(); this.itemDefs = {};
    this.rippleTex = toTex(rippleCanvas('#8a6a30'), true);
    this.arrowTex = toTex(arrowCanvas(), true);
    this.gateTex = toTex(gateCanvas(), true);
    // particles: little 3D shards; rising smoke uses a second batch of round puffs
    const batch = (geo, mat) => { const m = new THREE.InstancedMesh(geo, mat, MAX_P); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, new THREE.Color(1, 1, 1)); m.count = 0; m.frustumCulled = false; this.sc.add(m); return m; };
    this.pts = batch(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ toneMapped: false }));
    this.smoke = batch(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.6, depthWrite: false }));
    this.pDummy = new THREE.Object3D(); this.pColor = new THREE.Color();
    const shMat = new THREE.MeshBasicMaterial({ toneMapped: false, vertexColors: true });
    this.shaped = new Map(Object.entries(trailShapes()).map(([k, geo]) => { const m = new THREE.InstancedMesh(geo, shMat, 90); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, new THREE.Color(1, 1, 1)); m.count = 0; m.visible = false; m.frustumCulled = false; this.sc.add(m); return [k, m]; }));
    this.colCache = new Map();
    // shockwave rings
    this.ringPool = []; this.ringMat = new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    // AO overlay
    this.aoCanvas = document.createElement('canvas'); this.aoTex = new THREE.CanvasTexture(this.aoCanvas);
    this.aoMesh = new THREE.Mesh(this.plane, new THREE.MeshBasicMaterial({ map: this.aoTex, transparent: true, depthWrite: false })); this.aoMesh.position.y = 0.012; this.gameG.add(this.aoMesh);
    // ambient dust
    this.ambN = 140; this.ambPos = new Float32Array(this.ambN * 3); this.ambVel = new Float32Array(this.ambN * 3);
    loadScenery().then(ok => { if (ok) this.refreshScenery(); });
    this.ambMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    this.ambShapes = ambientShapes(); this.ambDummy = new THREE.Object3D();
    this.amb = new THREE.InstancedMesh(this.ambShapes.pollen, this.ambMat, this.ambN); this.amb.frustumCulled = false; this.amb.count = 0; this.worldG.add(this.amb);
    this.starPts = null;
    this.scorch = new Scorch(this.gameG); this.wx = new Weather(this.worldG);
  }
  makeOverlay() {
    const d = document.createElement('div'); d.id = 'fxl'; this.stage.appendChild(d); this.overlay = d;
  }

  setQuality(s) {
    this.qSetting = s;
    const mobile = /Android|iPhone|iPad/i.test(navigator.userAgent), weak = (navigator.hardwareConcurrency || 4) <= 4;
    this.q = s === 'low' ? 0 : s === 'medium' ? 1 : s === 'high' ? 2 : (mobile ? (weak ? 0 : 1) : 2);
    this.pixMax = this.pixRatio = Math.min(window.devicePixelRatio || 1, [1.5, 2, 3][this.q] || 2); // sharp on 3x phone screens
    if (this.qSetting === 'auto' && this.pixRatio > 2.5) this.pixMax = this.pixRatio = 2.5;
    this.ups = 0; this.lean = false;
    this.ren.setPixelRatio(this.pixRatio);
    const sh = this.q === 2 && this.opt.shadows;
    if (this.ren.shadowMap.enabled !== sh) { this.ren.shadowMap.enabled = sh; this.sc.traverse(o => { if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.needsUpdate = true; }); } }); }
    this.sun.castShadow = sh;
    if (sh) { this.sun.shadow.mapSize.set(1024, 1024); const s = this.sun.shadow.camera; s.left = -11; s.right = 11; s.top = 10; s.bottom = -10; s.near = 1; s.far = 40; s.updateProjectionMatrix(); this.sun.shadow.bias = -0.0008; }
    this.adaptMin = Math.min(window.devicePixelRatio || 1, this.q === 0 ? 1.25 : 1.75); if (this.fx) this.fx.density = this.q === 0 ? 0.5 : this.q === 1 ? 0.8 : 1;
    this.cw = 0; this.slowAcc = 0; this.slowN = 0;
    if (this.world >= 0) { const w = this.world; this.world = -1; this.buildWorld(w, this.W, this.H); }
  }
  /* swap the simple shapes for real models once props.glb has arrived */
  refreshScenery() {
    if (this.world < 0 || !this.wres.has(this.world)) return;
    this.itemDefs = {};
    this.dirtyWorld = true; this.buildWorld(this.world, this.W, this.H);
    if (this.mode === 'map') { const at = this.mapAt || 0; this.mapKey = ''; this.showMap(at, this.mapArgs); }
    if (this.mode === 'showcase') { this.makePedestal(); this.pedRing.material.color.set(WORLDS[this.world].accent); this.dressShow(this.world); }
    if (this.g) { this.cellHash = ''; for (const m of this.im.values()) this.gameG.remove(m); this.im.clear(); }
  }
  /* player settings that change how the scene looks */
  setOptions(o) {
    const old = this.opt, next = this.opt = { ...old, ...o };
    if (this.fx) this.fx.density = (this.q === 0 ? 0.5 : this.q === 1 ? 0.8 : 1) * (next.fx || 1);
    this.ren.toneMappingExposure = 1.08 * next.bright; this.cw = 0;
    if (old.shadows !== next.shadows) this.setQuality(this.qSetting);
    else if ((old.scenery !== next.scenery || old.weather !== next.weather) && this.world >= 0) { this.dirtyWorld = true; this.buildWorld(this.world, this.W, this.H); if (this.g) this.cellHash = ''; }
    if (old.badges !== next.badges) { for (const m of this.im.values()) this.gameG.remove(m); this.im.clear(); }
  }
  setInsets(top, bottom) { this.insets = { top, bottom }; this.cw = 0; }
  setCamMode(m) { this.camMode = m; this.cw = 0; }

  paint(name, color, map, extra = '') {
    this.kit = this.kit || new Map(); const key = name + '|' + color + '|' + extra;
    if (!this.kit.has(key)) { const m = new THREE.MeshLambertMaterial({ map }); m.color.copy(paintFactor(name, color)); if (extra) m.color.multiplyScalar(+extra); this.kit.set(key, m); }
    return this.kit.get(key);
  }
  /* floor made of separate 3D tiles (one draw call), checkered in the world's two colours */
  floorTiles(w, W, H) {
    const name = FLOOR_TILE[w.id], t = tile(name, true); if (!t) return null;
    const mat = (this.floorMats = this.floorMats || {})[name] || (this.floorMats[name] = new THREE.MeshLambertMaterial({ map: t.map }));
    const mesh = new THREE.InstancedMesh(t.geo, mat, W * H), o = new THREE.Object3D(), boost = BOOST[w.id] || 1, a = paintFactor(name, w.floorA).multiplyScalar(boost), b = paintFactor(name, w.floorB).multiplyScalar(boost);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { o.position.set(x, 0, y); o.scale.set(1, 0.12, 1); o.rotation.y = ((x * 5 + y * 3) % 4) * Math.PI / 2; o.updateMatrix(); mesh.setMatrixAt(y * W + x, o.matrix); mesh.setColorAt(y * W + x, (x + y) % 2 ? b : a); }
    mesh.receiveShadow = this.q === 2; mesh.frustumCulled = false; mesh.userData.tiles = true;
    return mesh;
  }
  makePedestal() {
    if (this.pedestal) this.showG.remove(this.pedestal);
    this.pedestal = new THREE.Group(); this.pedKit = sceneryReady();
    const block = (name, color, w, h, y, fallback) => { const t = tile(name), m = t ? new THREE.Mesh(t.geo, this.paint(name, color, t.map)) : new THREE.Mesh(this.boxV, new THREE.MeshLambertMaterial({ color: fallback })); m.scale.set(w, h, w); m.position.y = y; this.pedestal.add(m); };
    block('d__floor_foundation_allsides', '#46558c', 2.0, 0.26, 0.13, '#46558c');
    block('d__floor_tile_large', '#e8ecff', 1.66, 0.08, 0.3, '#e8ecff');
    if (!this.pedRing) this.pedRing = new THREE.Mesh(new THREE.RingGeometry(1.45, 1.65, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.pedRing.position.y = 0.05; this.pedestal.add(this.pedRing); this.pedestal.position.set(SCX, 0, SCZ); this.showG.add(this.pedestal);
  }

  /* ---------- models ---------- */
  /* how much floor a pose takes (walking and lying dead), measured from the animated vertices */
  measure(root, anims) {
    const pick = w => { for (const n of ANIMS[w]) { const a = anims.find(c => c.name.split('|').pop().toLowerCase() === n); if (a) return a; } return null; };
    const v = new THREE.Vector3(), mixer = new THREE.AnimationMixer(root);
    const pose = (clip, times) => {
      const b = new THREE.Box3();
      for (const at of times) {
        mixer.stopAllAction();
        if (clip) { const a = mixer.clipAction(clip); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.play(); mixer.update(clip.duration * at); }
        root.updateMatrixWorld(true);
        root.traverse(c => {
          if (!c.isMesh || !c.visible) return;
          if (c.isSkinnedMesh) c.skeleton.update();
          const n = c.geometry.attributes.position.count, step = Math.max(1, Math.floor(n / 500));
          for (let i = 0; i < n; i += step) { c.getVertexPosition(i, v); b.expandByPoint(v.applyMatrix4(c.matrixWorld)); }
        });
      }
      return b.isEmpty() ? null : { cx: (b.min.x + b.max.x) / 2, cz: (b.min.z + b.max.z) / 2, y: b.min.y, ex: b.max.x - b.min.x, ez: b.max.z - b.min.z };
    };
    const death = pick('death'), fit = { walk: pose(pick('walk') || pick('idle'), [0.1, 0.35, 0.6, 0.85]), death: death && pose(death, [1]) };
    mixer.stopAllAction(); mixer.uncacheRoot(root); root.updateMatrixWorld(true);
    return fit;
  }
  /* sizes a character for its tile: full height, never wider than a corridor. Long animals are drawn
     a little stockier instead of being shrunk; returns the floor area it covers (half width, half length) */
  fitTile(e, dt, dying) {
    const f = e.fit, o = e.root; if (!f || !o) return null;
    const boss = e.spec.boss, animal = ANIMALS.has(e.spec.model), sf = e.base, W = f.walk;
    const h = Math.max(0.05, e.height * sf), maxW = boss ? 1.3 : 0.96, tall = boss ? 1.4 : e.spec.model === 'Stag' ? 1.18 : 1.06;
    let x, y, z;
    if (animal) { y = tall / h; x = Math.min(y * 1.6, 0.8 / (W.ex * sf)); z = Math.min(y, 1.42 / (W.ez * sf)); }
    else {
      const u = Math.min(boss ? 1.5 : 1.12, maxW / (W.ex * sf), (boss ? 1.4 : 1.15) / (W.ez * sf));
      x = z = u; y = Math.max(u, Math.min(u * 1.7, tall / h)); // squat creatures are stretched up so they can be seen
    }
    const D = f.death || W;
    const d = f.death ? Math.min(1, maxW / (D.ex * sf * x), (boss ? 1.5 : 1.25) / (D.ez * sf * z)) : 1;
    e.lie = dying ? Math.min(1, (e.lie || 0) + dt / 0.6) : 0;
    const t = e.lie, mix = (a, b) => a + (b - a) * t, k = mix(1, d), sx = sf * x * k, sy = sf * y * k, sz = sf * z * k;
    o.scale.set(sx, sy, sz);
    // hovering characters keep their resting height while alive; everyone else stands on their lowest walking point
    const floor = e.hover ? e.minY : Math.min(e.minY, W.y);
    o.position.set(-mix(W.cx, D.cx) * sx, -mix(floor, D.y) * sy, -mix(W.cz, D.cz) * sz);
    return [mix(W.ex, D.ex) * sx / 2, mix(W.ez, D.ez) * sz / 2];
  }
  /* steps a big character away from a wall or crate it would poke into (squeezes only between two of them) */
  keepOut(e, g, half, dt) {
    const p = e.grp.position, x = p.x, z = p.z;
    const solid = (cx, cy) => !g.inb(cx, cy) || g.grid[cy][cx] !== 0;
    const c = Math.abs(Math.cos(e.grp.rotation.y)), s = Math.abs(Math.sin(e.grp.rotation.y));
    const ext = [c * half[0] + s * half[1], s * half[0] + c * half[1]];
    const off = [0, 0]; let squeeze = 1;
    [[x, z, false], [z, x, true]].forEach(([v, w, along], i) => {
      const lines = [...new Set([Math.floor(w + 0.02), Math.ceil(w - 0.02)])];
      const hi = Math.ceil(v - 0.02), lo = Math.floor(v + 0.02);
      const R = lines.some(l => along ? solid(l, hi + 1) : solid(hi + 1, l)) ? hi + 0.49 : Infinity;
      const L = lines.some(l => along ? solid(l, lo - 1) : solid(lo - 1, l)) ? lo - 0.49 : -Infinity;
      if (R - L < ext[i] * 2) { off[i] = (R + L) / 2 - v; squeeze = Math.min(squeeze, (R - L) / (ext[i] * 2)); }
      else if (v + ext[i] > R) off[i] = R - v - ext[i];
      else if (v - ext[i] < L) off[i] = L - v + ext[i];
    });
    const k = Math.min(1, dt * 14);
    e.off = e.off || [0, 0]; e.off[0] += (off[0] - e.off[0]) * k; e.off[1] += (off[1] - e.off[1]) * k;
    e.sq = (e.sq || 1) + (squeeze - (e.sq || 1)) * k;
    p.x += e.off[0]; p.z += e.off[1];
    if (e.root && e.sq < 0.999) { e.root.scale.multiplyScalar(e.sq); e.root.position.multiplyScalar(e.sq); }
  }
  loadModel(name) {
    if (this.models.has(name)) return this.models.get(name);
    const loader = this._loader || (this._loader = new GLTFLoader());
    const done = (g, glb, tex, res) => {
      // skinned meshes: bring bones to their bind pose first, otherwise the bounding box is garbage for rigs with scaled armatures
      g.scene.updateMatrixWorld(true);
      g.scene.traverse(c => { if (c.isSkinnedMesh && c.skeleton) { c.skeleton.update(); c.boundingBox = null; if (c.computeBoundingBox) c.computeBoundingBox(); } });
      const b = new THREE.Box3().setFromObject(g.scene), s = b.getSize(new THREE.Vector3());
      const mx = Math.max(s.x, s.y, s.z);
      const k = ANIMALS.has(name) && s.y > 1e-6 ? (name === 'Stag' ? 1.15 : 0.98) / s.y : name.startsWith('KK_') && s.y > 1e-6 ? 1.08 / s.y : mx > 1e-6 && isFinite(mx) ? 0.88 / mx : 1; // tall humanoids are sized by height
      const anims = g.animations || [];
      res({ name, scene: g.scene, anims, fit: anims.length ? this.measure(g.scene, anims) : null, height: s.y, k, min: isFinite(b.min.y) ? b.min.y : 0, glb, tex });
    };
    const p = new Promise(res => {
      if (OLD_GLTF.includes(name)) {
        loader.load('models/' + name + '.gltf', g => {
          new THREE.TextureLoader().load('models/' + name + '_Texture.png', t => { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; done(g, false, t, res); }, undefined, () => done(g, false, null, res));
        }, undefined, () => res(null));
      } else loader.load('models/' + name + '.glb', g => done(g, true, null, res), undefined, () => res(null));
    });
    this.models.set(name, p);
    p.then(r => { if (!r) this.models.delete(name); }); // a failed download is tried again next time
    return p;
  }
  preload(names) { return Promise.all([...new Set(names)].map(n => this.loadModel(n))); }

  bandMat(c) { if (!this.bandMats.has(c)) this.bandMats.set(c, new THREE.MeshPhongMaterial({ color: c, emissive: new THREE.Color(c).multiplyScalar(0.3), specular: 0xffffff, shininess: 60 })); return this.bandMats.get(c); }
  ringColorMat(c) { if (!this.ringMats.has(c)) this.ringMats.set(c, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85, depthWrite: false })); return this.ringMats.get(c); }
  phMat(c) { if (!this.phMats.has(c)) this.phMats.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 })); return this.phMats.get(c); }
  spriteMat(key, make) { if (!this.iconTex.has(key)) this.iconTex.set(key, new THREE.SpriteMaterial({ map: toTex(make()), transparent: true, depthTest: false, toneMapped: false })); return this.iconTex.get(key); }

  loadCandyCoin() {
    if (this.coinWait) return;
    this.coinWait = this.loadModel('CandyCoin').then(m => {
      if (!m) return;
      let mesh = null; m.scene.updateMatrixWorld(true); m.scene.traverse(c => { if (c.isMesh && !mesh) mesh = c; });
      const geo = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld); geo.computeBoundingBox();
      const s = geo.boundingBox.getSize(new THREE.Vector3()), c = geo.boundingBox.getCenter(new THREE.Vector3()), k = 0.6 / Math.max(s.x, s.y, s.z);
      geo.translate(-c.x, -c.y, -c.z).scale(k, k, k);
      this.candyCoin = { geo, mat: mesh.material };
    });
  }

  /* chocolate crates and striped candy walls for the candy world, scaled to one tile */
  loadCandy() {
    if (this.candyWait) return;
    this.candyWait = Promise.all(['CandyBrick', 'CandyWall'].map(n => this.loadModel(n))).then(list => {
      if (list.some(m => !m)) return;
      this.candyKit = list.map(m => {
        let mesh = null; m.scene.updateMatrixWorld(true); m.scene.traverse(c => { if (c.isMesh && !mesh) mesh = c; });
        const geo = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld); geo.computeBoundingBox();
        const b = geo.boundingBox, s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
        geo.translate(-c.x, -c.y, -c.z).scale(1 / s.x, 1 / s.y, 1 / s.z);
        return { geo, mat: mesh.material };
      });
      this.inst = null; this.cellHash = null; // rebuild the arena with the new blocks
    });
  }

  /* builds a character (hero, enemy or boss) */
  buildChar(spec, opts = {}) {
    const grp = new THREE.Group();
    const e = { grp, root: null, mixer: null, acts: {}, cur: null, mats: [], flash: 0, ang: 0, t: 0, scale: spec.scale || 1, hover: !!spec.hover, sh: null, spec, disposed: false, loaded: false, base: 1 };
    const ph = new THREE.Mesh(this.phG, this.phMat(spec.color || '#fff')); ph.position.y = 0.42; grp.add(ph); e.ph = ph;
    if (!opts.noBlob) {
      const blob = new THREE.Mesh(this.blobG, this.blobMat); blob.position.y = 0.02; blob.scale.setScalar(e.scale > 1 ? 1.6 : 1); grp.add(blob);
      const ring = new THREE.Mesh(this.band, this.bandMat(spec.ring || spec.color || '#fff')); ring.position.y = 0.06; ring.scale.setScalar(e.scale > 1 ? 1.7 : 1); grp.add(ring); e.ring = ring;
    }
    this.loadModel(spec.model).then(m => {
      if (!m || e.disposed) return;
      const o = clone(m.scene), sf = m.k * 1.12 * e.scale;
      o.scale.setScalar(sf); o.position.y = -m.min * sf; e.base = sf; e.minY = m.min; e.height = m.height; e.fit = m.fit && m.fit.walk ? m.fit : null;
      const coat = spec.tint ? TINTS.find(t => t.color === spec.tint) : null;
      o.traverse(c => {
        c.frustumCulled = false;
        if (c.isMesh) {
          if (c.material) {
            c.material = c.material.clone(); c.userData.own = true;
            if (m.tex) c.material.map = m.tex;
            if (coat) applyCoat(c.material, coat);
            if (spec.glow && c.material.emissive) { c.material.emissive.set(spec.glow); c.material.emissiveIntensity = 0.3; }
            c.material.needsUpdate = true; if (c.material.emissive) e.mats.push(c.material); // unlit materials have no emissive
          }
          c.castShadow = this.q === 2;
        }
      });
      grp.remove(ph); grp.add(o); e.root = o; e.loaded = true;
      if (m.anims.length) {
        e.mixer = new THREE.AnimationMixer(o);
        m.anims.forEach(a => { e.acts[a.name.split('|').pop().toLowerCase()] = e.mixer.clipAction(a); });
      }
      if (opts.onLoad) opts.onLoad(e);
    });
    if (spec.icon) {
      const sp = new THREE.Sprite(this.spriteMat('t:' + spec.icon + spec.color, () => iconCanvas(spec.icon, spec.color)));
      sp.scale.set(0.55, 0.55, 1); sp.position.y = 1.35 * Math.max(1, e.scale * 0.9); sp.renderOrder = 12; grp.add(sp); e.icon = sp;
    }
    if (spec.tag) {
      const sp = new THREE.Sprite(this.spriteMat('n:' + spec.tag + spec.color, () => labelCanvas(spec.tag, spec.color)));
      sp.scale.set(0.9, 0.225, 1); sp.position.y = 1.5; sp.renderOrder = 12; grp.add(sp); e.tag = sp;
    }
    return e;
  }
  findAnim(e, want) {
    for (const n of ANIMS[want]) if (e.acts[n]) return e.acts[n];
    if (want === 'idle') return e.acts.walk || Object.values(e.acts)[0];
    if (want === 'walk') return e.acts.idle || Object.values(e.acts)[0];
    return null;
  }
  playAnim(e, want, once) {
    if (!e.mixer) return;
    const a = this.findAnim(e, want); if (!a || e.cur === a) return;
    if (once) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } else { a.setLoop(THREE.LoopRepeat, Infinity); a.clampWhenFinished = false; }
    a.reset().fadeIn(0.14).play(); if (e.cur) e.cur.fadeOut(0.14); e.cur = a;
  }
  disposeChar(e) {
    e.disposed = true;
    if (e.mixer) { e.mixer.stopAllAction(); if (e.root) e.mixer.uncacheRoot(e.root); e.mixer = null; }
    if (e.root) e.root.traverse(c => { if (c.isSkinnedMesh && c.skeleton) c.skeleton.dispose(); if (c.userData.own && c.material) c.material.dispose(); });
    if (e.grp.parent) e.grp.parent.remove(e.grp);
  }

  /* ---------- world dressing ---------- */
  worldRes(wi) {
    if (this.wres.has(wi)) return this.wres.get(wi);
    const w = WORLDS[wi];
    const r = {
      floor: toTex(floorCanvas(w, wi + 1), true), sky: toTex(skyCanvas(w.sky)),
      wall: new THREE.MeshStandardMaterial({ map: toTex(stoneCanvas(w.wall), true), vertexColors: true, roughness: 0.85 }),
      edge: new THREE.MeshStandardMaterial({ map: toTex(stoneCanvas(w.edge), true), vertexColors: true, roughness: 0.9 }),
      brick: new THREE.MeshStandardMaterial({ map: toTex(brickCanvas(w.brick), true), vertexColors: true, roughness: 0.85 }),
      closed: new THREE.MeshStandardMaterial({ color: '#8a2f48', emissive: '#4a1020', emissiveIntensity: 0.5, vertexColors: true, roughness: 0.6 }),
      gate: new THREE.MeshStandardMaterial({ map: this.gateTex, vertexColors: true, roughness: 0.6 }),
      sandM: new THREE.MeshBasicMaterial({ map: this.rippleTex, transparent: true, depthWrite: false, color: shade(w.floorA, 0.6) }),
      props: {}
    };
    r.floor.anisotropy = 8;
    this.wres.set(wi, r); return r;
  }
  groundMat(w) {
    const base = { grass: '#57a843', desert: '#d8b264', ice: '#c3dfee', lava: '#35201f', ocean: '#2b86bd', space: '#171a46', haunt: '#35462f', candy: '#f29ac8' }[w.id];
    const map = toTex(groundCanvas(w.id, base), true); map.repeat.set(30, 30); map.anisotropy = 4;
    return new THREE.MeshLambertMaterial({ map, emissive: w.id === 'lava' || w.id === 'space' ? '#ffffff' : '#000000', emissiveMap: map, emissiveIntensity: 0.35 });
  }
  /* bake static scenery into one mesh per material: dozens of draw calls become a few */
  mergeStatic(root) {
    root.updateMatrixWorld(true);
    const by = new Map(), rest = [];
    root.traverse(o => {
      if (o.isMesh) { let l = by.get(o.material); if (!l) by.set(o.material, l = []); l.push(o.geometry.clone().applyMatrix4(o.matrixWorld)); }
      else if (o.isSprite) rest.push(o);
    });
    const out = [];
    for (const [mat, geos] of by) { const g = mergeGeometries(geos); geos.forEach(x => x.dispose()); if (g) { const m = new THREE.Mesh(g, mat); m.userData.merged = true; out.push(m); } }
    for (const s of rest) { s.getWorldPosition(s.position); s.getWorldScale(s.scale); out.push(s); }
    return out;
  }
  clearGroup(g) { while (g.children.length) g.remove(g.children[0]); }
  buildWorld(wi, W, H) {
    if (this.world === wi && this.W === W && this.H === H && !this.dirtyWorld) return;
    this.dirtyWorld = false;
    const w = WORLDS[wi], r = this.worldRes(wi); this.world = wi; this.W = W; this.H = H;
    const keep = [this.amb];
    for (const c of [...this.worldG.children]) if (!keep.includes(c)) { this.worldG.remove(c); if (c.userData.merged) c.geometry.dispose(); if (c.userData.tiles) c.dispose(); }
    this.sc.background = r.sky;
    const fogC = new THREE.Color(w.sky[1]).multiplyScalar(wi === 3 || wi === 5 || wi === 6 ? 0.6 : 0.95);
    this.sc.fog.color.copy(fogC);
    this.wx.endFlash();
    this.hemi.color.set(w.sky[0]); this.hemi.groundColor.set(w.floorB).lerp(new THREE.Color('#d8d2c8'), 0.65); // mostly neutral, so a grey wolf does not turn grass-green this.hemi.intensity = LIGHT[w.id];
    this.sun.intensity = wi === 3 || wi === 6 || wi === 5 ? 1.5 : 1.7; this.sun.color.set(wi === 3 ? '#ffb070' : wi === 5 ? '#b0a0ff' : '#fff4e0');
    const cx = (W - 1) / 2, cz = (H - 1) / 2;
    let floor = this.floorTiles(w, W, H); const tiled = !!floor;
    if (!floor) {
      r.floor.repeat.set(W / 2, H / 2); r.floor.needsUpdate = true;
      floor = new THREE.Mesh(this.plane, new THREE.MeshLambertMaterial({ map: r.floor }));
      floor.scale.set(W, 1, H); floor.position.set(cx, 0, cz); floor.receiveShadow = true;
    }
    this.worldG.add(floor);
    const ground = new THREE.Mesh(this.plane, r.ground || (r.ground = this.groundMat(w))); ground.scale.set(120, 1, 120); ground.position.set(cx, GROUND, cz); this.worldG.add(ground);
    // the arena itself stands on a stone plinth
    const skirt = new THREE.Mesh(this.boxV, r.edge); const sh = -GROUND - (tiled ? 0.11 : 0.004); skirt.scale.set(W + 0.3, sh, H + 0.3); skirt.position.set(cx, GROUND + sh / 2, cz); this.worldG.add(skirt);
    this.sun.position.set(cx + 6, 14, cz + 9); this.sun.target.position.set(cx, 0, cz); this.sun.target.updateMatrixWorld();
    this.addProps(w, W, H, r); this.setupAmbient(w, W, H);
    if (w.id === 'space') {
      const n = 220, pos = new Float32Array(n * 3), R = mulberry(3);
      for (let i = 0; i < n; i++) { pos[i * 3] = cx + (R() - 0.5) * 90; pos[i * 3 + 1] = 6 + R() * 30; pos[i * 3 + 2] = cz - 25 - R() * 30; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      this.worldG.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 0.5, color: 0xffffff, fog: false })));
    }
    this.disposeCells(); this.aoHash = '';
  }
  addProps(w, W, H, r) {
    const count = !this.opt.scenery || this.q === 0 ? 0 : this.q === 1 ? 20 : 40; if (!count) return;
    const R = mulberry(w.id.length * 31 + 7), cx = (W - 1) / 2, cz = (H - 1) / 2;
    const builtIn = this.propMakers(w, r), batch = new THREE.Group();
    const glow = c => new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    const mk = sceneryMaker(w.id, builtIn, glow) || builtIn;
    const land = new THREE.Group();
    const placed = buildLandmarks(land, w.id, W, H, GROUND, W !== SW, glow); // the menu scene brings its own diorama
    for (const o of this.mergeStatic(land)) { o.userData.prop = true; this.worldG.add(o); }
    for (let i = 0, guard = 0; i < count && guard++ < 400; i++) {
      const a = R() * 6.283, hx = W / 2 + 1.6 + R() * 3.2, hz = H / 2 + 1.6 + R() * 3.2;
      const x = cx + Math.cos(a) * hx * 1.05, z = cz + Math.sin(a) * hz * 1.05;
      if (Math.abs(x - cx) < W / 2 + 1.2 && Math.abs(z - cz) < H / 2 + 1.2) { i--; continue; }
      if (z < -1.5 && z > -5 && Math.abs(x - cx) < W / 2 + 2) { i--; continue; } // that strip belongs to the landmarks
      if (placed.some(([px, pz]) => Math.hypot(px - x, pz - z) < 1.6)) { i--; continue; }
      placed.push([x, z]);
      const o = mk(R, z > cz + H / 2 ? 0.65 : 1); o.position.set(x, GROUND, z); // lower in front, so nothing hides the arena
      o.rotation.y = R() * 6.283; batch.add(o);
    }
    for (const o of this.mergeStatic(batch)) { o.userData.prop = true; this.worldG.add(o); }
  }
  propMakers(w, r) {
    const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });
    const em = (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.9, roughness: 0.4 });
    const P = r.props; const cache = (k, f) => P[k] || (P[k] = f());
    const sprite = c => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); return s; };
    switch (w.id) {
      case 'candy': case 'grass': return R => { const o = new THREE.Group(), s = 0.8 + R() * 0.7; const tr = cache('tr', () => new THREE.CylinderGeometry(0.12, 0.18, 0.8, 6)), co = cache('co', () => new THREE.ConeGeometry(0.7, 1.2, 8)); const m1 = cache('m1', () => std('#6b4a2a')), m2 = cache('m2', () => std('#2f9e4a')), m3 = cache('m3', () => std('#3fb85a'));
        const t = new THREE.Mesh(tr, m1); t.position.y = 0.4; const a = new THREE.Mesh(co, m2); a.position.y = 1.2; const b = new THREE.Mesh(co, m3); b.position.y = 1.8; b.scale.setScalar(0.72); o.add(t, a, b); o.scale.setScalar(s); return o; };
      case 'desert': return R => { const o = new THREE.Group(), s = 0.8 + R() * 0.8; const bd = cache('bd', () => new THREE.CylinderGeometry(0.22, 0.26, 1.5, 8)), ar = cache('ar', () => new THREE.CylinderGeometry(0.13, 0.15, 0.7, 8)), m = cache('m', () => std('#3f9a4a'));
        const b = new THREE.Mesh(bd, m); b.position.y = 0.75; const a1 = new THREE.Mesh(ar, m); a1.position.set(0.32, 0.9, 0); const a2 = new THREE.Mesh(ar, m); a2.position.set(-0.3, 1.15, 0); o.add(b, a1, a2); o.scale.setScalar(s); return o; };
      case 'ice': return R => { const o = new THREE.Group(), s = 0.8 + R() * 1.1; const g = cache('g', () => new THREE.ConeGeometry(0.28, 1.6, 5)), m = cache('m', () => new THREE.MeshStandardMaterial({ color: '#9fe4ff', emissive: '#3aa0d0', emissiveIntensity: 0.5, roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.88 }));
        for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(g, m); c.position.set((i - 1) * 0.35, 0.8 * (1 - i * 0.15), (i % 2) * 0.2); c.scale.setScalar(1 - i * 0.18); c.rotation.z = (i - 1) * 0.15; o.add(c); } o.scale.setScalar(s); return o; };
      case 'lava': return R => { const o = new THREE.Group(); const pg = cache('pg', () => new THREE.CylinderGeometry(0.1, 0.12, 1.6, 6)), bg = cache('bg', () => new THREE.SphereGeometry(0.28, 10, 8)), m = cache('m', () => std('#3a3a44')), f = cache('f', () => em('#ff7a2e'));
        const p = new THREE.Mesh(pg, m); p.position.y = 0.8; const b = new THREE.Mesh(bg, f); b.position.y = 1.7; const s = sprite('#ff7a2e'); s.position.y = 1.7; s.scale.setScalar(1.1); o.add(p, b, s); o.userData.flick = R() * 6; o.userData.glow = s; return o; };
      case 'ocean': return R => { const o = new THREE.Group(); const bg = cache('bg', () => new THREE.CylinderGeometry(0.4, 0.4, 0.8, 12)), cg = cache('cg', () => new THREE.BoxGeometry(0.8, 0.8, 0.8)), m1 = cache('m1', () => std('#8a5a2a')), m2 = cache('m2', () => std('#c4893a'));
        if (R() < 0.5) { const b = new THREE.Mesh(bg, m1); b.position.y = 0.4; o.add(b); } else { const c = new THREE.Mesh(cg, m2); c.position.y = 0.4; o.add(c); } o.scale.setScalar(0.9 + R() * 0.7); return o; };
      case 'space': return R => { const o = new THREE.Group(), h = 1.4 + R() * 1.4; const bg = cache('bg', () => new THREE.BoxGeometry(0.28, 1, 0.28)), m = cache('m', () => std('#3a3f86')), e = cache('e', () => em('#ff4fd8'));
        const b = new THREE.Mesh(bg, m); b.scale.y = h; b.position.y = h / 2; const t = new THREE.Mesh(this.sparkG, e); t.position.y = h + 0.1; t.scale.setScalar(2); const s = sprite('#ff4fd8'); s.position.y = h + 0.1; s.scale.setScalar(0.9); o.add(b, t, s); return o; };
      default: return R => { const o = new THREE.Group(); const pg = cache('pg', () => new THREE.CylinderGeometry(0.06, 0.08, 1.5, 6)), lg = cache('lg', () => new THREE.SphereGeometry(0.2, 10, 8)), tg = cache('tg', () => new THREE.BoxGeometry(0.5, 0.8, 0.14)), m = cache('m', () => std('#3a3a44')), e = cache('e', () => em('#9bff4f')), tm = cache('tm', () => std('#6a6a78'));
        if (R() < 0.6) { const p = new THREE.Mesh(pg, m); p.position.y = 0.75; const l = new THREE.Mesh(lg, e); l.position.y = 1.55; const s = sprite('#9bff4f'); s.position.y = 1.55; s.scale.setScalar(0.8); o.add(p, l, s); } else { const t = new THREE.Mesh(tg, tm); t.position.y = 0.4; t.rotation.z = (R() - 0.5) * 0.3; o.add(t); } return o; };
    }
  }
  setupAmbient(w, W, H) {
    const type = w.amb, cx = (W - 1) / 2, cz = (H - 1) / 2, R = mulberry(11);
    this.ambType = type; this.ambBox = { cx, cz, hx: W / 2 + 4, hz: H / 2 + 4 };
    const n = !this.opt.weather || this.lean || this.q === 0 ? 0 : this.q === 1 ? 70 : this.ambN; this.ambActive = n; this.amb.count = n;
    const col = { pollen: '#fff6b0', dust: '#d8b878', snow: '#ffffff', embers: '#ff9a3a', bubbles: '#9fefff', stars: '#ffffff', fireflies: '#c6ff5a' }[type];
    const lit = { pollen: 0.35, dust: 0.15, snow: 0.45, embers: 0.9, bubbles: 0.35, stars: 0.9, fireflies: 0.9 }[type];
    this.amb.geometry = this.ambShapes[type]; this.ambMat.color.set(col); this.ambMat.emissive.set(col).multiplyScalar(lit);
    for (let i = 0; i < this.ambN; i++) {
      this.ambPos[i * 3] = cx + (R() - 0.5) * this.ambBox.hx * 2; this.ambPos[i * 3 + 1] = R() * 7; this.ambPos[i * 3 + 2] = cz + (R() - 0.5) * this.ambBox.hz * 2;
      const v = { pollen: [0.15, 0.05, 0.1], dust: [0.9, 0.0, 0.2], snow: [0.1, -0.7, 0.1], embers: [0.15, 0.7, 0.1], bubbles: [0.05, 0.5, 0.05], stars: [0, 0, 0], fireflies: [0.2, 0.1, 0.2] }[type];
      this.ambVel[i * 3] = v[0] * (0.5 + R()); this.ambVel[i * 3 + 1] = v[1] * (0.5 + R()); this.ambVel[i * 3 + 2] = v[2] * (0.5 + R());
    }
    this.placeAmbient();
    this.wx.setup(w.id, W, H, this.wxLevel());
  }
  placeAmbient() {
    const d = this.ambDummy, p = this.ambPos, t = this.an, twinkle = this.ambType === 'fireflies' || this.ambType === 'stars';
    for (let i = 0; i < this.ambActive; i++) {
      d.position.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); d.rotation.set(t * 0.7 + i, t * 0.9 + i * 2, i);
      d.scale.setScalar(twinkle ? 0.7 + 0.45 * Math.sin(t * 2.4 + i) : 0.7 + (i % 5) * 0.15);
      d.updateMatrix(); this.amb.setMatrixAt(i, d.matrix);
    }
    this.amb.instanceMatrix.needsUpdate = true;
  }
  wxLevel() { return !this.opt.weather || this.rm || this.lean || this.q === 0 ? 0 : this.q === 1 ? 1 : 2; }
  updateAmbient(dt) {
    if (this.wx.mesh) this.wx.mesh.visible = !this.rm;
    const live = this.mode === 'game';
    if (!this.mapG.visible && !this.rm) this.wx.update(dt, this.an, live ? this.fx : null, this.hemi, live ? { thunder: this.onThunder, bolt: this.onBolt } : {}, this.viewPoint());
    if (!this.ambActive || this.rm) return;
    const b = this.ambBox, p = this.ambPos, v = this.ambVel, t = this.an;
    for (let i = 0; i < this.ambActive; i++) {
      let x = p[i * 3] + v[i * 3] * dt, y = p[i * 3 + 1] + v[i * 3 + 1] * dt, z = p[i * 3 + 2] + v[i * 3 + 2] * dt;
      if (this.ambType === 'fireflies' || this.ambType === 'pollen') { x += Math.sin(t + i) * 0.004; z += Math.cos(t * 0.8 + i) * 0.004; }
      if (y > 7) y = 0.1; if (y < 0) y = 7; if (x > b.cx + b.hx) x -= b.hx * 2; if (x < b.cx - b.hx) x += b.hx * 2; if (z > b.cz + b.hz) z -= b.hz * 2; if (z < b.cz - b.hz) z += b.hz * 2;
      p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z;
    }
    this.placeAmbient();
  }

  /* ---------- game scene ---------- */
  startGame(g, fx) {
    this.wx.endFlash(); this.scorch.clear();
    this.hideMap();
    this.g = g; this.fx = fx; this.mode = 'game'; if (fx) { fx.density = (this.q === 0 ? 0.5 : this.q === 1 ? 0.8 : 1) * (this.opt.fx || 1); fx.theme.brick = WORLDS[g.worldIdx].id === 'space' ? WORLDS[g.worldIdx].brick : '#b0773f'; }
    this.buildWorld(g.worldIdx, g.W, g.H);
    this.clearGame();
    this.showG.visible = false; this.gameG.visible = true; this.focusHero = false; this.introP = null; this.look = null; this.cw = 0;
    this.sun.visible = true;
    // gimmick visuals
    const R = this.worldRes(g.worldIdx);
    for (let y = 0; y < g.H; y++) for (let x = 0; x < g.W; x++) {
      const gi = g.gim[y][x]; if (!gi) continue;
      const o = { t: gi.t, x, y, g: gi };
      const slab = (name, mat, y3) => { const t = tile(name, true), m = new THREE.Mesh(t ? t.geo : this.plane, mat); m.scale.set(0.97, t ? 0.06 : 1, 0.97); m.position.set(x, y3, y); m.receiveShadow = this.q === 2; return m; };
      const skin = (name, color, key, extra) => { const t = tile(name, true); if (!t) return null; this.skins = this.skins || {}; if (!this.skins[key]) { const m = new THREE.MeshStandardMaterial({ map: t.map, roughness: 0.8, ...extra }); m.color.copy(paintFactor(name, color)); this.skins[key] = m; } return this.skins[key]; };
      if (gi.t === 'sand') { o.m = slab('h__floor_dirt', skin('h__floor_dirt', '#c9973f', 'sand') || R.sandM, 0.028); }
      else if (gi.t === 'poison') { const m = (this.poisonM || (this.poisonM = new THREE.MeshBasicMaterial({ color: '#5cff3a', transparent: true, opacity: 0.5, depthWrite: false }))); o.m = new THREE.Mesh(this.circle, m); o.m.position.set(x, 0.02, y); o.m.scale.setScalar(1.9);
        o.b = new THREE.Mesh(this.bubbleG || (this.bubbleG = new THREE.IcosahedronGeometry(0.09, 1)), this.poisonDot || (this.poisonDot = new THREE.MeshBasicMaterial({ color: '#c6ff7a' }))); o.b.position.set(x, 0.1, y); this.gameG.add(o.b); this.gimExtra = (this.gimExtra || []).concat(o.b); }
      else if (gi.t === 'ice') { o.m = slab('d__floor_tile_large', skin('d__floor_tile_large', '#d4f2ff', 'ice', { roughness: 0.08, metalness: 0.35, emissive: '#3a6a88' }) || this.iceM || (this.iceM = new THREE.MeshStandardMaterial({ color: '#c8ecff', roughness: 0.1, metalness: 0.3 })), 0.026); }
      else if (gi.t === 'lava') { o.m = slab('d__floor_tile_small_broken_A', this.lavaMat(0), 0.03); }
      else if (gi.t === 'current') { const p = piece('k__Skeleton_Arrow', 0.8);
        if (p) { o.m = new THREE.Group(); o.arrows = new THREE.Group(); const mat = this.arrowM || (this.arrowM = new THREE.MeshBasicMaterial({ color: '#e6fbff' })); for (const dx of [-0.2, 0.2]) { const ar = new THREE.Mesh(p.geo, mat); ar.scale.set(2.4, 1, 1); ar.rotation.x = Math.PI / 2; ar.position.x = dx; o.arrows.add(ar); } o.m.add(o.arrows); o.m.position.set(x, 0.05, y); }
        else { o.m = slab('', this.curM || (this.curM = new THREE.MeshBasicMaterial({ map: this.arrowTex, transparent: true, depthWrite: false })), 0.02); }
        o.m.rotation.y = [0, -Math.PI / 2, Math.PI, Math.PI / 2][gi.d]; }
      else if (gi.t === 'tele') { const c = TELE_COL[gi.id % 3]; o.m = new THREE.Group(); const ring = new THREE.Mesh(this.ringG, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); ring.scale.setScalar(1.7); ring.position.y = 0.03; const disc = new THREE.Mesh(this.circle, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })); disc.scale.setScalar(1.7); disc.position.y = 0.025; o.m.add(ring, disc); const gr = tile('d__floor_tile_grate', true); if (gr) { const pad = new THREE.Mesh(gr.geo, this.paint('d__floor_tile_grate', c, gr.map)); pad.scale.set(0.96, 0.1, 0.96); pad.position.y = 0.014; o.m.add(pad); } o.ring = ring; o.disc = disc; this.gameRes.push(ring.material, disc.material); o.m.position.set(x, 0, y); }
      else if (gi.t === 'gate') { const sk = tile('d__floor_tile_big_spikes'); o.m = new THREE.Mesh(sk ? sk.geo : this.boxV, sk ? this.paint('d__floor_tile_big_spikes', '#c4c8de', sk.map) : R.gate); o.m.scale.set(0.96, 0.95, 0.96); o.m.position.set(x, -0.5, y); o.m.castShadow = this.q === 2; }
      if (o.m) { this.gameG.add(o.m); this.gimObjs.push(o); }
    }
    if (g.core) { const m = new THREE.Group(), cp = piece('n__crystal', 1.1); const cr = new THREE.Mesh(cp ? cp.geo.clone() : new THREE.OctahedronGeometry(0.42, 0), new THREE.MeshLambertMaterial({ map: cp ? cp.map : null, color: cp ? paintFactor('n__crystal', '#5ae0ff') : '#5ae0ff', emissive: '#2aa0d0', emissiveIntensity: 0.7 })); if (!cp) cr.scale.y = 1.5; cr.position.y = 0.85; const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: '#5ae0ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); gl.scale.setScalar(2.4); gl.position.y = 0.85;
      this.coreBar = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(barCanvas(1, '#5ae0ff')), transparent: true, depthTest: false })); this.coreBar.scale.set(1.1, 0.17, 1); this.coreBar.position.y = 1.7; this.coreBar.renderOrder = 12; this.coreHp = -1;
      m.add(cr, gl, this.coreBar); m.position.set(g.core.x, 0, g.core.y); this.coreMesh = m; this.coreCr = cr; this.gameG.add(m); }
    this.aoMesh.scale.set(g.W, 1, g.H); this.aoMesh.position.set((g.W - 1) / 2, 0.012, (g.H - 1) / 2);
    this.aoCanvas.width = g.W * 24; this.aoCanvas.height = g.H * 24; this.aoHash = '';
    this.dark = !!g.dark; this.chase = null; this.torch.intensity = g.dark ? 2.2 : 0; if (g.dark) { this.hemi.intensity *= 0.4; this.sun.intensity *= 0.4; }
    this.cw = 0;
    this.preloadGame(g);
    this.warmup();
  }
  warmup() {
    const t = new THREE.Group(), s = new THREE.Sprite(this.glowMat);
    t.add(new THREE.Mesh(this.bombG, this.bombM), new THREE.Mesh(this.fuseG, this.fuseM), new THREE.Mesh(this.sparkG, this.sparkM), this.mkFlame(), new THREE.Mesh(this.shG, this.shM), new THREE.Mesh(this.plane, this.dangerM), s, this.mkItem('B'));
    this.gameG.add(t); this.ren.compile(this.sc, this.cam); this.gameG.remove(t);
  }
  mkShield(size) { // three real shield models circle whoever is protected
    const g = new THREE.Group(), pc = piece('a__shield_badge_color', 0.5 * size);
    if (!pc) { g.add(new THREE.Mesh(size > 1 ? this.shGB : this.shG, this.shM)); return g; }
    const mat = this.shieldMat || (this.shieldMat = new THREE.MeshLambertMaterial({ map: pc.map, emissive: 0x6a55cc }));
    for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3, m = new THREE.Mesh(pc.geo, mat); m.position.set(Math.sin(a) * 0.62 * size, 0, Math.cos(a) * 0.62 * size); m.rotation.y = a; g.add(m); }
    return g;
  }
  preloadGame(g) { this.preload(g.ps.map(p => p.model)); }
  lavaMat(s) {
    const lt = tile('d__floor_tile_small_broken_A', true);
    this.lavaMats = this.lavaMats || [0, 1, 2].map(i => new THREE.MeshStandardMaterial({ map: lt ? lt.map : null, color: ['#3b2a2a', '#c0562a', '#ffd06a'][i], emissive: ['#2a0a02', '#ff5a1e', '#ff9a2e'][i], emissiveIntensity: [0.15, 0.8, 1.4][i], roughness: 0.7 }));
    return this.lavaMats[s];
  }
  clearGame() {
    this.disposeCells();
    for (const m of [this.bm, this.fm, this.im]) { m.forEach(o => this.gameG.remove(o)); m.clear(); }
    this.bombPool.forEach(m => m.userData.s.material.dispose()); this.bombPool = []; this.flamePool = [];
    this.gameRes.forEach(o => o.dispose()); this.gameRes = [];
    if (this.coreMesh) this.coreMesh.traverse(o => { if (o.material) { if (o.material.map && o.material.map !== this.glowTex) o.material.map.dispose(); o.material.dispose(); } if (o.isMesh) o.geometry.dispose(); });
    this.pm.forEach(e => this.disposeChar(e)); this.pm.clear();
    if (this.decoy) { this.disposeChar(this.decoy); this.decoy = null; }
    for (const o of this.gimObjs) this.gameG.remove(o.m);
    (this.gimExtra || []).forEach(m => this.gameG.remove(m)); this.gimExtra = []; this.gimObjs = [];
    if (this.coreMesh) { this.gameG.remove(this.coreMesh); this.coreMesh = null; }
    this.dangerPool.forEach(m => { m.visible = false; });
    this.ringPool.forEach(m => { m.visible = false; });
    this.hemi.intensity = LIGHT[WORLDS[Math.max(0, this.world)].id]; this.torch.intensity = 0;
  }
  stopGame() { this.clearGame(); this.dark = false; this.chase = null; this.g = null; this.mode = 'showcase'; this.gameG.visible = false; this.sun.intensity = 1.7; }

  disposeCells() { if (!this.inst) return; if (this.inst.caps) { this.gameG.remove(this.inst.caps); this.inst.caps.dispose(); } for (const m of this.inst) { this.gameG.remove(m); m.dispose(); } this.inst = null; }
  /* walls and bricks are 4 instanced meshes (4 draw calls) instead of one mesh per tile */
  syncCells(g) {
    let hash = g.W + 'x' + g.H + ':';
    for (let y = 0; y < g.H; y++) hash += g.grid[y].join('') + '|';
    if (this.inst && hash === this.cellHash) return;
    this.cellHash = hash;
    const R = this.worldRes(g.worldIdx);
    if (!this.inst || this.inst[0].instanceMatrix.count < g.W * g.H) {
      this.disposeCells();
      const candy = WORLDS[g.worldIdx].id === 'candy';
      if (candy && !this.candyKit) this.loadCandy();
      this.inCandy = candy; if (candy) this.loadCandyCoin();
      const box = (candy && this.candyKit && this.candyKit[0]) || crate(WORLDS[g.worldIdx].id);
      const w = WORLDS[g.worldIdx], stone = tile('d__floor_foundation_allsides'), paint = c => this.paint('d__floor_foundation_allsides', c, stone.map, String(BOOST[w.id] || 1.001));
      this.inst = [R.edge, R.wall, R.brick, R.closed].map((mat, i) => { const kit = i === 2 ? box : i === 1 && candy && this.candyKit ? this.candyKit[1] : stone && { geo: stone.geo, mat: paint([w.edge, w.wall, null, '#d0493a'][i]) }; const m = new THREE.InstancedMesh(kit ? kit.geo : this.boxV, kit ? kit.mat : mat, g.W * g.H); m.frustumCulled = false; this.gameG.add(m); return m; });
      const ct = tile('d__floor_tile_small', true);
      if (ct) {
        const lift = c => paintFactor('d__floor_tile_small', '#' + new THREE.Color(c).lerp(new THREE.Color('#ffffff'), 0.26).getHexString());
        this.capCol = [lift(w.edge), lift(w.wall), lift('#d0493a')];
        const mat = this.capMat || (this.capMat = new THREE.MeshLambertMaterial({ map: ct.map }));
        const c = new THREE.InstancedMesh(ct.geo, mat, g.W * g.H); c.frustumCulled = false; c.count = 0; this.gameG.add(c); this.inst.caps = c;
      }
    }
    const n = [0, 0, 0, 0], caps = this.inst.caps; let nc = 0; const o = this.dummy || (this.dummy = new THREE.Object3D());
    for (let y = 0; y < g.H; y++) for (let x = 0; x < g.W; x++) {
      const v = g.grid[y][x], edge = x === 0 || y === 0 || x === g.W - 1 || y === g.H - 1;
      const i = v === WALL ? (edge ? 0 : 1) : v === BRICK ? 2 : v === CLOSED ? 3 : -1;
      if (i < 0) continue;
      // the wall nearest to the camera stays low so it never hides the bottom row
      const hgt = i === 0 ? (y === g.H - 1 ? 0.3 : 1) : i === 2 ? 0.82 : 0.9, wd = i === 2 ? 0.9 : 0.97;
      o.position.set(x, hgt / 2, y); o.scale.set(wd, hgt, wd); o.rotation.y = i === 2 ? ((x * 7 + y * 13) % 4) * Math.PI / 2 : 0; o.updateMatrix();
      this.inst[i].setMatrixAt(n[i]++, o.matrix);
      if (caps && i !== 2) { o.position.set(x, hgt + 0.035, y); o.scale.set(0.9, 0.1, 0.9); o.rotation.y = ((x * 3 + y * 5) % 4) * Math.PI / 2; o.updateMatrix(); caps.setMatrixAt(nc, o.matrix); caps.setColorAt(nc, this.capCol[i === 0 ? 0 : i === 1 ? 1 : 2]); nc++; }
    }
    if (caps) { caps.count = nc; caps.visible = nc > 0; caps.instanceMatrix.needsUpdate = true; if (caps.instanceColor) caps.instanceColor.needsUpdate = true; caps.receiveShadow = this.q === 2; }
    this.inst.forEach((m, i) => { m.count = n[i]; m.visible = n[i] > 0; m.instanceMatrix.needsUpdate = true; m.castShadow = m.receiveShadow = this.q === 2; });
    if (this.q > 0) this.drawAO(g);
  }
  drawAO(g) {
    const c = this.aoCanvas, x = c.getContext('2d'), s = 24; x.clearRect(0, 0, c.width, c.height);
    x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 10; x.shadowOffsetX = 10000; x.fillStyle = '#000';
    for (let y = 0; y < g.H; y++) for (let xx = 0; xx < g.W; xx++) { const v = g.grid[y][xx]; if (v === WALL || v === BRICK || v === CLOSED) x.fillRect(xx * s - 10000 + 1, y * s + 1, s - 2, s - 2); }
    this.aoTex.needsUpdate = true;
  }

  itemDef(k) {
    if (this.itemDefs[k]) return this.itemDefs[k];
    const it = ITEMS[k], col = it.color, bad = !!it.bad;
    const geos = { B: new THREE.SphereGeometry(0.22, 14, 10), F: new THREE.ConeGeometry(0.2, 0.46, 10), S: new THREE.OctahedronGeometry(0.27, 0), H: new THREE.IcosahedronGeometry(0.25, 0), K: new THREE.BoxGeometry(0.34, 0.34, 0.34), C: new THREE.CylinderGeometry(0.24, 0.24, 0.06, 18).rotateX(Math.PI / 2) };
    let model = k === 'C' ? (this.inCandy && this.candyCoin) || coinShape() : null;
    if (!model && ITEM_MODEL[k]) {
      const p = piece(ITEM_MODEL[k], 0.58);
      if (p) { const m = new THREE.MeshLambertMaterial({ map: p.map, color: p.color, emissive: col, emissiveIntensity: 0.14 }); if (ITEM_PAINT[k]) m.color.copy(paintFactor(ITEM_MODEL[k], ITEM_PAINT[k])); model = { geo: p.geo, mat: m }; }
    }
    const geo = (model && model.geo) || geos[k] || (bad ? new THREE.TetrahedronGeometry(0.3, 0) : new THREE.DodecahedronGeometry(0.24, 0));
    const def = {
      model: !!model, geo, mat: model ? model.mat : new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.6, roughness: 0.3, metalness: 0.25 }),
      glow: new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }),
      spr: new THREE.SpriteMaterial({ map: toTex(iconCanvas(it.icon, col, k === 'C' ? null : k)), transparent: true, depthTest: false, toneMapped: false })
    };
    return (this.itemDefs[k] = def);
  }
  mkItem(k) {
    const d = this.itemDef(k), grp = new THREE.Group();
    const shape = new THREE.Mesh(d.geo, d.mat), glow = new THREE.Mesh(this.ringG, d.glow); glow.position.y = 0.04; glow.scale.setScalar(1.1);
    // a small badge above the model names the power-up at a glance
    const spr = new THREE.Sprite(d.spr); spr.scale.setScalar(d.model ? 0.5 : 0.9); spr.renderOrder = 10; spr.visible = (k !== 'C' || !d.model) && this.opt.badges;
    grp.add(shape, glow, spr); grp.userData = { k, shape, glow, spr }; return grp;
  }
  dangerMesh(i) {
    let m = this.dangerPool[i];
    if (!m) { const t = tile('d__floor_tile_small', true); if (t && !this.dangerM.map) { this.dangerM.map = t.map; this.dangerM.needsUpdate = true; } m = new THREE.Mesh(t ? t.geo : this.plane, this.dangerM); m.scale.set(0.94, t ? 0.06 : 1, 0.94); m.position.y = 0.035; this.gameG.add(m); this.dangerPool[i] = m; }
    return m;
  }
  ringMesh(i) {
    let m = this.ringPool[i];
    if (!m) { m = new THREE.Mesh(this.ringThin, this.ringMat.clone()); m.position.y = 0.08; this.gameG.add(m); this.ringPool[i] = m; }
    return m;
  }

  /* ---------- camera ---------- */
  fitDist(el, W, H, aspect) {
    const cam = this.cam, tgt = new THREE.Vector3((W - 1) / 2, 0, (H - 1) / 2 + 0.2), dir = new THREE.Vector3(0, Math.sin(el), Math.cos(el));
    const top = this.insets.top, bot = this.insets.bottom, hh = this.ch || 600;
    const limY = Math.max(0.35, (hh - top - bot) / hh) * 0.95, limX = 0.95;
    const pts = [[-0.7, 0, -0.7], [W - 0.3, 0, -0.7], [-0.7, 0, H - 0.3], [W - 0.3, 0, H - 0.3], [-0.7, 1.3, -0.7], [W - 0.3, 1.3, -0.7]].map(a => new THREE.Vector3(...a));
    let lo = 4, hi = 90;
    cam.aspect = aspect; cam.updateProjectionMatrix();
    for (let i = 0; i < 22; i++) {
      const d = (lo + hi) / 2; cam.position.copy(tgt).addScaledVector(dir, d); cam.lookAt(tgt); cam.updateMatrixWorld(true);
      let mx = 0, my = 0; for (const p of pts) { const v = p.clone().project(cam); mx = Math.max(mx, Math.abs(v.x)); my = Math.max(my, Math.abs(v.y)); }
      if (mx <= limX && my <= limY) hi = d; else lo = d;
    }
    return hi;
  }
  resize() {
    const w = this.stage.clientWidth, h = this.stage.clientHeight; if (!w || !h) return false;
    this.cw = w; this.ch = h; this.ren.setSize(w, h, false); this.cam.clearViewOffset();
    this.cam.aspect = w / h;
    const W = this.mode === 'game' && this.g ? this.g.W : 9, H = this.mode === 'game' && this.g ? this.g.H : 7; // (showcase uses a fixed camera)
    const tall = h > w * 1.15;
    // phones get a closer camera that scrolls with the hero; two local players must both stay in view
    const small = Math.min(w, h) <= 560, solo = !this.g || this.g.online || this.g.ps.filter(p => p.human >= 0).length < 2;
    this.follow = this.mode === 'game' && this.camMode === 'auto' && solo && (tall || small);
    const el = Math.max(0.75, Math.min(1.5, (this.camMode === 'top' ? 1.46 : this.follow ? 1.13 : 1.0) + this.opt.tilt));
    this.fitD = this.fitDist(el, W, H, w / h); this.fitEl = el;
    if (this.follow) { // upright: about 8 tiles across; sideways: about 8 rows high
      const k = 2 * Math.tan(this.cam.fov * Math.PI / 360), free = Math.max(0.6, (h - this.insets.top - this.insets.bottom) / h);
      const d = tall ? 7.6 / (k * (w / h)) : 7.4 * Math.sin(el) / (k * free);
      this.follow = d < this.fitD * 0.92; if (this.follow) this.fitD = d;
    }
    const dy = (this.insets.top - this.insets.bottom) / 2;
    if (this.mode === 'game') this.cam.setViewOffset(w, h, 0, -dy, w, h); else this.cam.setViewOffset(w, h, -w * this.shiftX, h * (this.shiftY || 0), w, h);
    this.cam.updateProjectionMatrix(); return true;
  }
  /* result screen: glide down to the hero, who stays in the upper part of the screen (left part when held sideways) */
  focusCamera(dt) {
    const cam = this.cam, g = this.g, [px, py] = g.pos(g.ps[g.local || 0]), wide = cam.aspect > 1.15;
    // set every frame: a resize (the HUD going away) must not undo it
    if (wide) cam.setViewOffset(this.cw, this.ch, this.cw * 0.22, 0, this.cw, this.ch); else cam.setViewOffset(this.cw, this.ch, 0, this.ch * 0.27, this.cw, this.ch);
    if (!this.look) { // start from whatever the camera shows now
      this.look = new THREE.Vector3(cam.position.x, 0, cam.position.z - cam.position.y / Math.tan(this.fitEl));
    }
    const k = Math.min(1, dt * 3), el = 0.72, d = wide ? 5 : 6.2;
    this.look.lerp(this.tmpV.set(px, 0.6, py), k);
    cam.position.lerp(this.tmpV.set(px, 0.6 + Math.sin(el) * d, py + Math.cos(el) * d), k);
    cam.lookAt(this.look); this.fogFor(cam.position.distanceTo(this.look));
  }
  /* boss intro: swoop from the arena view down to the boss */
  introCamera(dt) {
    const cam = this.cam, g = this.g, [px, py] = g.pos(this.introP);
    cam.setViewOffset(this.cw, this.ch, 0, this.ch * 0.06, this.cw, this.ch);
    if (!this.look) this.look = new THREE.Vector3(cam.position.x, 0, cam.position.z - cam.position.y / Math.tan(this.fitEl));
    const k = this.rm ? 1 : Math.min(1, dt * 2.6), el = 0.5, d = cam.aspect > 1.15 ? 5.5 : 7;
    this.look.lerp(this.tmpV.set(px, 1, py), k);
    cam.position.lerp(this.tmpV.set(px, 1 + Math.sin(el) * d, py + Math.cos(el) * d), k);
    cam.lookAt(this.look); this.fogFor(cam.position.distanceTo(this.look));
  }
  /* haze starts behind the arena, whatever the camera distance */
  fogFor(d) { const f = this.sc.fog; f.near = this.dark ? Math.max(2, d - 2) : d + 9; f.far = this.dark ? d + 12 : d + 60; }
  /* pinch / wheel / buttons: zoom; two-finger drag: move the view */
  zoomBy(k) { this.zoom = Math.max(0.7, Math.min(2.2, this.zoom * k)); return this.zoom; }
  panBy(dx, dy) { const u = (this.fitD / this.zoom) * 2 * Math.tan(this.cam.fov * Math.PI / 360) / (this.ch || 600), lim = (v, m) => Math.max(-m, Math.min(m, v)); this.pan.x = lim(this.pan.x - dx * u, 6); this.pan.z = lim(this.pan.z - dy * u, 5); }
  resetView() { this.zoom = 1; this.pan.x = this.pan.z = 0; this.chase = null; }
  placeCamera(dt) {
    const cam = this.cam, g = this.g;
    if (this.mode === 'map') return; // the world map flies its own camera (frameMap)
    if (this.mode === 'game' && g && this.introP) return this.introCamera(dt);
    if (this.mode === 'game' && g && this.focusHero && g.ps[g.local || 0]) return this.focusCamera(dt);
    if (this.look) { this.look = null; this.cw = 0; }
    if (this.mode === 'game' && g) {
      const cx = (g.W - 1) / 2, cz = (g.H - 1) / 2 + 0.2, sh = this.fx && this.fx.shake > 0 && !this.rm ? this.fx.shake : 0;
      const jx = sh ? (Math.random() - 0.5) * sh * 0.7 : 0, jz = sh ? (Math.random() - 0.5) * sh * 0.7 : 0;
      const el = this.fitEl;
      if ((this.follow || this.camMode === 'chase' || this.zoom > 1.08) && g.ps[g.local || 0]) {
        const p = g.ps[g.local || 0], [px, py] = g.pos(p), d = (this.follow || this.camMode !== 'chase' ? this.fitD : this.fitD * 0.6) / this.zoom;
        const halfW = d * Math.tan(cam.fov * Math.PI / 360) * cam.aspect;
        const clampX = v => (g.W + 0.4) <= halfW * 2 ? cx : Math.max(halfW - 0.7, Math.min(g.W - 0.3 - halfW, v));
        const free = (this.ch - this.insets.top - this.insets.bottom) / this.ch; // part of the screen not covered by HUD / buttons
        const halfH = d * Math.tan(cam.fov * Math.PI / 360) * free / Math.sin(el);
        const clampZ = v => (g.H + 0.4) <= halfH * 2 ? cz : Math.max(halfH - 0.9, Math.min(g.H - 0.1 - halfH, v));
        const tx = clampX(px), tz = clampZ(py), k = Math.min(1, dt * 7);
        this.chase = this.chase || new THREE.Vector3(tx, 0, tz); this.chase.x += (tx - this.chase.x) * k; this.chase.z += (tz - this.chase.z) * k;
        const ax = this.chase.x + this.pan.x + jx, az = this.chase.z + this.pan.z + jz;
        cam.position.set(ax, Math.sin(el) * d, az + Math.cos(el) * d); cam.lookAt(ax, 0, az); this.fogFor(d);
      } else {
        const d = this.fitD / this.zoom, ax = cx + this.pan.x + jx, az = cz + this.pan.z + jz;
        this.chase = null; cam.position.set(ax, Math.sin(el) * d, az + Math.cos(el) * d); cam.lookAt(ax, 0, az); this.fogFor(d);
      }
      if (this.g.dark && g.ps[g.local || 0]) { const [px, py] = g.pos(g.ps[g.local || 0]); this.torch.position.set(px, 1.6, py); }
    } else {
      const cx = SCX, cz = SCZ, asp = this.cam.aspect, d = asp < 0.8 ? 8.2 : 6.2;
      cam.position.set(cx, 2.1, cz + d); cam.lookAt(cx, 0.95, cz); this.fogFor(d);
    }
  }

  /* ---------- campaign world map ---------- */
  showMap(worldIdx, o) {
    this.wx.endFlash();
    this.mapArgs = o;
    if (this.world < 0 || this.W !== SW) this.buildWorld(worldIdx, SW, SH);
    this.mode = 'map'; this.gameG.visible = false; this.showG.visible = false; this.worldG.visible = false; this.mapG.visible = true;
    this.hemi.intensity = LIGHT[WORLDS[worldIdx].id]; this.torch.intensity = 0; this.cw = 0;
    this.sc.background = this.worldRes(worldIdx).sky;
    const key = o.unlocked + '|' + sceneryReady() + '|' + WORLDS.map((w, i) => [0, 1, 2, 3].map(k => o.stars(i * 4 + k)).join('')).join('');
    if (this.mapKey !== key) {
      this.mapKey = key; this.disposeMap(); this.pads = [];
      WORLDS.forEach((w, i) => {
        const open = i * 4 < o.unlocked, holder = new THREE.Group(), raw = islandScenery(i, open);
        for (const m of this.mergeStatic(raw)) holder.add(m);
        holder.position.copy(islandPos(i)); this.mapG.add(holder);
        for (const p of stagePads(i, o.unlocked, o.stars)) {
          this.mapG.add(p.grp); this.pads.push(p);
          if (p.boss && p.open) { const b = this.buildChar({ model: o.boss(i), color: w.accent, ring: w.accent, scale: 0.85 }, { noBlob: true, onLoad: c => this.playAnim(c, 'idle') }); b.grp.position.set(0, 0.45, 0); p.grp.add(b.grp); p.char = b; }
        }
      });
    }
    if (this.mapAt == null) this.mapSnap = true;
    this.mapAt = worldIdx;
  }
  disposeMap() {
    for (const p of this.pads) if (p.char) this.disposeChar(p.char);
    this.mapG.traverse(c => { if (c.userData.merged) c.geometry.dispose(); if (c.isSprite) { c.material.map.dispose(); c.material.dispose(); } });
    this.mapG.clear();
  }
  hideMap() { if (!this.mapG.visible) return; this.mapG.visible = false; this.worldG.visible = true; this.mapAt = null; }
  frameMap(dt) {
    const cam = this.cam, c = islandPos(this.mapAt || 0), asp = cam.aspect, el = 0.66, d = asp < 0.62 ? 28 : asp < 0.8 ? 23 : asp < 1.3 ? 19 : 17;
    const k = this.mapSnap || this.rm ? 1 : Math.min(1, dt * 3.2); this.mapSnap = false;
    // held sideways the world card sits on the right: show the island in the space left of it
    if (asp > 1.3) cam.setViewOffset(this.cw, this.ch, this.cw * 0.16, 0, this.cw, this.ch); else cam.clearViewOffset();
    this.look = this.look || new THREE.Vector3(c.x, 0, c.z);
    this.look.lerp(this.tmpV.set(c.x, 0, c.z + (asp < 1.3 ? 2 : 0.8)), k);
    cam.position.set(this.look.x, Math.sin(el) * d, this.look.z + Math.cos(el) * d); cam.lookAt(this.look);
    this.sun.position.set(this.look.x + 6, 14, this.look.z + 9); this.sun.target.position.copy(this.look);
    this.fogFor(d + 6);
    for (const p of this.pads) {
      if (p.char && p.char.mixer) p.char.mixer.update(dt);
      if (p.marker) p.marker.rotation.y = this.an * 1.2 + p.stage;
      p.grp.position.y = p.current ? Math.abs(Math.sin(this.an * 3)) * 0.25 : 0;
    }
    for (let i = 0; i < this.noteDom.length; i++) this.noteDom[i].style.display = 'none';
    for (const n of this.dots || []) n.style.display = 'none';
  }
  /* which stage pad is under a tap (client coordinates) */
  mapPick(cx, cy) {
    if (this.mode !== 'map') return -1;
    const r = this.canvas.getBoundingClientRect(), v = this.tmpV; let best = -1, bd = 52;
    for (const p of this.pads) {
      v.set(p.grp.position.x, 0.7, p.grp.position.z).project(this.cam);
      if (v.z > 1) continue;
      const d = Math.hypot((v.x * 0.5 + 0.5) * r.width + r.left - cx, (-v.y * 0.5 + 0.5) * r.height + r.top - cy);
      if (d < bd) { bd = d; best = p.stage; }
    }
    return best;
  }
  /* a small hop when a hero picks something up */
  hop(x, y) { for (const [p, e] of this.pm) { if (p.human >= 0 && Math.abs(p.cx - x) <= 1 && Math.abs(p.cy - y) <= 1) e.hop = 0.32; } }

  /* ---------- per-frame ---------- */
  adapt(raw, now) {
    if (raw > 1 || this.mode !== 'game') return; // over a second: the app was in the background
    this.slowAcc += raw; this.slowN++;
    if (this.slowN < 60 && !(this.slowAcc > 3 && this.slowN >= 8)) return; // very slow phones are judged after 3 seconds
    const avg = this.slowAcc / this.slowN; this.slowAcc = 0; this.slowN = 0;
    // resolution steps down only when clearly slow, and may come back twice; no camera reset, so nothing jumps
    let next = this.pixRatio;
    if (avg > 0.026 && this.pixRatio > this.adaptMin) next = Math.max(this.adaptMin, this.pixRatio - 0.2);
    else if (avg < 0.0175 && this.pixRatio < this.pixMax && this.ups < 2 && now - this.lastAdapt > 8000) { next = Math.min(this.pixMax, this.pixRatio + 0.2); this.ups++; }
    // still slow at the lowest resolution: on "auto" also drop shadows and weather for this session
    else if (avg > 0.034 && this.qSetting === 'auto' && !this.lean && now - this.lastAdapt > 4000) this.goLean();
    if (next !== this.pixRatio && now - this.lastAdapt > 4000) { this.pixRatio = next; this.ren.setPixelRatio(next); this.lastAdapt = now; }
  }
  goLean() {
    this.lean = true; this.ambActive = 0; this.amb.count = 0; this.wx.dispose(); if (this.fx) this.fx.density = 0.5;
    if (this.ren.shadowMap.enabled) { this.ren.shadowMap.enabled = false; this.sun.castShadow = false; this.sc.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.needsUpdate = true; }); }); }
  }
  /* where the middle of the screen meets the ground */
  viewPoint() { const d = this.cam.getWorldDirection(this.tmpV); if (d.y > -0.05) return null; const k = this.cam.position.y / -d.y; return { x: this.cam.position.x + d.x * k, z: this.cam.position.z + d.z * k }; }
  punchNow() { this.punchAt = performance.now(); }
  screenOf(x, z, y = 0) {
    const v = this.tmpV.set(x, y, z).project(this.cam), r = this.canvas.getBoundingClientRect();
    return v.z > 1 ? null : [r.left + (v.x * 0.5 + 0.5) * r.width, r.top + (-v.y * 0.5 + 0.5) * r.height];
  }
  frame(dt, raw) {
    if (this.lost) return;
    this.an += dt;
    if (!this.cw) if (!this.resize()) return;
    this.adapt(raw || dt, performance.now());
    if (this.mode === 'game' && this.g) this.frameGame(dt); else if (this.mode === 'map') this.frameMap(dt); else this.frameShow(dt);
    this.placeCamera(dt);
    this.updateAmbient(dt);
    const k = (performance.now() - (this.punchAt || -1e4)) / 700, punch = k < 1 && this.mode === 'game' && !this.rm ? 1 + 0.09 * Math.sin(Math.PI * k) : 1;
    if (punch !== this.cam.zoom) { this.cam.zoom = punch; this.cam.updateProjectionMatrix(); }
    this.ren.render(this.sc, this.cam);
    this.updateOverlay();
    if (punch !== 1) { this.cam.zoom = 1; this.cam.updateProjectionMatrix(); this.cam.zoom = 1; }
  }

  frameGame(dt) {
    const g = this.g, an = this.an;
    this.gameG.visible = true; this.showG.visible = false;
    this.syncCells(g);
    // gimmicks
    this.arrowTex.offset.x -= dt * 0.9;
    for (const o of this.gimObjs) {
      if (o.t === 'lava') { const s = g.lavaState(o.g); o.m.material = this.lavaMat(s); const ls = s ? 0.95 : 0.68; o.m.scale.x = o.m.scale.z = ls; if (s === 1) this.lavaMats[1].emissiveIntensity = 0.6 + 0.5 * Math.sin(an * 14); if (s === 2) this.lavaMats[2].emissiveIntensity = 1.3 + 0.3 * Math.sin(an * 20); }
      else if (o.t === 'current' && o.arrows) { o.arrows.position.z = 0.25 - ((an * 0.9 + (o.x + o.y) * 0.25) % 0.5); }
      else if (o.t === 'tele') { o.ring.rotation.y = an * 2; o.ring.scale.setScalar(1.6 + 0.12 * Math.sin(an * 4)); o.disc.material.opacity = 0.3 + 0.15 * Math.sin(an * 5); }
      else if (o.t === 'poison') { o.b.position.y = 0.1 + 0.08 * Math.abs(Math.sin(an * 2 + o.x)); o.b.position.x = o.x + 0.18 * Math.sin(an + o.y); o.b.position.z = o.y + 0.18 * Math.cos(an * 1.3 + o.x); }
      else if (o.t === 'gate') { const s = g.gateState(o.g), closed = g.grid[o.y][o.x] === GATE; const target = closed ? 0.5 : s === 1 ? 0.12 + 0.12 * Math.sin(an * 16) : -0.5; o.m.position.y += (target - o.m.position.y) * Math.min(1, dt * 14); }
    }
    if (this.coreMesh && g.core) { this.coreCr.rotation.y = an * 1.5; this.coreCr.position.y = 0.85 + Math.sin(an * 2) * 0.08; if (this.coreHp !== g.core.hp) { this.coreHp = g.core.hp; this.coreBar.material.map.image = barCanvas(g.core.hp / g.core.max, g.core.hp > 3 ? '#5ae0ff' : '#ff5d5d'); this.coreBar.material.map.needsUpdate = true; } }
    // danger tiles
    let di = 0; const pulse = k => 0.2 + 0.32 * (0.5 + 0.5 * Math.sin(an * (8 + k * 14)));
    this.dangerM.color.set(this.cb ? '#2f8bff' : '#ff3b3b');
    for (const [k, t] of g.hz) {
      if (t < 0 || t > 1.25) continue; const x = k % g.W, y = (k / g.W) | 0, gi = g.gim[y][x]; if (gi && gi.t === 'lava') continue;
      if (!this.opt.danger) break;
      const m = this.dangerMesh(di++); m.visible = true; m.position.x = x; m.position.z = y;
    }
    this.dangerM.opacity = pulse(0.5);
    for (let i = di; i < this.dangerPool.length; i++) this.dangerPool[i].visible = false;
    // bombs
    let keep = new Set();
    for (const b of g.bombs) {
      keep.add(b); let m = this.bm.get(b);
      const fresh = !m;
      if (!m) { m = this.bombPool.pop(); if (m) { this.gameG.add(m); this.bm.set(b, m); } }
      if (!m) { m = new THREE.Group(); const bp = piece('a__smokebomb', 0.72); const s = new THREE.Mesh(bp ? bp.geo : this.bombG, bp ? new THREE.MeshLambertMaterial({ map: bp.map, color: '#a9a9cc' }) : this.bombM.clone()); const f = new THREE.Mesh(this.fuseG, this.fuseM); f.position.set(0.14, 0.38, 0); f.rotation.z = -0.45; const sp = new THREE.Mesh(this.sparkG, this.sparkM); sp.position.set(0.22, 0.49, 0); const gl = new THREE.Sprite(this.glowMat.clone()); gl.scale.setScalar(1.2); gl.position.y = 0.3; const bl = new THREE.Mesh(this.blobG, this.blobMat); bl.position.y = -0.34; m.add(s, f, sp, gl, bl); if (bp) { f.visible = false; sp.position.set(0.05, 0.42, 0); } m.userData = { s, sp, gl }; s.castShadow = this.q === 2; this.gameG.add(m); this.bm.set(b, m); }
      m.position.set(b.x, 0.36, b.y);
      const thrown = b.o && b.o.boss;
      if (b.hop) { // in the air: from the thrower to the target in an arc, leaving a trail
        const d = b.hop.d || 0.35, k = Math.max(0, Math.min(1, 1 - b.hop.t / d)), px = b.hop.x + (b.x - b.hop.x) * k, pz = b.hop.y + (b.y - b.hop.y) * k, h = 0.36 + Math.sin(k * Math.PI) * (d > 0.5 ? 2.4 : 1.4);
        m.position.set(px, h, pz); m.rotation.x = k * Math.PI * 2;
        if (this.fx && k > 0 && Math.random() < dt * 40) this.fx.add(px, pz, h, 1, thrown ? '#c46bff' : '#ffb347', { sp: 0.15, up: 0, g: 0, life: 0.35, spread: 0.08 });
      } else m.rotation.x = 0;
      if (fresh && b.hop && thrown) { const e = this.pm.get(b.o); if (e) e.hop = 0.32; } // the boss jumps as it throws
      const ph = 1 + 0.14 * Math.sin(an * (b.t < 1 ? 20 : 12)); m.scale.setScalar(ph);
      m.userData.sp.visible = Math.sin(an * 28) > 0;
      m.userData.s.material.emissive.set(b.remote ? '#ff2f8a' : b.pierce ? '#caa000' : b.t < 0.8 ? '#ff2a00' : thrown ? '#7a1fd0' : '#000'); m.userData.s.material.emissiveIntensity = b.t < 0.8 ? 0.5 + 0.5 * Math.sin(an * 30) : 0.6;
      m.userData.gl.material.opacity = b.t < 1.2 || thrown ? 0.55 : 0.12;
      if (this.fx && b.t > 0 && Math.random() < dt * 14 * this.fx.density) this.fx.add(b.x + 0.22, b.y, 0.9, 1, '#ffd23d', { sp: 0.5, up: 1.2, g: 3, life: 0.35, spread: 0.05 });
    }
    this.sweep(this.bm, keep, this.bombPool);
    keep = new Set();
    for (const f of g.flames) {
      keep.add(f); let m = this.fm.get(f);
      if (!m) { m = this.flamePool.pop(); if (m) { this.gameG.add(m); this.fm.set(f, m); } }
      if (!m) { m = this.mkFlame(); this.gameG.add(m); this.fm.set(f, m); }
      m.position.set(f.x, 0.34, f.y); const k = Math.min(1, f.t * 3.5), fl = 1 + 0.14 * Math.sin(an * 26 + f.x * 3 + f.y * 5); m.scale.set(0.95 * k + 0.1, (0.35 + 0.65 * k) * fl, 0.95 * k + 0.1); m.rotation.y = an * 4 + f.x;
    }
    this.sweep(this.fm, keep, this.flamePool);
    keep = new Set();
    for (let y = 0; y < g.H; y++) for (let x = 0; x < g.W; x++) {
      const it = g.items[y][x]; if (!it) continue; const k = y * g.W + x; keep.add(k);
      let m = this.im.get(k);
      if (!m || m.userData.k !== it) { if (m) this.gameG.remove(m); m = this.mkItem(it); this.gameG.add(m); this.im.set(k, m); }
      const u = m.userData, ph = an * 4 + x; m.position.set(x, 0, y);
      u.shape.position.y = 0.5 + Math.sin(ph) * 0.09; if (it === 'C' && coinShape()) u.shape.rotation.set(-0.85, Math.sin(ph * 0.6) * 0.75, 0); else u.shape.rotation.y = an * 2.2; u.spr.position.y = 1.12 + Math.sin(ph) * 0.05; u.glow.scale.setScalar(1.1 + 0.18 * Math.sin(an * 5 + y));
    }
    this.sweep(this.im, keep);
    // rings
    const rings = this.fx ? this.fx.rings : [];
    for (let i = 0; i < Math.max(rings.length, this.ringPool.length); i++) {
      const r = rings[i]; if (!r) { if (this.ringPool[i]) this.ringPool[i].visible = false; continue; }
      const m = this.ringMesh(i), k = 1 - r.t / r.m; m.visible = true; m.position.x = r.x; m.position.z = r.z; m.scale.setScalar(0.3 + r.r1 * k); m.material.color.set(r.c); m.material.opacity = (1 - k) * 0.85;
    }
    // characters
    const won = g.result === 'win';
    keep = new Set();
    for (const p of g.ps) {
      keep.add(p); let e = this.pm.get(p);
      if (!e) {
        const spec = { model: p.model, color: p.color, ring: p.color, tint: p.tint, scale: p.scale, hover: p.hover || p.flying, glow: p.boss ? '#440818' : null, boss: !!p.boss, icon: p.etype ? p.etype.icon : p.boss ? 'crown' : null, tag: (g.mode === 'coop' || g.mode === 'battle') && !p.boss && (p.human >= 0 || p.type === 'rival') ? p.name : null };
        e = this.buildChar(spec); this.pm.set(p, e); this.gameG.add(e.grp);
      }
      const [x, y] = g.pos(p), lift = (p.hover || p.flying) ? 0.28 + Math.sin(an * 5 + p.id) * 0.05 : 0;
      let hopY = 0, sq = 1;
      const party = won && p.human >= 0 && p.alive && !this.rm;
      e.vt = party ? (e.vt || 0) + dt : 0;
      if (party) { hopY = Math.abs(Math.sin(e.vt * 6.5)) * 0.3; sq = 1 + (hopY < 0.06 ? -0.1 : 0.05); }
      if (e.hop > 0) { e.hop = Math.max(0, e.hop - dt); const q = Math.sin((1 - e.hop / 0.32) * Math.PI); hopY = q * 0.35; sq = 1 + q * 0.14; }
      e.grp.position.set(x, lift + hopY, y); e.grp.scale.set(2 - sq, sq, 2 - sq);
      const dv = (this.focusHero && p === g.ps[g.local || 0]) || p === this.introP ? [0, 1] : [[0, -1], [1, 0], [0, 1], [-1, 0]][p.dir] || [0, 1]; // on the result screen: face the camera
      let da = Math.atan2(dv[0], dv[1]) - e.ang; da = Math.atan2(Math.sin(da), Math.cos(da)); e.ang += da * Math.min(1, dt * 13);
      const turn = party ? e.vt % 1.9 : 0; e.grp.rotation.y = e.ang + (turn > 1.15 ? (turn - 1.15) / 0.75 * Math.PI * 2 : 0);
      const dying = !p.alive;
      const star = this.focusHero && p === g.ps[g.local || 0]; // the result screen looks at the hero
      e.grp.visible = star || p.alive || p.deathT < 1.5;
      e.down = dying ? Math.min(1, (e.down || 0) + dt / 0.45) : 0;
      // a hovering or flying character falls to the floor when it is knocked out
      if (dying) e.grp.position.y *= Math.max(0, 1 - e.down * 1.6);
      const half = this.fitTile(e, dt, dying);
      if (half) this.keepOut(e, g, half, dt);
      if (dying) this.playAnim(e, 'death', true);
      else if ((won && p.human >= 0 || p === this.introP) && this.findAnim(e, 'dance')) this.playAnim(e, 'dance');
      else this.playAnim(e, p.mv && g.speedOf(p) > 0 ? 'walk' : 'idle');
      if (e.ring) { e.ring.visible = p.alive; if (p.human >= 0) e.ring.scale.setScalar(1.18 + 0.08 * Math.sin(an * 5)); }
      if (e.icon) e.icon.visible = p.alive;
      if (e.tag) e.tag.visible = p.alive;
      // a bobbing arrow over your own hero, drawn through walls, so you never lose sight of them
      const mine = p.human >= 0 && (!g.online || p === g.ps[g.local || 0]);
      if (mine && !e.mark) { e.mark = new THREE.Sprite(this.spriteMat('me:' + p.human, () => markCanvas(p.human ? '#4fd8ff' : '#ffe14a'))); e.mark.scale.set(0.46, 0.46, 1); e.mark.renderOrder = 20; e.grp.add(e.mark); }
      if (e.mark) { e.mark.visible = p.alive && !won && !this.focusHero && !this.introP; e.mark.position.y = (e.tag ? 1.95 : 1.62) + Math.abs(Math.sin(an * 3.5)) * 0.14; }
      if (p.sh > 0 && !e.sh) { e.sh = this.mkShield(e.scale > 1 ? 1.6 : 1); e.sh.position.y = 0.55 * e.scale; e.grp.add(e.sh); }
      if (e.sh) { e.sh.visible = p.sh > 0 && p.alive; e.sh.rotation.y = an * 1.8; }
      // status tint: frozen / flash
      const frozen = p.frozen > 0; e.flash = Math.max(0, e.flash - dt);
      if (e.mats.length) { const f = e.flash > 0 ? e.flash * 4 : 0; for (const m of e.mats) { if (frozen) { m.emissive.set('#69c8ff'); m.emissiveIntensity = 0.7; } else if (f > 0) { m.emissive.set('#ffffff'); m.emissiveIntensity = f; } else if (p.boss) { m.emissive.set('#440818'); m.emissiveIntensity = 0.3 + (p.rush ? 0.5 : 0); } else if (p.stun > 0) { m.emissive.set('#ffe27a'); m.emissiveIntensity = 0.4 * (0.5 + 0.5 * Math.sin(an * 20)); } else if (p.inv > 0 && p.alive) { m.emissive.set('#ffffff'); m.emissiveIntensity = 0.07 + 0.05 * Math.sin(an * 8); } else if (m.emissiveIntensity !== 0) { m.emissiveIntensity = 0; } } }
      if (e.mixer) e.mixer.update(frozen || p.stun > 0 ? 0 : dt);
    }
    for (const [k, e] of this.pm) if (!keep.has(k)) { this.disposeChar(e); this.pm.delete(k); }
    this.syncDecoy(g, dt);
    this.scorch.sync(this.fx ? this.fx.scorch : new Map(), g, this.q > 0);
    this.updateParticles();
  }
  syncDecoy(g, dt) {
    const d = g.decoy;
    if (this.decoy && this.decoy.of !== d) { this.disposeChar(this.decoy); this.decoy = null; }
    if (!d) return;
    if (!this.decoy) {
      const e = this.decoy = this.buildChar({ model: d.model, color: '#e879f9', ring: '#e879f9' }, { onLoad: c => { c.root.traverse(o => { if (o.isMesh && o.material) { o.material.transparent = true; o.material.opacity = 0.55; } }); this.playAnim(c, 'idle'); } });
      e.of = d; e.grp.position.set(d.cx, 0, d.cy); this.gameG.add(e.grp);
    }
    if (this.decoy.mixer) this.decoy.mixer.update(dt);
  }
  flashAt(x, y) { for (const [p, e] of this.pm) { const [px, py] = this.g ? this.g.pos(p) : [0, 0]; if (Math.abs(px - x) < 0.9 && Math.abs(py - y) < 0.9) e.flash = 0.25; } }
  sweep(map, keep, pool) { for (const [k, m] of map) if (!keep.has(k)) { this.gameG.remove(m); map.delete(k); if (pool) pool.push(m); } }
  rgb(c) { let v = this.colCache.get(c); if (!v) { const k = new THREE.Color(c); v = [k.r, k.g, k.b]; this.colCache.set(c, v); } return v; }
  updateParticles() {
    const a = this.fx ? this.fx.parts : [], o = this.pDummy, col = this.pColor; let n = 0, ns = 0;
    for (const m of this.shaped.values()) m.count = 0;
    for (let i = 0; i < a.length && i < MAX_P; i++) {
      const p = a[i], f = Math.max(0, Math.min(1, p.t / (p.m || 1))), special = p.sh && this.shaped.get(p.sh);
      if (special) { // shaped pieces keep their face towards the camera and only rock a little
        if (special.count >= 90) continue;
        o.position.set(p.wx, p.wy, p.wz); o.rotation.set(-0.85, Math.sin(this.an * 4 + p.m * 9 + p.wx * 3) * 0.6, Math.sin(p.wx * 7 + p.wz * 5) * 0.5);
        o.scale.setScalar(0.062 * p.s * Math.min(1, f * 2.5)); o.updateMatrix(); special.setColorAt(special.count, col.set(p.c || '#fff')); special.setMatrixAt(special.count++, o.matrix);
        continue;
      }
      const puff = p.g < 0, mesh = puff ? this.smoke : this.pts, k = puff ? ns++ : n++;
      o.position.set(p.wx, p.wy, p.wz); o.rotation.set(i + this.an * 4, i * 2 + this.an * 3, 0);
      o.scale.setScalar(puff ? 0.09 * p.s * (1.7 - f) * Math.min(1, f * 4) : 0.065 * p.s * (0.35 + f)); o.updateMatrix();
      mesh.setMatrixAt(k, o.matrix); mesh.setColorAt(k, col.set(p.c || '#fff'));
    }
    for (const m of this.shaped.values()) { m.visible = m.count > 0; if (m.visible) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } }
    for (const [m, c] of [[this.pts, n], [this.smoke, ns]]) { m.count = c; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
  /* explosion flame: a burst of crystal shards, orange outside and yellow inside */
  mkFlame() {
    const m = new THREE.Group(), p = piece('n__crystal', 1), geo = p ? p.geo : this.flameG;
    const add = (mat, sx, sy, ry, y) => { const c = new THREE.Mesh(geo, mat); c.scale.set(sx, sy, sx); c.rotation.y = ry; c.position.y = y; m.add(c); };
    add(this.flameM, 1, 0.85, 0, 0); add(this.flameM, 0.8, 0.65, 2.1, -0.04); add(this.coreM, 0.58, 1.1, 1.2, 0.04);
    const gl = new THREE.Sprite(this.glowMat); gl.scale.setScalar(2); gl.position.y = 0.2; m.add(gl);
    return m;
  }
  updateOverlay() {
    const tx = this.fx && this.mode === 'game' ? this.fx.texts : [], v = new THREE.Vector3(), w = this.cw, h = this.ch;
    if (this.fontW !== w) { this.fontW = w; this.overlay.style.fontSize = Math.max(12, Math.min(26, w / 26)) + 'px'; }
    for (let i = 0; i < (this.opt.popups ? tx.length : 0); i++) {
      const t = tx[i]; let d = this.noteDom[i];
      if (!d) { d = document.createElement('div'); d.className = 'ft'; this.overlay.appendChild(d); this.noteDom[i] = d; }
      v.set(t.wx, t.wy, t.wz).project(this.cam);
      if (v.z > 1) { d.style.display = 'none'; continue; }
      if (d._s !== t.s) { d.textContent = t.s; d._s = t.s; d._w = 0; } if (d._c !== t.c) { d.style.color = t.c; d._c = t.c; }
      d.style.display = ''; d.style.opacity = Math.min(1, t.t * 2.2);
      if (!d._w) d._w = d.offsetWidth;
      const half = d._w / 2 + 6, sx = (v.x * 0.5 + 0.5) * w; // a long message near the edge is pulled back inside the screen
      d.style.transform = 'translate(' + (half * 2 < w ? Math.max(half, Math.min(w - half, sx)) : w / 2).toFixed(1) + 'px,' + ((-v.y * 0.5 + 0.5) * h).toFixed(1) + 'px) translate(-50%,-50%)';
    }
    for (let i = this.opt.popups ? tx.length : 0; i < this.noteDom.length; i++) this.noteDom[i].style.display = 'none';
    this.markOffscreen(v, w, h);
  }
  /* zoomed camera: show a dot on the screen edge for every enemy that is out of view */
  markOffscreen(v, w, h) {
    const dots = this.dots || (this.dots = []); let n = 0;
    if (this.opt.tags && this.mode === 'game' && this.g && (this.follow || this.camMode === 'chase')) {
      for (const p of this.g.ps) {
        if (!p.alive || !p.ai) continue;
        const [x, y] = this.g.pos(p); v.set(x, 0.5, y).project(this.cam);
        const sx = (v.x * 0.5 + 0.5) * w, sy = (-v.y * 0.5 + 0.5) * h;
        if (sx >= 0 && sx <= w && sy >= this.insets.top && sy <= h - this.insets.bottom) continue;
        let d = dots[n]; if (!d) { d = dots[n] = document.createElement('div'); d.className = 'off'; this.overlay.appendChild(d); }
        d.style.display = ''; d.style.transform = 'translate(' + (Math.max(6, Math.min(w - 22, sx - 8))).toFixed(0) + 'px,' + (Math.max(this.insets.top, Math.min(h - this.insets.bottom - 16, sy - 8))).toFixed(0) + 'px)';
        n++;
      }
    }
    for (let i = n; i < dots.length; i++) dots[i].style.display = 'none';
  }

  /* ---------- showcase (menus) ---------- */
  setShowcase(spec, worldIdx, o = {}) {
    this.hideMap();
    this.wx.endFlash();
    this.focusHero = false; this.look = null;
    this.mode = 'showcase'; this.gameG.visible = false; this.showG.visible = true;
    this.shiftX = o.shiftX || 0; this.showSpin = o.spin !== false; this.cw = 0;
    if (this.world !== worldIdx || this.W !== SW || this.H !== SH) { this.clearGame(); this.buildWorld(worldIdx, SW, SH); }
    this.shiftY = o.shiftY || 0; this.showHidden = !!o.hide;
    this.hemi.intensity = LIGHT[WORLDS[worldIdx].id]; this.torch.intensity = 0;
    if (!this.pedestal || this.pedKit !== sceneryReady()) this.makePedestal();
    this.pedRing.material.color.set(WORLDS[worldIdx].accent);
    this.dressShow(worldIdx);
    if (spec) {
      const key = spec.model + '|' + spec.tint + '|' + spec.color;
      if (this.showKey !== key) {
        this.showKey = key; this.showRot = 0; if (this.showChar) this.disposeChar(this.showChar);
        const e = this.buildChar({ model: spec.model, color: spec.color, ring: spec.color, tint: spec.tint, hover: spec.hover, scale: ANIMALS.has(spec.model) ? 1.0 : 1.3 }, { noBlob: true, onLoad: (c) => { this.playAnim(c, 'idle'); } });
        e.grp.position.set(SCX, 0.34 + (spec.hover ? 0.35 : 0), SCZ); this.showChar = e; this.showG.add(e.grp);
      }
    }
  }
  dressShow(wi) {
    const key = wi + '|' + sceneryReady();
    if (this.dioKey === key) return;
    this.dioKey = key;
    if (this.dio) { this.showG.remove(this.dio); this.dio.traverse(c => { if (c.userData.merged) c.geometry.dispose(); }); }
    this.dio = new THREE.Group();
    const raw = new THREE.Group(), glow = c => new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    buildDiorama(raw, WORLDS[wi].id, SCX, SCZ, glow);
    for (const o of this.mergeStatic(raw)) this.dio.add(o);
    this.showG.add(this.dio);
  }
  cheer() { if (this.showChar && this.findAnim(this.showChar, 'dance')) { this.playAnim(this.showChar, 'dance'); clearTimeout(this._cheer); this._cheer = setTimeout(() => this.showChar && this.playAnim(this.showChar, 'idle'), 2200); } if (this.fx) this.fx.add(SCX, SCZ, 1, 24, '#ffd23d', { sp: 2.5, up: 4, life: 1.1 }); }
  spin(dx) { this.showRot += dx; }
  frameShow(dt) {
    this.gameG.visible = false; this.showG.visible = !this.showHidden;
    if (this.showChar) {
      this.showChar.grp.rotation.y = this.showRot + (this.showSpin ? Math.sin(this.an * 0.7) * 0.4 : 0); if (this.showChar.mixer) this.showChar.mixer.update(dt);
      if (this.showChar.spec.hover) this.showChar.grp.position.y = 0.7 + Math.sin(this.an * 2) * 0.06;
    }
    if (this.pedRing) this.pedRing.scale.setScalar(1 + 0.05 * Math.sin(this.an * 2));
    if (this.showChar && !this.showHidden && !this.rm && this.fx && (this.trailT = (this.trailT || 0) + dt) > 0.13) {
      this.trailT = 0; const a = this.an * 2.1; this.fx.trail(this.showChar.spec.model, SCX + Math.cos(a) * 1.1, SCZ - 0.75 + Math.sin(a) * 0.3); // behind the hero, never over its feet
    }
    this.updateParticles();
    for (let i = 0; i < this.noteDom.length; i++) this.noteDom[i].style.display = 'none';
    for (const d of this.dots || []) d.style.display = 'none';
  }
}
