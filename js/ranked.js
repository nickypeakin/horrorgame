'use strict';
// The ranked system: everything runs on MMR (matchmaking rating, Elo-style).
//  - Every player has an MMR. Ranked lobbies are filled with bots near your MMR.
//  - After a ranked match your MMR goes up or down depending on how you placed against
//    everyone else's MMR: beating higher-rated players gains more, losing to lower-rated ones costs more.
//  - Your rank comes straight from your MMR: 15 divisions from Bronze III to Diamond I (50 MMR each),
//    then Masters from 1550 MMR.
//  - In Masters you also get a number (#1, #2, ...) on the season's Masters ladder. The other
//    Masters players on that ladder are simulated bot players who keep playing as you do.
//  - The first 5 ranked matches are placement matches: your MMR moves fast and your rank is
//    shown once they are done.
const Ranked = (() => {
  const TIERS = [
    { id: 'bronze', name: 'Bronze', color: '#e09a5c', dark: '#7a4520', from: 0 },
    { id: 'silver', name: 'Silver', color: '#d6dfeb', dark: '#5d6b80', from: 950 },
    { id: 'gold', name: 'Gold', color: '#ffd23f', dark: '#a0700a', from: 1100 },
    { id: 'platinum', name: 'Platinum', color: '#5fe0cf', dark: '#1d7d76', from: 1250 },
    { id: 'diamond', name: 'Diamond', color: '#9ccfff', dark: '#3456c4', from: 1400 },
    { id: 'masters', name: 'Masters', color: '#ff6fb5', dark: '#7d1d63', from: 1550 },
  ];
  const MASTERS = 15;
  const CHAMPION = MASTERS; // older name, kept for code that still uses it
  const DIV_SIZE = 50;
  const LADDER_SIZE = 250;
  const PLACEMENTS = 5;
  const SEASON = 1;
  const START_MMR = 1000;
  const K_NORMAL = 56;
  const K_PLACEMENT = 140;
  const ROMAN = ['III', 'II', 'I'];

  const tierOf = (div) => Math.min(5, Math.floor(div / 3));
  const divName = (div) => (div < 0 ? 'Unranked' : div >= MASTERS ? 'Masters' : TIERS[tierOf(div)].name + ' ' + ROMAN[div % 3]);
  const divMMR = (div) => 800 + div * DIV_SIZE; // the MMR where a division starts (Bronze III starts at 0)
  const mmrToDiv = (m) => U.clamp(Math.floor((m - 800) / DIV_SIZE), 0, MASTERS);
  const skillFromRating = (r) => U.clamp((r - 600) / 1100, 0.04, 1);
  // how far through its division an MMR is (0..1); Masters is always full
  const divProgress = (m) => {
    const d = mmrToDiv(m);
    if (d >= MASTERS) return 1;
    return U.clamp((m - divMMR(d)) / DIV_SIZE, 0, 1);
  };

  function fresh() {
    return {
      season: SEASON, mmr: START_MMR, div: -1, placementsLeft: PLACEMENTS, placementPlaces: [],
      streak: 0, peakDiv: -1, peakMmr: START_MMR,
      ranked: { played: 0, crowns: 0, finals: 0, top3: 0, sumPlace: 0, best: 0 },
      all: { matches: 0, crowns: 0, party: 0 },
      history: [],
      ladder: null, // the Masters ladder's bot players: [{ n: name, m: mmr, c: colour }]
      bestMastersPos: 0, // best (lowest) Masters place ever reached, 0 = never
    };
  }
  let S = fresh();

  // your rank right now (-1 while you still have placement matches)
  const rankDiv = () => (S.placementsLeft > 0 ? -1 : mmrToDiv(S.mmr));

  function load() {
    const saved = U.store.get('ranked', null);
    S = fresh();
    if (saved && typeof saved === 'object') {
      Object.assign(S, saved);
      S.ranked = Object.assign(fresh().ranked, saved.ranked || {});
      S.all = Object.assign(fresh().all, saved.all || {});
      if (!Array.isArray(S.history)) S.history = [];
      if (!Number.isFinite(S.mmr)) S.mmr = START_MMR;
      if (!Number.isFinite(S.peakMmr)) S.peakMmr = S.mmr;
    }
    S.div = rankDiv();
    if (S.div > S.peakDiv) S.peakDiv = S.div;
    return S;
  }
  function save() { U.store.set('ranked', S); }
  function reset() { S = fresh(); save(); }

  // stats used by the cosmetics unlock checks
  function unlockStats() {
    return {
      peakDiv: S.placementsLeft > 0 ? -1 : S.peakDiv, crowns: S.all.crowns, matches: S.all.matches,
      party: S.all.party || 0, finals: S.ranked.finals, bestMastersPos: S.bestMastersPos || 0,
    };
  }

  // ---------- the Masters ladder ----------
  // MMR by ladder place: #1 about 2400, #10 about 2100, #50 about 1900, #250 about 1560
  function ensureLadder() {
    if (Array.isArray(S.ladder) && S.ladder.length === LADDER_SIZE && S.ladder.every((b) => Number.isFinite(b.m))) return;
    const r = U.rng(U.R.int(1, 1e9));
    const used = new Set();
    S.ladder = [];
    for (let p = 1; p <= LADDER_SIZE; p++) {
      let n = U.botName(r);
      while (used.has(n)) n = U.botName(r);
      used.add(n);
      const m = Math.max(1550, Math.round(1550 + 850 * Math.exp(-(p - 1) / 55) + r.range(-15, 15)));
      S.ladder.push({ n, m, c: r.int(0, 11) });
    }
  }
  // the bots keep playing their own matches too
  function driftLadder() {
    ensureLadder();
    const r = U.rng(U.R.int(1, 1e9));
    for (const b of S.ladder) b.m = Math.max(1550, Math.round(b.m + r.gauss() * 10 + 0.2));
  }
  function mastersPos(mmr) {
    const mine = mmr == null ? S.mmr : mmr;
    if (S.placementsLeft > 0 || mmrToDiv(mine) < MASTERS) return 0;
    ensureLadder();
    let above = 0;
    for (const b of S.ladder) if (b.m > mine) above++;
    return above + 1;
  }
  // the ladder's top 10 and the players around you
  function ladderView(around) {
    ensureLadder();
    const you = rankDiv() >= MASTERS;
    const rows = S.ladder.map((b) => ({ name: b.n, mmr: b.m, c: b.c, you: false }));
    if (you) rows.push({ name: null, mmr: S.mmr, you: true });
    rows.sort((a, b) => b.mmr - a.mmr || (a.you ? -1 : b.you ? 1 : 0));
    rows.forEach((row, i) => { row.pos = i + 1; });
    const top = rows.slice(0, 10);
    let near = [];
    if (you) {
      const i = rows.findIndex((x) => x.you);
      if (i >= 10) near = rows.slice(Math.max(10, i - (around || 2)), i + (around || 2) + 1);
    }
    return { top, near, size: rows.length };
  }

  // The MMRs of the bots in your next ranked lobby
  function lobbyRatings(n, rng) {
    const sd = S.placementsLeft > 0 ? 130 : 80;
    const out = [];
    for (let i = 0; i < n; i++) out.push(Math.round(U.clamp(S.mmr + rng.gauss() * sd, 500, 2600)));
    return out;
  }

  // The MMR maths, shared with the results screen
  // opponents: [{ rating, place|null }]; place null = "still in when you went out" (they beat you)
  function mmrChange(myMmr, place, opponents, K) {
    let sum = 0, expAbove = 0, beat = 0, lostTo = 0, avg = 0;
    for (const o of opponents) {
      const sc = o.place == null ? 0 : (place < o.place ? 1 : place > o.place ? 0 : 0.5);
      const exp = 1 / (1 + Math.pow(10, (o.rating - myMmr) / 400));
      sum += sc - exp;
      expAbove += 1 - exp;
      if (sc === 1) beat++; else if (sc === 0) lostTo++;
      avg += o.rating;
    }
    const n = Math.max(1, opponents.length);
    return {
      delta: Math.round(K * sum / n), beat, lostTo,
      expectedPlace: Math.max(1, Math.round(1 + expAbove)), avgOpp: Math.round(avg / n),
    };
  }

  // m: { place, players, won, reachedFinal, opponents: [{rating, place|null}] }
  function applyRanked(m) {
    const before = { div: rankDiv(), mmr: S.mmr, placementsLeft: S.placementsLeft, mpos: mastersPos() };
    driftLadder();
    const placement = S.placementsLeft > 0;
    const c = mmrChange(S.mmr, m.place, m.opponents, placement ? K_PLACEMENT : K_NORMAL);
    S.mmr = U.clamp(S.mmr + c.delta, 400, 3000);
    const res = Object.assign({ before, mmrDelta: c.delta, placement, placed: false, promoted: false, demoted: false }, c);

    // stats
    S.ranked.played++;
    S.ranked.sumPlace += m.place;
    if (!S.ranked.best || m.place < S.ranked.best) S.ranked.best = m.place;
    if (m.won) S.ranked.crowns++;
    if (m.reachedFinal) S.ranked.finals++;
    if (m.place <= 3) S.ranked.top3++;
    S.streak = m.reachedFinal ? S.streak + 1 : 0;
    S.peakMmr = Math.max(S.peakMmr || 0, S.mmr);

    if (placement) {
      S.placementsLeft--;
      S.placementPlaces.push(m.place);
      res.placementIndex = PLACEMENTS - S.placementsLeft;
      res.placed = S.placementsLeft === 0;
    }
    S.div = rankDiv();
    if (S.div > S.peakDiv) S.peakDiv = S.div;
    if (!placement) {
      res.promoted = S.div > before.div;
      res.demoted = S.div < before.div;
    }
    const mpos = mastersPos();
    if (mpos && (!S.bestMastersPos || mpos < S.bestMastersPos)) S.bestMastersPos = mpos;
    res.after = { div: S.div, mmr: S.mmr, mpos };
    save();
    return res;
  }

  // Called for every finished match (any mode)
  function record(entry) {
    S.all.matches++;
    if (entry.won) S.all.crowns++;
    if (entry.mode === 'party') S.all.party = (S.all.party || 0) + 1;
    S.history.unshift(Object.assign({ t: Date.now() }, entry));
    if (S.history.length > 30) S.history.length = 30;
    save();
  }

  return {
    TIERS, MASTERS, CHAMPION, PLACEMENTS, SEASON, LADDER_SIZE, DIV_SIZE, START_MMR,
    tierOf, divName, divMMR, mmrToDiv, divProgress, skillFromRating, rankDiv, mastersPos, ladderView, ensureLadder,
    load, save, reset, lobbyRatings, mmrChange, applyRanked, record, unlockStats,
    get state() { return S; },
  };
})();
