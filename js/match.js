'use strict';
// A match: a lobby of players and a series of rounds ending in a final.
const Match = (() => {
  const NAMES = { tiles: 'Tumble Tiles', spin: 'Spin Cycle' };

  class Match {
    // mode: 'ranked' | 'casual' | 'practice' | 'party' (online with friends, this computer hosts)
    constructor(game, mode, opts) {
      opts = opts || {};
      this.game = game;
      this.mode = mode;
      this.seed = U.R.int(1, 1e9);
      this.rng = U.rng(this.seed);
      const humans = mode === 'party' ? (opts.humans || []) : [];
      let n = mode === 'practice' ? 8 : 20;
      if (mode === 'party') n = opts.bots === 'none' ? humans.length + 1 : Math.max(20, humans.length + 1);
      this.size = n;
      const nBots = n - 1 - humans.length;
      const st = Ranked.state;
      let ratings;
      if (mode === 'party') {
        const mean = { easy: 760, normal: 950, hard: 1250 }[opts.bots] || 950;
        ratings = []; for (let i = 0; i < nBots; i++) ratings.push(U.clamp(mean + this.rng.gauss() * 110, 500, 1800));
      } else if (mode === 'ranked') ratings = Ranked.lobbyRatings(n - 1, this.rng);
      else if (mode === 'casual') {
        const mean = U.clamp(Math.min(st.mmr, 1050) - 80, 680, 1100);
        ratings = []; for (let i = 0; i < n - 1; i++) ratings.push(U.clamp(mean + this.rng.gauss() * 150, 500, 1700));
      } else {
        ratings = []; for (let i = 0; i < n - 1; i++) ratings.push(650 + this.rng() * 300);
      }
      const prof = game.profile;
      this.entrants = [{ id: 0, name: prof.name || 'You', isPlayer: true, rating: Math.round(st.mmr), unranked: st.placementsLeft > 0, skill: 0.8, look: { color: prof.color, hat: prof.hat, eyes: prof.eyes } }];
      if (mode === 'party') Object.assign(this.entrants[0], { human: true, pid: 'host' });
      const used = new Set([this.entrants[0].name]);
      for (const h of humans) {
        used.add(h.name);
        const mmr = h.bn && Number.isFinite(h.bn.mmr) ? h.bn.mmr : Ranked.START_MMR;
        this.entrants.push({ id: this.entrants.length, name: h.name, isPlayer: false, human: true, pid: h.pid, rating: mmr, unranked: !!(h.bn && h.bn.div < 0), skill: 0.5, look: h.look });
      }
      ratings.forEach((r) => {
        let name = U.botName(this.rng);
        while (used.has(name)) name = U.botName(this.rng);
        used.add(name);
        this.entrants.push({ id: this.entrants.length, name, isPlayer: false, rating: r, skill: Ranked.skillFromRating(r), look: Cosmetics.randomLook(this.rng, r) });
      });
      this.alive = this.entrants.slice();
      this.places = new Map();
      this.roundIdx = 0;
      this.rounds = this.plan(opts);
      this.divBefore = st.div;
    }

    avgSkill() {
      let s = 0, n = 0;
      for (const e of this.entrants) if (!e.isPlayer && !e.human) { s += e.skill; n++; }
      return n ? s / n : 0.4;
    }

    plan(opts) {
      const r = this.rng;
      const avg = this.avgSkill();
      const raceNames = r.shuffle(Arenas.RACE_NAMES.slice());
      const name = (type, final) => (type === 'race' ? (final ? 'Crown Climb' : raceNames.pop()) : NAMES[type]);
      if (this.mode === 'practice') {
        const type = opts.type || 'race';
        return [{ type, quota: this.size, practice: true, index: 0, total: 1, diff: 0.35, seed: r.int(1, 1e9), name: name(type, false) }];
      }
      const mid = r.pick(['race', 'tiles', 'spin', 'race']);
      const finPool = ['race', 'tiles', 'spin'].filter((x) => x !== mid || x === 'race');
      const fin = r.pick(finPool);
      // fewer rounds when there are only a few players (a party with no bots)
      const N = this.size;
      let list;
      if (N <= 3) list = [{ type: fin, quota: 1, final: true }];
      else if (N <= 7) list = [{ type: 'race', quota: Math.ceil(N / 2) }, { type: fin, quota: 1, final: true }];
      else {
        const q1 = N >= 20 ? 12 : Math.max(4, Math.round(N * 0.6));
        const q2 = N >= 20 ? 6 : Math.max(2, Math.round(q1 * 0.5));
        list = [{ type: 'race', quota: q1 }, { type: mid, quota: q2 }, { type: fin, quota: 1, final: true }];
      }
      return list.map((rd, i) => Object.assign(rd, {
        index: i, total: list.length,
        diff: U.clamp(0.1 + avg * 0.55 + i * 0.13, 0, 1),
        seed: r.int(1, 1e9), name: name(rd.type, rd.final),
      }));
    }

    get current() { return this.rounds[this.roundIdx]; }
    get next() { return this.rounds[this.roundIdx + 1] || null; }

    startRound() {
      if (this.current.final && this.alive.some((e) => e.isPlayer)) this.inFinal = true;
      const cfg = this.mode === 'party' ? Object.assign({}, this.current, { net: 'host' }) : this.current;
      return new Round.Round(this.game, cfg, this.alive);
    }

    // Returns { done, playerQualified }
    roundFinished(result) {
      const cfg = this.current;
      result.order.forEach((id, idx) => {
        if (cfg.final || cfg.practice || !result.qualified.has(id)) this.places.set(id, idx + 1);
      });
      this.lastResult = result;
      const pq = result.qualified.has(0);
      if (cfg.practice || cfg.final) return { done: true, playerQualified: pq };
      // with friends the match goes on while any of them is still in; otherwise it ends when you're out
      const goOn = this.mode === 'party' ? this.entrants.some((e) => e.human && result.qualified.has(e.id)) : pq;
      if (!goOn) return { done: true, playerQualified: pq };
      this.alive = this.alive.filter((e) => result.qualified.has(e.id));
      this.roundIdx++;
      return { done: false, playerQualified: pq };
    }

    // Leaving early counts as being knocked out right now
    forfeit() {
      if (!this.places.has(0)) this.places.set(0, this.alive.length);
      this.forfeited = true;
    }

    finish() {
      const place = this.places.get(0) || this.alive.length;
      const won = place === 1;
      const reachedFinal = !!this.inFinal && !this.forfeited;
      const unlockBefore = this.game.unlockSnapshot();
      let ranked = null;
      if (this.mode === 'ranked') {
        const opponents = this.entrants.filter((e) => !e.isPlayer).map((e) => ({
          rating: e.rating, place: this.places.has(e.id) ? this.places.get(e.id) : null,
        }));
        ranked = Ranked.applyRanked({ place, players: this.size, won, reachedFinal, opponents });
      }
      if (this.mode !== 'practice') {
        Ranked.record({
          mode: this.mode, place, players: this.size, won,
          rounds: this.rounds.slice(0, this.roundIdx + 1).map((r) => r.name),
          mmrDelta: ranked ? ranked.mmrDelta : null,
          placement: ranked ? ranked.placement : false,
          div: Ranked.state.div, mmr: Math.round(Ranked.state.mmr),
        });
      }
      const unlocks = this.game.newUnlocks(unlockBefore);
      const sum = { mode: this.mode, place, players: this.size, won, reachedFinal, ranked, unlocks, rounds: this.rounds.slice(0, this.roundIdx + 1) };
      // everyone in the match, with their MMR, for the results screen
      sum.lobby = this.entrants.map((e) => ({
        name: e.name, mmr: Math.round(e.isPlayer ? Ranked.state.mmr : e.rating), place: e.isPlayer ? place : (this.places.get(e.id) || null),
        you: !!e.isPlayer, unranked: e.isPlayer ? Ranked.state.placementsLeft > 0 : !!e.unranked, human: !!e.human,
      }));
      if (this.mode === 'party') {
        // everyone who played as a person, best first
        sum.standings = this.entrants.filter((e) => e.pid).map((e) => ({ id: e.id, pid: e.pid, name: e.name, place: this.places.get(e.id) || null, left: !e.human && e.pid !== 'host', mmr: Math.round(e.rating) }))
          .sort((a, b) => (a.place || 99) - (b.place || 99));
        const w = this.entrants.find((e) => this.places.get(e.id) === 1);
        sum.winner = w ? w.name : null;
        sum.names = sum.rounds.map((r) => r.name);
      }
      return sum;
    }
  }

  return { Match };
})();
