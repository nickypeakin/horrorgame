'use strict';
// The ranked system.
//  - A hidden skill rating (MMR, Elo-style) decides how good the bots in your lobby are.
//  - Visible Rank Points (RP) move you through 15 divisions (Bronze III .. Diamond I) and then Champion.
//  - The first 5 ranked matches are placement matches. After them you are placed from your MMR.
const Ranked = (() => {
  const TIERS = [
    { id: 'bronze', name: 'Bronze', color: '#e09a5c', dark: '#7a4520', entry: 0 },
    { id: 'silver', name: 'Silver', color: '#d6dfeb', dark: '#5d6b80', entry: 4 },
    { id: 'gold', name: 'Gold', color: '#ffd23f', dark: '#a0700a', entry: 8 },
    { id: 'platinum', name: 'Platinum', color: '#5fe0cf', dark: '#1d7d76', entry: 12 },
    { id: 'diamond', name: 'Diamond', color: '#9ccfff', dark: '#3456c4', entry: 16 },
    { id: 'champion', name: 'Champion', color: '#ff6fb5', dark: '#7d1d63', entry: 20 },
  ];
  const CHAMPION = 15;
  const PLACEMENTS = 5;
  const SHIELD_GAMES = 3;
  const SEASON = 1;
  // RP for each placement in a 20-player match (scaled for other sizes)
  const PLACE_RP = [60, 46, 40, 35, 31, 28, 25, 22, 18, 16, 14, 12, 10, 8, 6, 5, 4, 3, 2, 1];
  const ROMAN = ['III', 'II', 'I'];

  const tierOf = (div) => Math.min(5, Math.floor(div / 3));
  const divName = (div) => (div >= CHAMPION ? 'Champion' : TIERS[tierOf(div)].name + ' ' + ROMAN[div % 3]);
  const divMMR = (div) => 800 + div * 50;
  const mmrToDiv = (m) => U.clamp(Math.floor((m - 800) / 50), 0, CHAMPION);
  const skillFromRating = (r) => U.clamp((r - 600) / 1100, 0.04, 1);

  function fresh() {
    return {
      season: SEASON, div: 0, rp: 0, mmr: 1000, placementsLeft: PLACEMENTS, placementPlaces: [],
      shield: 0, streak: 0, peakDiv: 0, peakRp: 0,
      ranked: { played: 0, crowns: 0, finals: 0, top3: 0, sumPlace: 0, best: 0 },
      all: { matches: 0, crowns: 0 },
      history: [],
    };
  }
  let S = fresh();

  function load() {
    const saved = U.store.get('ranked', null);
    S = fresh();
    if (saved && typeof saved === 'object') {
      Object.assign(S, saved);
      S.ranked = Object.assign(fresh().ranked, saved.ranked || {});
      S.all = Object.assign(fresh().all, saved.all || {});
      if (!Array.isArray(S.history)) S.history = [];
    }
    return S;
  }
  function save() { U.store.set('ranked', S); }
  function reset() { S = fresh(); save(); }

  // stats used by the cosmetics unlock checks
  function unlockStats() {
    return { peakDiv: S.placementsLeft > 0 ? -1 : S.peakDiv, crowns: S.all.crowns, matches: S.all.matches };
  }

  // The rating range of bots in your next ranked lobby
  function lobbyRatings(n, rng) {
    const sd = S.placementsLeft > 0 ? 130 : 75;
    const out = [];
    for (let i = 0; i < n; i++) out.push(U.clamp(S.mmr + rng.gauss() * sd, 500, 2000));
    return out;
  }

  function placeRP(place, players) {
    const idx = Math.round((place - 1) / Math.max(1, players - 1) * (PLACE_RP.length - 1));
    return PLACE_RP[U.clamp(idx, 0, PLACE_RP.length - 1)];
  }

  // m: { place, players, won, reachedFinal, opponents: [{rating, place|null}] }
  // place null for an opponent means "still in the match when you went out" (they finished above you)
  function applyRanked(m) {
    const before = { div: S.div, rp: S.rp, placementsLeft: S.placementsLeft, mmr: S.mmr };
    const res = { lines: [], before, promoted: false, demoted: false, shieldUsed: false, placed: false, placement: false };

    // ---- hidden MMR (multiplayer Elo) ----
    let sum = 0;
    for (const o of m.opponents) {
      const sc = o.place == null ? 0 : (m.place < o.place ? 1 : m.place > o.place ? 0 : 0.5);
      const exp = 1 / (1 + Math.pow(10, (o.rating - S.mmr) / 400));
      sum += sc - exp;
    }
    const K = S.placementsLeft > 0 ? 170 : 64;
    const mmrDelta = Math.round(K * sum / Math.max(1, m.opponents.length));
    S.mmr = U.clamp(S.mmr + mmrDelta, 400, 2400);
    res.mmrDelta = mmrDelta;

    // ---- stats ----
    S.ranked.played++;
    S.ranked.sumPlace += m.place;
    if (!S.ranked.best || m.place < S.ranked.best) S.ranked.best = m.place;
    if (m.won) S.ranked.crowns++;
    if (m.reachedFinal) S.ranked.finals++;
    if (m.place <= 3) S.ranked.top3++;
    S.streak = m.reachedFinal ? S.streak + 1 : 0;

    // ---- placement matches ----
    if (S.placementsLeft > 0) {
      res.placement = true;
      S.placementsLeft--;
      S.placementPlaces.push(m.place);
      res.placementIndex = PLACEMENTS - S.placementsLeft;
      if (S.placementsLeft === 0) {
        res.placed = true;
        S.div = U.clamp(mmrToDiv(S.mmr), 0, 8); // placements can put you as high as Gold I
        S.rp = S.div >= 8 && mmrToDiv(S.mmr) > 8 ? 50 : U.clamp(Math.round(((S.mmr - 800) % 50) / 50 * 100), 0, 90);
        S.peakDiv = Math.max(S.peakDiv, S.div);
        S.shield = SHIELD_GAMES;
      }
      res.after = { div: S.div, rp: S.rp };
      res.rpDelta = 0;
      save();
      return res;
    }

    // ---- RP ----
    const tier = tierOf(S.div);
    const base = placeRP(m.place, m.players);
    res.lines.push({ label: U.ordinal(m.place) + ' place', v: base });
    let total = base;
    if (m.won) { res.lines.push({ label: 'Crown bonus', v: 15 }); total += 15; }
    if (m.reachedFinal && S.streak >= 2) {
      const sb = Math.min(12, 3 * (S.streak - 1));
      res.lines.push({ label: 'Final streak x' + S.streak, v: sb });
      total += sb;
    }
    const entry = TIERS[tier].entry;
    if (entry) { res.lines.push({ label: TIERS[tier].name + ' entry cost', v: -entry }); total -= entry; }
    if (total > 0) {
      // climb faster if your skill is above your rank, slower if below
      const target = S.div >= CHAMPION ? divMMR(CHAMPION) + S.rp * 0.5 : divMMR(S.div) + 25;
      let adj = U.clamp(Math.round((S.mmr - target) / 15), -8, 10);
      if (total + adj < 1) adj = 1 - total;
      if (adj !== 0) {
        res.lines.push({ label: adj > 0 ? 'Skill bonus' : 'Skill adjustment', v: adj });
        total += adj;
      }
    }
    res.rpDelta = total;
    let rp = S.rp + total;
    let div = S.div;
    if (rp < 0) {
      if (div === 0) rp = 0;
      else if (S.shield > 0) { rp = 0; res.shieldUsed = true; res.lines.push({ label: 'Demotion shield', v: -(S.rp + total) }); }
      else { div--; rp = 75; res.demoted = true; }
    }
    while (div < CHAMPION && rp >= 100) {
      rp -= 100; div++; res.promoted = true;
    }
    if (res.promoted) S.shield = SHIELD_GAMES;
    else if (S.shield > 0) S.shield--;
    S.div = div; S.rp = rp;
    if (div > S.peakDiv || (div === S.peakDiv && rp > S.peakRp)) { S.peakDiv = div; S.peakRp = rp; }
    res.after = { div, rp };
    save();
    return res;
  }

  // Called for every finished match (any mode)
  function record(entry) {
    S.all.matches++;
    if (entry.won) S.all.crowns++;
    S.history.unshift(Object.assign({ t: Date.now() }, entry));
    if (S.history.length > 30) S.history.length = 30;
    save();
  }

  return {
    TIERS, CHAMPION, PLACEMENTS, SEASON, PLACE_RP,
    tierOf, divName, divMMR, mmrToDiv, skillFromRating, placeRP,
    load, save, reset, lobbyRatings, applyRanked, record, unlockStats,
    get state() { return S; },
  };
})();
