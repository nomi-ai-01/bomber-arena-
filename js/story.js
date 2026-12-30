/* The campaign story: a short talk before each world and before each boss, with 3D portraits. EN + Roman Urdu. */
import { getLang } from './i18n.js';
import { STAGES, WORLDS, BOSSES } from './config.js';

const HERO = 'hero', WIZ = 'wizard', BOSS = 'boss';
/* per world: [intro lines, boss lines]; a line is [speaker, English, Roman Urdu] */
const TALK = {
  grass: [[[WIZ, 'Wake up, hero! Someone has stolen the eight Crystal Cores. Without them our world will go dark.', 'Jaago hero! Kisi ne aathon Crystal Core chura liye hain. In ke baghair hamari duniya andheri ho jayegi.'], [HERO, 'Then I will bring them back. Where do I start?', 'To main wapas laaunga. Shuru kahan se karun?'], [WIZ, 'Right here in Sunny Meadow. Place a bomb, then run round a corner!', 'Yahin Sunny Meadow se. Bomb rakho aur mor ke peeche bhaago!']],
    [[BOSS, 'This crystal is shiny. Mine now! No one takes a king\'s treasure.', 'Ye crystal chamakta hai. Ab mera! Badshah ka khazana koi nahi leta.'], [HERO, 'It was never yours, your mushiness.', 'Ye kabhi tumhara tha hi nahi, khumbi sahib.']]],
  desert: [[[WIZ, 'One core is safe. The next trail leads into the Dusty Dunes. Watch out for quicksand.', 'Ek core mil gaya. Agla raasta Dusty Dunes jata hai. Daldali reit se bachna.'], [HERO, 'Hot sand, sharp cactus. Lovely.', 'Garam reit, nukele kaante. Wah.']],
    [[BOSS, 'You walked all this way to get poked?', 'Itni door kaante khaane aaye ho?'], [HERO, 'I brought bombs, not a cushion.', 'Takiya nahi, bomb laya hun.']]],
  ice: [[[WIZ, 'Frost Peaks next. On ice you slide until something stops you.', 'Ab Frost Peaks. Barf par tab tak phisalte ho jab tak kuch rokay nahi.'], [HERO, 'So I should think before I step.', 'Matlab qadam soch kar rakhna hai.']],
    [[BOSS, 'GRRR! The crystal keeps my snow cold. Go away!', 'GRRR! Crystal meri barf thandi rakhta hai. Jao yahan se!'], [HERO, 'Time to warm things up.', 'Ab zara garmi karte hain.']]],
  lava: [[[WIZ, 'The Magma Forge. A dark master is building something with our cores.', 'Magma Forge. Koi kala sardar hamare cores se kuch bana raha hai.'], [HERO, 'Then we hurry. Glowing tiles mean danger, right?', 'To jaldi karte hain. Chamakte tile ka matlab khatra, hai na?']],
    [[BOSS, 'My master ordered me to guard it with fire.', 'Mere sardar ne hukam diya hai ke aag se hifazat karun.'], [HERO, 'Who is your master?', 'Tumhara sardar kaun hai?'], [BOSS, 'Win, and maybe you will find out.', 'Jeet gaye to shayad pata chal jaye.']]],
  ocean: [[[WIZ, 'The dragon spoke of a Demon Lord. A pirate ship took the next core across Pirate Bay.', 'Dragon ne ek Demon Lord ka zikar kiya. Agla core samundari lutere Pirate Bay le gaye.'], [HERO, 'Mind the currents. Got it.', 'Paani ke bahao ka khayal. Samajh gaya.']],
    [[BOSS, 'Blub. The deep keeps what it takes.', 'Blub. Samandar jo leta hai, rakh leta hai.'], [HERO, 'Not today, fish face.', 'Aaj nahi, machhli mian.']]],
  space: [[[WIZ, 'The sixth core was beamed up to Neon Orbit. Teleporters link far tiles there.', 'Chhata core Neon Orbit bhej diya gaya. Wahan teleporter door ke tile jorte hain.'], [HERO, 'Space! I always wanted to go. Not like this, though.', 'Space! Hamesha jana tha. Magar aise nahi.']],
    [[BOSS, 'Your planet will not need power where it is going.', 'Jahan tumhari duniya ja rahi hai, wahan roshni ki zarurat nahi.'], [HERO, 'It is not going anywhere.', 'Wo kahin nahi ja rahi.']]],
  haunt: [[[WIZ, 'The Haunted Mire is the Demon Lord\'s home. Poison turns your controls around.', 'Haunted Mire Demon Lord ka ghar hai. Zeher se controls ulte ho jate hain.'], [HERO, 'I am not scared. Much.', 'Main darta nahi. Zyada.']],
    [[BOSS, 'Seven cores for my great machine. You are too late, little bomber.', 'Meri bari machine ke liye saat core. Tum der se aaye, chhote bomber.'], [HERO, 'Late, but loud.', 'Der se sahi, dhamake se aaya hun.']]],
  city: [[[WIZ, 'The Demon Lord fell, but his machine is awake. It walks in Neon City!', 'Demon Lord gir gaya, magar uski machine jaag gayi. Wo Neon City mein chal rahi hai!'], [HERO, 'One last fight for the last core.', 'Aakhri core ke liye aakhri larai.']],
    [[BOSS, 'MECHA TITAN ONLINE. TARGET: ONE VERY SMALL HERO.', 'MECHA TITAN CHALU. NISHANA: EK BAHUT CHHOTA HERO.'], [HERO, 'Small hero. Big bomb.', 'Chhota hero. Bara bomb.'], [WIZ, 'For all eight worlds!', 'Aathon duniyaon ke liye!']]],
  candy: [[[WIZ, 'The machine is broken, but the sweet kingdom is calling for help!', 'Machine toot gayi, magar meethi saltanat madad maang rahi hai!'], [HERO, 'Then let us go.', 'To chalo chalte hain.']],
    [[BOSS, 'My candy! Nobody takes my crown!', 'Meri candy! Mera taaj koi nahi le sakta!'], [HERO, 'We will see about that.', 'Dekhte hain.']]]
};

/* which talk belongs to stage i, or null */
export function storyFor(i) {
  const d = STAGES[i], w = WORLDS[d.world].id, k = i % 4;
  if (k === 0) return { key: w + ':a', world: w, lines: TALK[w][0] };
  if (d.boss) return { key: w + ':b', world: w, lines: TALK[w][1] };
  return null;
}
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/* show the talk, then call done() once */
export function playStory(el, story, heroId, done, sfx) {
  const rm = getLang() === 'rm', W = story.world; let n = 0, timer = 0, full = '', over = false;
  const face = s => s === BOSS ? 'ui/boss_' + W + '.webp' : 'thumbs/' + (s === HERO ? heroId : 'wizard') + '.webp';
  const name = s => s === BOSS ? BOSSES[W].name : s === HERO ? 'Hero' : rm ? 'Jadugar' : 'Wizard';
  el.innerHTML = '<div class="scard"><div class="sface"><img alt=""></div><div class="sbody"><b class="sname"></b><p class="stext"></p><div class="srow"><button class="btn sm" data-s="skip">' + (rm ? 'Chhoro' : 'Skip') + '</button><button class="btn sm pri" data-s="next">' + (rm ? 'Aagay' : 'Next') + '</button></div></div></div>';
  const img = el.querySelector('img'), nm = el.querySelector('.sname'), tx = el.querySelector('.stext'), card = el.querySelector('.scard');
  const show = () => {
    const [who, en, ur] = story.lines[n]; full = rm ? ur : en;
    img.src = face(who); nm.textContent = name(who); card.dataset.who = who;
    let c = 0; clearInterval(timer); tx.innerHTML = '';
    timer = setInterval(() => { c += 2; tx.innerHTML = esc(full.slice(0, c)) + '<span class="ghost">' + esc(full.slice(c)) + '</span>'; if (c >= full.length) { clearInterval(timer); timer = 0; } }, 28);
    card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop');
  };
  const finish = () => { if (over) return; over = true; clearInterval(timer); el.hidden = true; el.onclick = null; el.innerHTML = ''; done(); };
  el.onclick = e => {
    const b = e.target.closest('[data-s]'); if (sfx) sfx('click');
    if (b && b.dataset.s === 'skip') return finish();
    if (timer) { clearInterval(timer); timer = 0; tx.textContent = full; return; }
    if (++n >= story.lines.length) finish(); else show();
  };
  el.hidden = false; show();
  return finish;
}
