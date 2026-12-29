/* קרב החיות הנדירות: נתונים, רמות ושמירה */
var AB = window.AB = {};
(function () {
  'use strict';
  AB.MAX_LEVEL = 2000;

  // hp / atk are for level 1. speed in world units per second. cd = rest between hits.
  AB.ANIMALS = {
    phoenix: { name: 'עוף החול', trait: 'ריפוי', color: '#ff8a2b', color2: '#ffd166', hp: 1220, atk: 42, speed: 450, cd: 0.46, grav: 0.8, size: 1.0,
      special: 'קם מהאפר', about: 'מרפא את עצמו ושורף את מי שקרוב.', bars: [3, 3, 4] },
    fox: { name: 'שועל השלג', trait: 'מהיר', color: '#7fd4ff', color2: '#ffffff', hp: 1310, atk: 44, speed: 550, cd: 0.36, grav: 1, size: 0.88,
      special: 'סופת שלג', about: 'מקפיא את היריב לרגע. מגן מקצר את ההקפאה.', bars: [2, 2, 5] },
    lion: { name: 'אריה האור', trait: 'מאוזן', color: '#ffd84d', color2: '#fff6c9', hp: 1270, atk: 44, speed: 430, cd: 0.48, grav: 1, size: 1.0,
      special: 'שאגת אור', about: 'פוגע ומסנוור: היריב איטי וחלש לכמה שניות.', bars: [3, 3, 3] },
    dragon: { name: 'דרקון השמש', trait: 'חזק', color: '#ff5a2b', color2: '#ffc23d', hp: 1300, atk: 53, speed: 390, cd: 0.56, grav: 0.95, size: 1.12,
      special: 'להבת שמש', about: 'אש שפוגעת וממשיכה לשרוף. אפשר לקפוץ מעליה.', bars: [3, 5, 2] },
    trex: { name: 'טירקס הקרח האדום', trait: 'הרבה חיים', color: '#ff4d6d', color2: '#ffc2d4', hp: 1500, atk: 47, speed: 340, cd: 0.62, grav: 1.05, size: 1.15,
      special: 'נשיכת קרח אדום', about: 'מסתער קדימה ונושך חזק מאוד. אפשר לקפוץ מעליו.', bars: [5, 4, 1] }
  };
  AB.MAPS = {
    volcano: { name: 'הר געש', animal: 'phoenix', sky: ['#2b0a1a', '#a33012'], floor: '#3a1a18', dust: '#ff9a3d', kind: 'up', root: 45 },
    snow: { name: 'ארץ השלג', animal: 'fox', sky: ['#5b8fc9', '#dcefff'], floor: '#e8f4ff', dust: '#ffffff', kind: 'down', root: 52 },
    light: { name: 'מקדש האור', animal: 'lion', sky: ['#c99a3a', '#fff3cf'], floor: '#d9b978', dust: '#fff2b0', kind: 'up', root: 48 },
    sun: { name: 'מדבר השמש', animal: 'dragon', sky: ['#f0873a', '#ffe0a0'], floor: '#dba45c', dust: '#ffe2a8', kind: 'side', root: 50 },
    ice: { name: 'מערת הקרח האדום', animal: 'trex', sky: ['#1b0f2e', '#8a2445'], floor: '#5b2a4a', dust: '#ffb3c6', kind: 'down', root: 43 }
  };
  AB.IDS = Object.keys(AB.ANIMALS);
  AB.MAP_IDS = Object.keys(AB.MAPS);
  AB.MAP_BONUS = 1.1;

  AB.TIERS = [
    { from: 1, name: 'גור', color: '' },
    { from: 100, name: 'לוחם', color: '#6ee7a0' },
    { from: 300, name: 'שומר', color: '#5ab8ff' },
    { from: 600, name: 'אלוף', color: '#b57bff' },
    { from: 1000, name: 'נדיר במיוחד', color: '#ff6fb5' },
    { from: 1500, name: 'אגדה', color: '#ffc83d' },
    { from: 2000, name: 'הכי חזק', color: '#ffffff' }
  ];
  AB.tier = function (level) {
    var t = 0;
    for (var i = 0; i < AB.TIERS.length; i++) if (level >= AB.TIERS[i].from) t = i;
    return t;
  };
  AB.power = function (level) { return 1 + (level - 1) * 0.05; };

  AB.cleanLevel = function (v) {
    if (typeof v !== 'number' || !isFinite(v)) return 1;
    return Math.max(1, Math.min(AB.MAX_LEVEL, Math.floor(v)));
  };
  // win 5, clean win 8, almost no damage 12, loss 1
  AB.reward = function (won, hpLeft) { return !won ? 1 : hpLeft >= 0.8 ? 12 : hpLeft >= 0.5 ? 8 : 5; };

  /* ---------- save ---------- */
  var KEY = 'animalBattle.v1';
  function read() {
    var raw = null, d = null;
    try { raw = localStorage.getItem(KEY); d = JSON.parse(raw); } catch (e) { d = null; }
    if (!d || typeof d !== 'object') d = {};
    var lv = d.levels && typeof d.levels === 'object' ? d.levels : {}, out = { levels: {}, muted: d.muted === true };
    AB.IDS.forEach(function (id) { out.levels[id] = AB.cleanLevel(lv[id]); });
    out.animal = AB.ANIMALS.hasOwnProperty(d.animal) ? d.animal : 'phoenix';
    out.map = AB.MAPS.hasOwnProperty(d.map) ? d.map : 'volcano';
    return out;
  }
  function write() { try { localStorage.setItem(KEY, JSON.stringify(AB.save)); } catch (e) { /* the game still works without saving */ } }
  AB.save = read();
  AB.loadSave = function () { AB.save = read(); return AB.save; };
  AB.store = function () {               // another open tab may have gone further: a level never goes down
    var old = read();
    AB.IDS.forEach(function (id) { AB.save.levels[id] = Math.max(AB.save.levels[id], old.levels[id]); });
    write();
  };
  AB.addLevels = function (id, n) {
    AB.store();
    var from = AB.save.levels[id];
    AB.save.levels[id] = AB.cleanLevel(from + n);
    write();
    return { from: from, to: AB.save.levels[id] };
  };
})();
