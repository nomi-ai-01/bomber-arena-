# Bomber Arena 3D — Roadmap (kaam yahan se jari rakhein)

Naya session: pehle ye file parhein. Har step ke baad tick lagayein, commit aur push karein.

## Maqsad
High-level professional 3D Bomberman game. Jahan ho sake asli downloaded CC0 models / sounds, code se bani shaklein nahi.

## Abhi (v3.6.0)
32 stages, 8 worlds, bosses, survival/battle/co-op/time attack/daily/event/season, level editor,
3D menus, 6-tab settings, offline PWA.

## Review: kami kahan hai
1. Awaaz aur music poori code se banti hai (js/audio.js) — sab se bari kami.
2. Game khulte waqt koi asli loading screen / intro nahi.
3. Jeet, haar, boss aane par koi cinematic camera ya character animation nahi.
4. Campaign ek list hai; 3D world map nahi.
5. Kahani nahi (hero, villain, har duniya ki baat).
6. Power-ups / hits par character reaction kam.
7. Asli phone par performance test nahi hui.

## Kaam (tarteeb se)
- [x] 3.7 Asli recorded sound effects aur music (CC0) — sounds/, js/audio.js
- [ ] 3.8 Loading screen (3D + progress bar), boss intro camera, jeet par hero dance
- [ ] 3.9 3D world map (8 duniyayein, raaste par stages)
- [ ] 4.0 Kahani: 3D hero portraits ke saath dialogue har duniya / boss se pehle (EN + Roman Urdu)
- [ ] 4.1 Polish: character reactions, nayi power-up effects, phone performance

## Zaroori baatein
- sw.js ka V aur js/config.js ka VERSION saath barhayein; nayi files CORE mein daalein.
- Test: node test/*.mjs, window.bomberSelfTest(), browser mein saare stages.
- Assets: CC0 only (KayKit, Kenney, Quaternius). npm @netforge/asset-library-files mein models + audio.
- Online multiplayer: user ne abhi chhora hua hai (server chahiye).
