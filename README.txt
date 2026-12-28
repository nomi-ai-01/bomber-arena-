5.0.0
- ONLINE play: guest or Google login, rooms with a 5 letter code, Battle (2-4 players, bots optional) and 2 player Co-op.
- Fixed: the game did not start on phones without 3D (WebGL) support.

4.4.1
- Enemies no longer dodge every bomb: each one sometimes misses a bomb and needs a moment to react (early stages most).

4.4.0
- Closer camera on phones (both ways up) so heroes and enemies are easy to see. Two local players keep the full arena.
- Two players on one phone: player 1 buttons on the left, player 2 on the right (they used to cross).
- Sideways: all counters in one row, boss health at the bottom; the arena no longer slides under the counters.
- Roman Urdu now covers heroes, worlds, enemy tips, missions and awards.
- Raised 3D team rings, real shield models, solid 3D weather pieces.
- Slow phones lower their own quality; three music tracks levelled.
- Leaderboard: scores saved offline are sent when the game starts or the internet returns.

4.3.0
- Sharper everything: all pictures (heroes, bosses, stages, worlds, menu icons) rendered again in high resolution;
  the game draws up to 3x screen resolution; soft text shadows removed.
- Buttons, panels, D-pad arrows and the bomb button are pictures rendered from real bevelled 3D blocks (ui/skin).
- Level editor tiles are rendered from the game's 3D models (ui/ed).
  Upload the ui/ folder too.

4.2.0
- All icons are 3D pictures (Microsoft Fluent Emoji, MIT, see ui/ic/LICENSE.txt), including arrows, stars and the bomb button.
- Titles and the logo are real extruded 3D lettering.
- Fixed: pressing Back on the "Keep going?" box could freeze the game.
- Fixed: the name box could pop up over another popup.
  Upload the ui/ and lib/ folders too.

4.1.0
- 3D world map for the campaign: eight floating islands, tap a stage pad to play, swipe to travel.
- Story: a short talk (English / Roman Urdu) before each world and boss, with 3D portraits. Can be switched off in Settings > Game.
- Raised 3D lettering across the menus; heroes hop when they pick something up.

3.8.0
- Loading screen with art of the heroes and bosses, and tips.
- Every boss fight opens with a short camera visit to the boss (tap to skip).

3.7.0
- Recorded sound effects and jingles; a music track for the menu, each of the 8 worlds and boss fights (all CC0, see sounds/CREDITS.txt).
  Upload the sounds/ folder too.

3.6.0
- New 8th world Neon City (4 stages, Mecha Titan boss): 32 stages in all.
- Settings in 6 tabs: sound, graphics, camera, controls, game, more.
- 3D look on every menu; effects (flames, debris, smoke, conveyor arrows) built from models.
- New models: Kenney City Kit/Quaternius (CC0) and KayKit City Builder (CC0).

3.5.0
- Clear picture from any camera distance (haze now follows the camera); sharper resolution, no camera jumps.
- Game pieces are downloaded CC0 models: floor tiles, stone walls, bombs, power-ups, spikes, teleport pads, crystal core.
  props/game.glb: KayKit (kaylousberg.com), Kenney (kenney.nl) and Quaternius (quaternius.com), all CC0.
- Controls: raised arrow pad (default), joystick or swipe; zoom buttons, pinch zoom, two-finger drag, view reset.
- Full-body hero (Rogue) is free; fixed KayKit heroes vanishing when defeated.

BOMBER ARENA 3D  v3.4.0
=======================

3.4.0 MEIN NAYA
 - Har duniya ki apni 3D location (qile, minar, pahar, space base), 3D dewarein aur zameen.
 - Menu mein 3D scene aur 3D icons; duniya aur stage ki asli 3D tasveerein (ui/ folder).
 - Result screen par camera hero par jata hai, aur haarne ki wajah likhi aati hai.

3.3.0 MEIN NAYA
 - Asli 3D models: darakht, pathar, tent, mashalein, qabrein, space ka saman; eenton ki jagah crates/barrels; 3D coin.
 - Sab models KayKit (www.kaylousberg.com), CC0. File: props/props.glb (props/ folder upload karna na bhoolein).

3.2.0 MEIN NAYA
 - Revive: haarne par ek dafa 60 coins se wapas (editor level mein muft).
 - Power-ups: Bomb Throw, Line Bomb (bomb button do dafa), Decoy.
 - Level Editor: banao, test karo, save karo, code/link se share karo.
 - Weekly Event (3 stages, har Monday naya rule) aur 28 din ka Season (12 rewards). Dono phone ki date se chalte hain.
 - 5 naye heroes aur 4 skeleton enemies. Models: KayKit by Kay Lousberg (www.kaylousberg.com), CC0 license.

3.1.0 MEIN NAYA
 - Speed: draw calls ~135 se ~47, blur hataya, models 22 MB se 5.5 MB, menu/pause par kam battery.
 - View: seedhe phone par zoom wala follow camera ("Auto"), samne ki deewar nichi, full screen, hero tasveerein.
 - Controls: foran U-turn, corner par aasani se murna, chhota tap zaya nahi hota, joystick angoothe ke saath chalta hai.
 - Bugs: shuru mein foran marna, 2D mode Loading par atakna, coins mission jaldi jeetna, "rain" item ke baad bomb na lagna,
   Android back button se game band hona, mute yaad na rehna, logo ki lakeerein, har update par models dobara download.
 - Model badlo to sw.js mein MODELS='bomber-models-1' ka number bhi badlo.

DEPLOY (GitHub Pages)
 1. Purani repo ki SAARI files delete karo (khas taur par models/ ki purani .gltf aur _Texture.png files, game.js, view3d.js).
 2. Is zip ki saari files (index.html, style.css, sw.js, manifest.json, js/, lib/, models/, props/, ui/, thumbs/, icons) upload karo.
 3. Pehli baar page 2 baar reload karo. Players ko "Update available" button milega.
 4. Jab bhi koi file badlo: sw.js mein  const V='3.5.0'  aur js/config.js mein VERSION dono ka number badlo (jaise 3.5.1).

FIREBASE (leaderboard)  - Realtime Database > Rules mein yeh paste karke Publish karo:
{
  "rules": {
    ".read": false,
    "scores": {
      ".read": true,
      ".indexOn": ["s", "w"],
      "$id": {
        ".write": "!data.exists()",
        ".validate": "newData.hasChildren(['n','s']) && newData.child('n').isString() && newData.child('n').val().length >= 1 && newData.child('n').val().length <= 12 && newData.child('s').isNumber() && newData.child('s').val() > 0 && newData.child('s').val() <= 60000 && (!newData.hasChild('w') || newData.child('w').isString())"
      }
    }
  }
}
 (js/storage.js mein LB_URL apna Firebase URL rakho. Bina server ke koi bhi leaderboard 100% cheat-proof nahi hota.)

TEST
 - Browser console mein:  bomberSelfTest()   -> 28 stages x 6 seeds, 49 model files, icons, translations check.
 - Node (bina browser):  node test/stages.mjs   node test/unit.mjs   node test/sim.mjs

NAYA HERO ADD KARNA
 1. Model file models/ mein rakho: Naam.glb  aur 128x128 tasveer thumbs/id.webp (sw.js ki CORE list mein bhi).
 2. js/config.js > HEROES mein ek h('id','Name','Naam','rare',{t:'coins',n:300},{spd:0.5, passive:'...'}) line.
 3. Animation names: Idle/Walk/Death/Dance (ya Flying_Idle/Fast_Flying) - prefix "CharacterArmature|" khud hat jata hai.
 Free models: quaternius.com, kenney.nl (CC0), poly.pizza (license dekho).

NAYA STAGE ADD KARNA  : js/config.js > STAGES mein st(worldIndex,'Name',{w,h,shape,pat,dens,n,types,spd,shr,mission,gim,par}) .
 Generator (js/stages.js) khud solvable layout banata hai aur bomberSelfTest() check karta hai.

MODELS (pehle hi chhote kiye hue hain). Naya model chhota karna (optional, internet wala computer par)
 npx @gltf-transform/cli optimize models/X.glb models/X.glb --compress quantize --texture-compress false
 (quantize ke liye extra decoder nahi chahiye.)

KAHAN KYA HAI
 js/config.js   data (worlds, 28 stages, 24 heroes, items, achievements)   js/stages.js  layout generator
 js/engine.js   game rules (pure, DOM nahi)   js/ai.js  enemy AI   js/render3d.js  three.js   js/render2d.js  WebGL na ho to fallback
 js/ui.js       menus + HUD   js/main.js  game loop, progression   js/audio.js  music+sfx   js/storage.js  save + leaderboard

CREDITS: 3D models Quaternius (CC0).

TESTING NOTES (sach)
 - Test headless Chromium (software WebGL) mein hua: har screen, 28 stages, 5 modes, 24 heroes, boss attacks, controls (keyboard/joystick/dpad/swipe).
 - Asli phone par FPS/touch feel aur insani difficulty balance test NAHI hua. Phone par khel kar Settings > Graphics (Low/Medium) aur Bot difficulty tune karo.
 - Mini-map nahi banaya (optional tha). Urdu script nahi, sirf Roman Urdu. Fonts system fonts hain (internet fonts offline nahi chalte).
