'use strict';
// A match: a lobby of players and a series of rounds ending in a final.
const Match = (() => {
  const NAMES = { tiles: 'Tumble Tiles', spin: 'Spin Cycle' };

  class Match {
    // mode: 'ranked' | 'casual' | 'practice'
    constructor(game, mode, opts) {
      opts = opts || {};
      this.game = game;
      this.mode = mode;
      this.seed = U.R.int(1, 1e9);
      this.rng = U.rng(this.seed);
      const n = mode === 'practice' ? 8 : 20;
      this.size = n;
      const st = Ranked.state;
      let ratings;
      if (mode === 'ranked') ratings = Ranked.lobbyRatings(n - 1, this.rng);
      else if (mode === 'casual') {
        const mean = U.clamp(Math.min(st.mmr, 1050) - 80, 680, 1100);
        ratings = []; for (let i = 0; i < n - 1; i++) ratings.push(U.clamp(mean + this.rng.gauss() * 150, 500, 1700));
      } else {
        ratings = []; for (let i = 0; i < n - 1; i++) ratings.push(650 + this.rng() * 300);
      }
      const prof = game.profile;
      this.entrants = [{ id: 0, name: prof.name || 'You', isPlayer: true, rating: st.mmr, skill: 0.8, look: { color: prof.color, hat: prof.hat, eyes: prof.eyes } }];
      const used = new Set([this.entrants[0].name]);
      ratings.forEach((r, i) => {
        let name = U.botName(this.rng);
        while (used.has(name)) name = U.botName(this.rng);
        used.add(name);
        this.entrants.push({ id: i + 1, name, isPlayer: false, rating: r, skill: Ranked.skillFromRating(r), look: Cosmetics.randomLook(this.rng, r) });
      });
      this.alive = this.entrants.slice();
      this.places = new Map();
      this.roundIdx = 0;
      this.rounds = this.plan(opts);
      this.divBefore = st.div;
    }

    avgSkill() {
      let s = 0;
      for (const e of this.entrants) if (!e.isPlayer) s += e.skill;
      return s / Math.max(1, this.entrants.length - 1);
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
      const list = [{ type: 'race', quota: 12 }, { type: mid, quota: 6 }, { type: fin, quota: 1, final: true }];
      return list.map((rd, i) => Object.assign(rd, {
        index: i, total: list.length,
        diff: U.clamp(0.1 + avg * 0.55 + i * 0.13, 0, 1),
        seed: r.int(1, 1e9), name: name(rd.type, rd.final),
      }));
    }

    get current() { return this.rounds[this.roundIdx]; }
    get next() { return this.rounds[this.roundIdx + 1] || null; }

    startRound() {
      return new Round.Round(this.game, this.current, this.alive);
    }

    // Returns { done, playerQualified }
    roundFinished(result) {
      const cfg = this.current;
      result.order.forEach((id, idx) => {
        if (cfg.final || cfg.practice || !result.qualified.has(id)) this.places.set(id, idx + 1);
      });
      this.lastResult = result;
      const pq = result.qualified.has(0);
      if (cfg.practice || cfg.final || !pq) return { done: true, playerQualified: pq };
      this.alive = this.alive.filter((e) => result.qualified.has(e.id));
      this.roundIdx++;
      return { done: false, playerQualified: true };
    }

    // Leaving early counts as being knocked out right now
    forfeit() {
      if (!this.places.has(0)) this.places.set(0, this.alive.length);
      this.forfeited = true;
    }

    finish() {
      const place = this.places.get(0) || this.alive.length;
      const won = place === 1;
      const reachedFinal = this.roundIdx >= this.rounds.length - 1 && !this.forfeited;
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
          rpDelta: ranked ? ranked.rpDelta : null,
          placement: ranked ? ranked.placement : false,
          div: Ranked.state.div, rp: Ranked.state.rp,
        });
      }
      const unlocks = this.game.newUnlocks(unlockBefore);
      return { mode: this.mode, place, players: this.size, won, reachedFinal, ranked, unlocks, rounds: this.rounds.slice(0, this.roundIdx + 1) };
    }
  }

  return { Match };
})();
