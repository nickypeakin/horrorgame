'use strict';
// Colours, hats and eyes. Some unlock by reaching a rank or winning crowns.
// Division index: 0 = Bronze III ... 3 = Silver III, 6 = Gold III, 9 = Platinum III, 12 = Diamond III, 15 = Masters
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
    { id: 'ruby', name: 'Masters Ruby', hex: 0xe0115f, unlock: { rank: 15 } },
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
    { id: 'laurel', name: 'Masters Laurel', unlock: { rank: 15 } },
    { id: 'crown', name: 'Crown', unlock: { crowns: 1 } },
    { id: 'tophat', name: 'Top Hat', unlock: { crowns: 5 } },
  ];
  const EYES = [
    { id: 'round', name: 'Round' },
    { id: 'happy', name: 'Happy' },
    { id: 'sleepy', name: 'Sleepy' },
    { id: 'fierce', name: 'Fierce' },
  ];

  // Ranked cards: one for every rank, plus two for the very top of Masters
  const CARDS = [
    { id: 'none', name: 'No card' },
    { id: 'bronze', name: 'Bronze Card', tier: 'bronze', unlock: { rank: 0 } },
    { id: 'silver', name: 'Silver Card', tier: 'silver', unlock: { rank: 3 } },
    { id: 'gold', name: 'Gold Card', tier: 'gold', unlock: { rank: 6 } },
    { id: 'platinum', name: 'Platinum Card', tier: 'platinum', unlock: { rank: 9 } },
    { id: 'diamond', name: 'Diamond Card', tier: 'diamond', unlock: { rank: 12 } },
    { id: 'masters', name: 'Masters Card', tier: 'masters', unlock: { rank: 15 } },
    { id: 'top10', name: 'Masters Top 10 Card', tier: 'masters', special: 'TOP 10', unlock: { mastersPos: 10 } },
    { id: 'top1', name: 'Masters #1 Card', tier: 'masters', special: '#1', unlock: { mastersPos: 1 } },
  ];
  // Banner backgrounds (CSS backgrounds)
  const BANNERS = [
    { id: 'candy', name: 'Candy', css: 'linear-gradient(120deg, #ff7ab8, #ffb36b)' },
    { id: 'sky', name: 'Sky', css: 'linear-gradient(120deg, #5fd4ff, #3d6bff)' },
    { id: 'mint', name: 'Mint', css: 'linear-gradient(120deg, #5ef0b0, #20a89a)' },
    { id: 'grape', name: 'Grape', css: 'linear-gradient(120deg, #c08bff, #6a3df0)' },
    { id: 'night', name: 'Night', css: 'radial-gradient(circle at 80% 20%, #ffffff55 0 2px, transparent 3px) 0 0/26px 26px, linear-gradient(120deg, #2a1d4a, #5b3d9a)' },
    { id: 'stripes', name: 'Party Stripes', css: 'repeating-linear-gradient(45deg, #ff5fa2 0 16px, #ffd23f 16px 32px)', unlock: { matches: 5 } },
    { id: 'friends', name: 'Best Friends', css: 'radial-gradient(circle, #ffffff66 0 3px, transparent 4px) 0 0/22px 22px, linear-gradient(120deg, #3d8bff, #ff5fa2)', unlock: { party: 1 } },
    { id: 'confetti', name: 'Confetti', css: 'radial-gradient(circle at 20% 30%, #ffd23f 0 3px, transparent 4px) 0 0/30px 30px, radial-gradient(circle at 70% 70%, #4cc3ff 0 3px, transparent 4px) 0 0/34px 34px, linear-gradient(120deg, #ff8fc7, #a98bff)', unlock: { crowns: 1 } },
    { id: 'royal', name: 'Royal', css: 'repeating-linear-gradient(90deg, #ffd23f33 0 2px, transparent 2px 18px), linear-gradient(120deg, #4a1d7a, #b0247a)', unlock: { crowns: 5 } },
    { id: 'bronze', name: 'Bronze Shine', css: 'linear-gradient(120deg, #7a4520, #e09a5c 50%, #7a4520)', unlock: { rank: 0 } },
    { id: 'silver', name: 'Silver Frost', css: 'linear-gradient(120deg, #5d6b80, #e8eef6 50%, #5d6b80)', unlock: { rank: 3 } },
    { id: 'gold', name: 'Gold Rush', css: 'linear-gradient(120deg, #a0700a, #ffe27a 50%, #a0700a)', unlock: { rank: 6 } },
    { id: 'platinum', name: 'Platinum Wave', css: 'repeating-linear-gradient(135deg, #ffffff22 0 10px, transparent 10px 20px), linear-gradient(120deg, #1d7d76, #8ff0e2)', unlock: { rank: 9 } },
    { id: 'diamond', name: 'Diamond Prism', css: 'linear-gradient(60deg, #ffffff33 25%, transparent 25% 75%, #ffffff33 75%) 0 0/28px 48px, linear-gradient(120deg, #3456c4, #9ccfff)', unlock: { rank: 12 } },
    { id: 'masters', name: 'Masters Flame', css: 'radial-gradient(ellipse at 50% 120%, #ffd23f, transparent 60%), linear-gradient(120deg, #7d1d63, #ff5fa2 55%, #ff9a3c)', unlock: { rank: 15 } },
    { id: 'top1', name: 'Number One', css: 'radial-gradient(circle at 15% 50%, #fff6 0 30px, transparent 31px), repeating-conic-gradient(from 0deg at 15% 50%, #ffd23f 0 10deg, #ffb000 10deg 20deg)', unlock: { mastersPos: 1 } },
  ];
  // Titles shown under your name
  const TITLES = [
    { id: 'none', name: 'No title' },
    { id: 'rookie', name: 'Rookie' },
    { id: 'wobbler', name: 'Professional Wobbler' },
    { id: 'beans', name: 'Full of Beans' },
    { id: 'party', name: 'Party Animal', unlock: { party: 1 } },
    { id: 'regular', name: 'Regular', unlock: { matches: 10 } },
    { id: 'marathon', name: 'Marathon Runner', unlock: { matches: 50 } },
    { id: 'firstcrown', name: 'First Crown', unlock: { crowns: 1 } },
    { id: 'collector', name: 'Crown Collector', unlock: { crowns: 10 } },
    { id: 'finalist', name: 'Finalist', unlock: { finals: 10 } },
    { id: 'bronze', name: 'Bronze Brawler', unlock: { rank: 0 } },
    { id: 'silver', name: 'Silver Sprinter', unlock: { rank: 3 } },
    { id: 'gold', name: 'Golden Bean', unlock: { rank: 6 } },
    { id: 'platinum', name: 'Platinum Pro', unlock: { rank: 9 } },
    { id: 'diamond', name: 'Diamond Dasher', unlock: { rank: 12 } },
    { id: 'masters', name: 'Master Bean', unlock: { rank: 15 } },
    { id: 'top10', name: 'Top 10 Master', unlock: { mastersPos: 10 } },
    { id: 'top1', name: 'The #1 Master', unlock: { mastersPos: 1 } },
  ];

  function unlocked(item, stats) {
    const u = item.unlock;
    if (!u) return true;
    if (u.rank != null && (stats.peakDiv == null ? -1 : stats.peakDiv) < u.rank) return false;
    if (u.crowns != null && (stats.crowns || 0) < u.crowns) return false;
    if (u.matches != null && (stats.matches || 0) < u.matches) return false;
    if (u.party != null && (stats.party || 0) < u.party) return false;
    if (u.finals != null && (stats.finals || 0) < u.finals) return false;
    if (u.mastersPos != null && !(stats.bestMastersPos && stats.bestMastersPos <= u.mastersPos)) return false;
    return true;
  }
  function requirement(item) {
    const u = item.unlock;
    if (!u) return '';
    if (u.rank != null) return u.rank === 0 ? 'Finish your placement matches' : 'Reach ' + Ranked.divName(u.rank);
    if (u.crowns != null) return 'Win ' + u.crowns + (u.crowns === 1 ? ' crown' : ' crowns');
    if (u.matches != null) return 'Play ' + u.matches + ' matches';
    if (u.party != null) return 'Play a match with friends';
    if (u.finals != null) return 'Reach ' + u.finals + ' ranked finals';
    if (u.mastersPos != null) return u.mastersPos === 1 ? 'Become the #1 Masters player' : 'Reach the Masters top ' + u.mastersPos;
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

  return { COLORS, HATS, EYES, CARDS, BANNERS, TITLES, unlocked, requirement, byId, randomLook };
})();
