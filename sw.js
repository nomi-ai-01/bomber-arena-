/* Bomber Arena service worker
 * ONE place to bump the version: V (keep in sync with VERSION in js/config.js).
 * - code (html/js/css/json): network-first, cache fallback -> updates arrive on the next load
 * - models, lib, images: cache-first -> instant + offline (the page asks for everything after
 *   each start, see FILL below; Settings > Download for offline does the same and shows the result)
 */
const V='7.0.0',C='bomber-'+V;
// models live in their own cache so a code update does not force players to download them again.
// Change MODELS only when a file inside models/ changes.
const MODELS='bomber-models-5';
const CORE=["./", "index.html", "privacy.html", "delete-account.html", "style.css", "manifest.json", "icon.svg", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "js/main.js", "js/config.js", "js/coats.js", "ui/pw/dash.webp", "ui/pw/shield.webp", "ui/pw/freeze.webp", "ui/pw/remote.webp", "ui/pw/kick.webp", "ui/pw/leap.webp", "ui/pw/ghost.webp", "ui/pw/pierce.webp", "ui/pw/mega.webp", "ui/pw/throw.webp", "ui/pw/line.webp", "ui/pw/magnet.webp", "ui/pw/decoy.webp", "ui/pw/rain.webp", "js/icons.js", "js/i18n.js", "js/storage.js", "js/stages.js", "js/engine.js", "js/ai.js", "js/fx.js", "js/juice.js", "js/wx3d.js", "js/audio.js", "js/map3d.js", "js/story.js", "js/text3d.js", "lib/loaders/FontLoader.js", "lib/geometries/TextGeometry.js", "lib/fonts/helvetiker_bold.typeface.json", "ui/logo.webp", "js/input.js", "js/pro.js", "js/ui.js", "js/selftest.js", "js/render3d.js", "js/render2d.js", "js/textures.js", "js/levels.js", "js/online.js", "js/net.js", "js/netsync.js", "lib/supabase.js", "js/season.js", "js/extras.js", "js/scenery.js", "js/location.js", "props/props.glb", "props/game.glb", "ui/awards.webp", "ui/daily.webp", "ui/event.webp", "ui/modes.webp", "ui/ranks.webp", "ui/season.webp", "ui/shop.webp", "ui/splash.webp", "ui/ic/adown.webp", "ui/ic/aup.webp", "ui/ic/back.webp", "ui/ic/bolt.webp", "ui/ic/bomb.webp", "ui/ic/boom.webp", "ui/ic/boot.webp", "ui/ic/camera.webp", "ui/ic/cart.webp", "ui/ic/check.webp", "ui/ic/clock.webp", "ui/ic/close.webp", "ui/ic/coin.webp", "ui/ic/crown.webp", "ui/ic/daily.webp", "ui/ic/dash.webp", "ui/ic/decoy.webp", "ui/ic/down.webp", "ui/ic/download.webp", "ui/ic/flame.webp", "ui/ic/fullscreen.webp", "ui/ic/fuse.webp", "ui/ic/gamepad.webp", "ui/ic/ghost.webp", "ui/ic/gift.webp", "ui/ic/globe.webp", "ui/ic/glove.webp", "ui/ic/heart.webp", "ui/ic/hero.webp", "ui/ic/heroes.webp", "ui/ic/hex.webp", "ui/ic/home.webp", "ui/ic/info.webp", "ui/ic/left.webp", "ui/ic/line.webp", "ui/ic/list.webp", "ui/ic/lock.webp", "ui/ic/magnet.webp", "ui/ic/map.webp", "ui/ic/medal.webp", "ui/ic/minus.webp", "ui/ic/modes.webp", "ui/ic/music.webp", "ui/ic/mute.webp", "ui/ic/pause.webp", "ui/ic/pierce.webp", "ui/ic/play.webp", "ui/ic/plus.webp", "ui/ic/rain.webp", "ui/ic/refresh.webp", "ui/ic/remote.webp", "ui/ic/reverse.webp", "ui/ic/right.webp", "ui/ic/scroll.webp", "ui/ic/settings.webp", "ui/ic/share.webp", "ui/ic/shield.webp", "ui/ic/shop.webp", "ui/ic/skull.webp", "ui/ic/snail.webp", "ui/ic/snow.webp", "ui/ic/sound.webp", "ui/ic/star.webp", "ui/ic/target.webp", "ui/ic/tower.webp", "ui/ic/trophy.webp", "ui/ic/up.webp", "ui/ic/wing.webp", "ui/boss_city.webp", "ui/boss_candy.webp", "ui/boss_desert.webp", "ui/boss_grass.webp", "ui/boss_haunt.webp", "ui/boss_ice.webp", "ui/boss_lava.webp", "ui/boss_ocean.webp", "ui/boss_space.webp", "ui/stage_0.webp", "ui/stage_1.webp", "ui/stage_10.webp", "ui/stage_11.webp", "ui/stage_12.webp", "ui/stage_13.webp", "ui/stage_14.webp", "ui/stage_15.webp", "ui/stage_16.webp", "ui/stage_17.webp", "ui/stage_18.webp", "ui/stage_19.webp", "ui/stage_2.webp", "ui/stage_20.webp", "ui/stage_21.webp", "ui/stage_22.webp", "ui/stage_23.webp", "ui/stage_24.webp", "ui/stage_25.webp", "ui/stage_26.webp", "ui/stage_27.webp", "ui/stage_3.webp", "ui/stage_28.webp", "ui/stage_29.webp", "ui/stage_30.webp", "ui/stage_31.webp", "ui/stage_32.webp", "ui/stage_33.webp", "ui/stage_34.webp", "ui/stage_35.webp", "ui/world_candy.webp", "ui/world_city.webp", "ui/stage_4.webp", "ui/stage_5.webp", "ui/stage_6.webp", "ui/stage_7.webp", "ui/stage_8.webp", "ui/stage_9.webp", "ui/world_desert.webp", "ui/world_grass.webp", "ui/world_haunt.webp", "ui/world_ice.webp", "ui/world_lava.webp", "ui/world_ocean.webp", "ui/world_space.webp", "thumbs/rogue.webp", "thumbs/shiba.webp", "thumbs/fox.webp", "thumbs/wolf.webp", "thumbs/stag.webp", "thumbs/barbarian.webp", "thumbs/knight.webp", "thumbs/mage.webp", "thumbs/shadow.webp", "thumbs/mushroom.webp", "thumbs/frog.webp", "thumbs/birb.webp", "thumbs/pigeon.webp", "thumbs/pinkblob.webp", "thumbs/ninja.webp", "thumbs/wizard.webp", "thumbs/dino.webp", "thumbs/cactoro.webp", "thumbs/monkroose.webp", "thumbs/alpaking.webp", "thumbs/armabee.webp", "thumbs/glub.webp", "thumbs/squidle.webp", "thumbs/hywirl.webp", "sounds/alarm.mp3", "sounds/bad.mp3", "sounds/beam.mp3", "sounds/boom.mp3", "sounds/boss.mp3", "sounds/brick.mp3", "sounds/buy.mp3", "sounds/click.mp3", "sounds/coin.mp3", "sounds/dizzy.mp3", "sounds/door.mp3", "sounds/error.mp3", "sounds/explode1.mp3", "sounds/explode2.mp3", "sounds/explode3.mp3", "sounds/freeze.mp3", "sounds/gate.mp3", "sounds/hit.mp3", "sounds/kick.mp3", "sounds/kill.mp3", "sounds/lose.mp3", "sounds/place.mp3", "sounds/power.mp3", "sounds/power2.mp3", "sounds/rain.mp3", "sounds/shield.mp3", "sounds/star.mp3", "sounds/tele.mp3", "sounds/tick.mp3", "sounds/wave.mp3", "sounds/win.mp3", "sounds/m_menu.mp3", "lib/three.module.min.js", "lib/loaders/GLTFLoader.js", "lib/utils/SkeletonUtils.js", "lib/utils/BufferGeometryUtils.js", "ui/ed/box.webp", "ui/ed/coin.webp", "ui/ed/e1.webp", "ui/ed/e2.webp", "ui/ed/e3.webp", "ui/ed/e4.webp", "ui/ed/e5.webp", "ui/ed/e6.webp", "ui/ed/floor.webp", "ui/ed/start.webp", "ui/ed/wall.webp", "ui/skin/blue.webp", "ui/skin/bomb.webp", "ui/skin/gold.webp", "ui/skin/green.webp", "ui/skin/grey.webp", "ui/skin/key_down.webp", "ui/skin/key_down_on.webp", "ui/skin/key_left.webp", "ui/skin/key_left_on.webp", "ui/skin/key_right.webp", "ui/skin/key_right_on.webp", "ui/skin/key_up.webp", "ui/skin/key_up_on.webp", "ui/skin/panel.webp", "ui/skin/red.webp", "ui/skin/round.webp"];
// everything else the game needs to run without internet; fetched quietly after the first visit (test/offline.mjs keeps it complete)
const ASSETS=["ui/heroes.webp", "models/CandyBrick.glb", "models/CandyWall.glb", "models/CandyCoin.glb", "models/CandyArch.glb", "models/Cupcake.glb", "models/LollyTree.glb", "models/Shiba.glb", "models/RedFox.glb", "models/Wolf.glb", "models/Stag.glb", "models/Mushroom.glb", "models/Frog.glb", "models/Birb.glb", "models/Pigeon.glb", "models/Pink_Blob.glb", "models/Ninja.glb", "models/Wizard.glb", "models/Dino.glb", "models/Cactoro.glb", "models/Monkroose.glb", "models/Alpaking.glb", "models/Armabee.glb", "models/Glub.glb", "models/Squidle.glb", "models/KK_Rogue.glb", "models/KK_Barbarian.glb", "models/KK_Knight.glb", "models/KK_Mage.glb", "models/KK_Rogue_Hooded.glb", "models/Hywirl.glb", "models/Orc_Enemy.glb", "models/Spiky_Blob.glb", "models/Cyclops.glb", "models/KK_Skeleton_Minion.glb", "models/Robot_Walker.glb", "models/Skull.glb", "models/Cthulhu.glb", "models/Goleling.glb", "models/Green_Blob.glb", "models/Alien.glb", "models/KK_Skeleton_Rogue.glb", "models/Blue_Demon.glb", "models/Demon.glb", "models/KK_Skeleton_Mage.glb", "models/Ghost.glb", "models/Bat.glb", "models/Ghost_Skull.glb", "models/Dragon.glb", "models/Orc.glb", "models/Alien_Tall.glb", "models/KK_Skeleton_Warrior.glb", "models/Mushroom_King.glb", "models/Cactoro_Boss.glb", "models/Yeti_Boss.glb", "models/Dragon_Evolved.glb", "models/Fish_Boss.glb", "models/Alien_Boss.glb", "models/Demon_Boss.glb", "models/Mech_Boss.glb", "models/GreenDemon.glb", "sounds/m_boss.mp3", "sounds/m_w0.mp3", "sounds/m_w1.mp3", "sounds/m_w2.mp3", "sounds/m_w3.mp3", "sounds/m_w4.mp3", "sounds/m_w5.mp3", "sounds/m_w6.mp3", "sounds/m_w7.mp3"];
const isStatic=u=>/\/(models|lib)\//.test(u.pathname)||/\.(png|svg|gltf|glb|jpg|webp|mp3|woff2?)$/.test(u.pathname);
self.addEventListener('install',e=>{
 e.waitUntil(caches.open(C).then(c=>Promise.all(CORE.map(u=>c.add(new Request(u,{cache:'reload'})).catch(()=>{})))));
 self.skipWaiting();
});
self.addEventListener('activate',e=>{
 e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x!==MODELS).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));
});
let filling=null;
async function tell(m){for(const c of await self.clients.matchAll())c.postMessage(m)}
/* download whatever is not saved yet; safe to call again and again (an interrupted download carries on) */
async function fill(){
 const code=await caches.open(C),models=await caches.open(MODELS),todo=[];
 for(const u of [...CORE,...ASSETS]){const c=u.startsWith('models/')?models:code;if(!(await c.match(u,{ignoreSearch:true})))todo.push([c,u])}
 let next=0,done=0,failed=0;
 const worker=async()=>{while(next<todo.length){const [c,u]=todo[next++];try{await c.add(new Request(u,{cache:'no-cache'}))}catch(x){failed++}done++;if(done%10===0)tell({type:'fill',done,total:todo.length,failed,end:false})}};
 await Promise.all([worker(),worker(),worker(),worker()]);
 await tell({type:'fill',done,total:todo.length,failed,end:true});
}
self.addEventListener('message',e=>{
 if(e.data==='SKIP')self.skipWaiting();
 if(e.data==='FILL')e.waitUntil(filling||(filling=fill().finally(()=>{filling=null})));
});
async function networkFirst(req,u){
 const c=await caches.open(C);
 try{
  const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),4500);
  const r=await fetch(req.mode==='navigate'?req:u.href,req.mode==='navigate'?{signal:ctl.signal}:{cache:'no-cache',signal:ctl.signal});
  clearTimeout(t);
  if(r&&r.ok){c.put(req.mode==='navigate'&&/\/(index\.html)?$/.test(u.pathname)?'index.html':req,r.clone());return r}
  throw 0;
 }catch(x){
  return (await c.match(req,{ignoreSearch:true}))||(await c.match('index.html'))||Response.error();
 }
}
async function cacheFirst(req){
 const c=await caches.open(req.url.includes('/models/')?MODELS:C),m=await c.match(req,{ignoreSearch:true});
 if(m)return m;
 try{const r=await fetch(req.url,{cache:'no-cache'});if(r&&r.ok)c.put(req,r.clone());return r}catch(x){return Response.error()}
}
self.addEventListener('fetch',e=>{
 const q=e.request;
 if(q.method!=='GET')return;
 const u=new URL(q.url);
 if(u.origin!==self.location.origin)return;
 e.respondWith(isStatic(u)?cacheFirst(q):networkFirst(q,u));
});
