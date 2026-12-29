# Bomber Arena 3D — Roadmap (kaam yahan se jari rakhein)

Naya session: pehle ye file parhein. Har step ke baad tick lagayein, commit aur push karein.

## Maqsad
High-level professional 3D Bomberman game. Jahan ho sake asli downloaded CC0 models / sounds, code se bani shaklein nahi.

## v5.4.0 - effects
- Kadmon ki dhool, charge trail, barf/shield chamak, sliding bomb lakeer, jeet par confetti, screen flash (hurt/guard/ice/gold), aakhri 15s laal kinare, button touch burst. Reduce motion on ho to band.

## v5.3.0 - boss bombs
- Boss ke bombs ud kar aate hain (arc, trail, target ring, boss uchhalta hai); pehla hamla 6s baad; bachne ka rasta hamesha.

## v5.2.0 - online engagement (step 1)
- Quick match (public rooms, khud shuru; akelay hon to bots), invite link ?room=CODE, match mein emotes.
- Trophies + leagues, haftawar aur hamesha wala leaderboard (sirf 2+ asli players par trophies).
- Rozana muft lucky spin. Account delete (game mein + delete-account.html).
- User ko supabase/schema.sql dobara chalani hai.
- Faisla: shuru mein kuch bhi paid nahi; paid cheezen baad mein jab players zyada hon.
- Baqi: naye worlds/bosses/modes, phir Android app (TWA, API 36) + 12 testers 14 din, phir shop/ads (coins ka server par hisaab zaroori).

## v5.1.0 - UI polish
- Har screen ka layout check 6 phone sizes (320x568 se 851x393), EN + Roman Urdu: koi text/button bahar nahi.
- Achievement messages result card ke andar; baqi toasts line mein ek ek kar ke.
- Pause/revive par touch buttons chupte hain; choti screen par HUD/heading/button theek.

## Abhi (v5.4.0)
32 stages, 8 worlds, bosses, survival/battle/co-op/time attack/daily/event/season, level editor,
3D menus, 3D icons (ui/ic), 3D headings (js/text3d.js), 3D logo, 6-tab settings, offline PWA.

## Review: kami kahan hai
1. (Ho gaya 3.7) Asli awaazein aur music.
2. (Ho gaya 3.8) Loading art.
3. (Ho gaya 3.8) Boss intro camera; jeet par dance.
4. (Ho gaya 3.9) 3D world map.
5. (Ho gaya 4.0) Kahani.
6. (Ho gaya 4.1) Pickup par hop.
7. Asli phone par performance test nahi hui.

## Kaam (tarteeb se)
- [x] 3.7 Asli recorded sound effects aur music (CC0) — sounds/, js/audio.js
- [x] 3.8 Loading screen art (ui/splash.webp), boss intro camera (jeet par hero dance pehle se hai)
- [x] 3.9 3D world map (8 duniyayein, raaste par stages)
- [x] 4.0 Kahani: 3D hero portraits ke saath dialogue har duniya / boss se pehle (EN + Roman Urdu)
- [x] 4.1 Polish: 3D lettering, pickup hop
- [x] 4.2 Saare icons 3D tasveer, headings aur logo asli extruded 3D, D-pad arrows; Revive box aur naam-popup bug fix
- [x] 4.3 HD tasveerein, 3x resolution, 3D rendered buttons/D-pad/bomb, 3D editor tiles (tools/render.html se dobara banti hain: repo root mein _render.html ke naam se copy kar ke chalayein)
- [x] 4.4 Qareeb camera, ek line wali HUD, poori Roman Urdu, 3D ring/shield/zarre, slow phone auto quality, music volume, leaderboard queue, 2 khilari ke buttons bayen/dayen alag
- [ ] Asli phone par performance aur touch check (user ke screenshots / feedback se)
- [ ] Mazeed ideas: online multiplayer (server chahiye), naye game modes, stage 33+

## Ab bhi code se bane hue
Saaye (engine banata hai).

## Zaroori baatein
- sw.js ka V aur js/config.js ka VERSION saath barhayein; nayi files CORE mein daalein.
- Test: node test/*.mjs, window.bomberSelfTest(), browser mein saare stages.
- Assets: CC0 only (KayKit, Kenney, Quaternius). npm @netforge/asset-library-files mein models + audio.
- Online multiplayer: user ne abhi chhora hua hai (server chahiye).

## Online (v5.0.0)
- [x] Supabase: schema.sql, guest + Google login, profile, room code, Battle aur Co-op (host ka phone game chalata hai)
- [ ] User: SQL chalaye, Anonymous sign-ins on kare, Google provider lagaye (optional)
- [ ] User: 2 asli phones par test kare (lag, disconnect)
- [ ] Baad mein: apne hero ki chaal mein lag kam karna (client prediction), dobara join, random matchmaking
