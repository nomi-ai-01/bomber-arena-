// The offline list in sw.js must name every model and sound the game can ask for.
import fs from 'node:fs';
import { allModelNames, modelFiles } from '../js/config.js';
const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const list = n => JSON.parse(sw.match(new RegExp('const ' + n + '=(\\[[^\\]]*\\])'))[1]);
const have = new Set([...list('CORE'), ...list('ASSETS')]);
const need = [...allModelNames().flatMap(modelFiles)];
for (const d of ['js', 'lib', 'lib/loaders', 'lib/utils', 'lib/fonts', 'lib/geometries', 'sounds', 'thumbs', 'props', 'ui', 'ui/ic', 'ui/pw', 'ui/ed', 'ui/skin'])
  for (const f of fs.readdirSync(new URL('../' + d, import.meta.url))) if (/\.(js|json|mp3|webp|glb|png)$/.test(f)) need.push(d + '/' + f);
const missing = need.filter(u => !have.has(u)), ghost = [...have].filter(u => u !== './' && !fs.existsSync(new URL('../' + u, import.meta.url)));
console.log('files', need.length, 'missing', missing, 'not found', ghost);
process.exit(missing.length || ghost.length ? 1 : 0);
