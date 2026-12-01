'use strict';
// Colours, hats and eyes. Some unlock by reaching a rank or winning crowns.
// Division index: 0 = Bronze III ... 3 = Silver III, 6 = Gold III, 9 = Platinum III, 12 = Diamond III, 15 = Champion
const Cosmetics = (() => {
  const COLORS = [
    { id: 'bubblegum', name: 'Bubblegum', hex: 0xff6fb5 },
    { id: 'tangerine', name: 'Tangerine', hex: 0xff9a3c },
    { id: 'lemon', name: 'Lemon', hex: 0xffd93b },
    { id: 'lime', name: 'Lime', hex: 0x7ed957 },
    { id: 'mint', name: 'Mint', hex: 0x3ddc97 },
    { id: 'sky', name: 'Sky', hex: 0x4cc3ff },
    { id: 'ocean', name: 'Ocean', hex: 0x3b7bff },
    { id: 'grape', name: 'Grape', hex: 0x9b5cff },
    { id: 'cherry', name: 'Cherry', hex: 0xff4d5e },
    { id: 'peach', name: 'Peach', hex: 0xffb4a2 },
    { id: 'snow', name: 'Snow', hex: 0xf4f4f8 },
    { id: 'cocoa', name: 'Cocoa', hex: 0x8a5a44 },
    { id: 'shadow', name: 'Shadow', hex: 0x3a3a4a, unlock: { matches: 10 } },
    { id: 'moonstone', name: 'Moonstone', hex: 0xb8c2d6, unlock: { rank: 3 } },
    { id: 'gilded', name: 'Gilded', hex: 0xe6b422, unlock: { rank: 6 } },
    { id: 'pearl', name: 'Sea Pearl', hex: 0x5fd4c4, unlock: { rank: 9 } },
    { id: 'ice', name: 'Ice Crystal', hex: 0xa9e8ff, unlock: { rank: 12 } },
    { id: 'ruby', name: 'Champion Ruby', hex: 0xe0115f, unlock: { rank: 15 } },
  ];
  const HATS = [
    { id: 'none', name: 'No hat' },
    { id: 'beanie', name: 'Beanie' },
    { id: 'cone', name: 'Party Cone' },
    { id: 'bow', name: 'Big Bow' },
    { id: 'cap', name: 'Cap' },
    { id: 'propeller', name: 'Propeller', unlock: { rank: 3 } },
    { id: 'horns', name: 'Horns', unlock: { rank: 6 } },
    { id: 'halo', name: 'Halo', unlock: { rank: 9 } },
    { id: 'star', name: 'Star Tiara', unlock: { rank: 12 } },
    { id: 'laurel', name: 'Champion Laurel', unlock: { rank: 15 } },
    { id: 'crown', name: 'Crown', unlock: { crowns: 1 } },
    { id: 'tophat', name: 'Top Hat', unlock: { crowns: 5 } },
  ];
  const EYES = [
    { id: 'round', name: 'Round' },
    { id: 'happy', name: 'Happy' },
    { id: 'sleepy', name: 'Sleepy' },
    { id: 'fierce', name: 'Fierce' },
  ];

  function unlocked(item, stats) {
    const u = item.unlock;
    if (!u) return true;
    if (u.rank != null && (stats.peakDiv || 0) < u.rank) return false;
    if (u.crowns != null && (stats.crowns || 0) < u.crowns) return false;
    if (u.matches != null && (stats.matches || 0) < u.matches) return false;
    return true;
  }
  function requirement(item) {
    const u = item.unlock;
    if (!u) return '';
    if (u.rank != null) return 'Reach ' + Ranked.divName(u.rank);
    if (u.crowns != null) return 'Win ' + u.crowns + (u.crowns === 1 ? ' crown' : ' crowns');
    if (u.matches != null) return 'Play ' + u.matches + ' matches';
    return '';
  }
  const byId = (list, id) => list.find((x) => x.id === id) || list[0];

  // Random look for a bot
  function randomLook(r, rating) {
    const basic = COLORS.filter((c) => !c.unlock);
    const color = r.pick(basic).hex;
    let hat = 'none';
    const roll = r();
    if (roll < 0.55) hat = r.pick(['beanie', 'cone', 'bow', 'cap', 'none']);
    else if (rating != null) {
      const div = Ranked.mmrToDiv(rating);
      const pool = HATS.filter((h) => h.unlock && h.unlock.rank != null && h.unlock.rank <= div).map((h) => h.id);
      hat = pool.length ? r.pick(pool) : r.pick(['beanie', 'cone']);
    }
    return { color, hat, eyes: r.pick(EYES).id };
  }

  return { COLORS, HATS, EYES, unlocked, requirement, byId, randomLook };
})();
