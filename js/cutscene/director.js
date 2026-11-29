// Plays a list of "acts", each made of timed "shots". Every act positions its actors
// from the act clock T, so any shot can be jumped to (skip / debug) and still look right.
(function (G) {
  function Director(acts, ctx) {
    this.ctx = ctx;
    this.acts = acts;
    this.shots = [];
    let gt = 0;
    acts.forEach((act) => {
      let at = 0;
      act.shots.forEach((s) => {
        s.act = act; s.actStart = at; s.globalStart = gt;
        at += s.dur; gt += s.dur;
        this.shots.push(s);
      });
      act.dur = at;
    });
    this.total = gt;
    this.i = -1; this.t = 0; this.running = false; this.onDone = null;
  }

  Director.prototype.find = function (name) {
    return this.shots.findIndex((s) => s.name === name);
  };

  Director.prototype.start = function (index, t) {
    this.running = true;
    this.i = -1;
    this.enter(index || 0, t || 0, true);
  };

  // jumped = true when starting mid-shot (skip/debug): cues before t are skipped.
  // On a normal hand-off the leftover frame time still fires the new shot's t=0 cues.
  Director.prototype.enter = function (i, t, jumped) {
    const prev = this.shots[this.i];
    const s = this.shots[i];
    if (prev && prev.exit) prev.exit(this.ctx);
    if (!prev || prev.act !== s.act) {
      if (prev && prev.act.exit) prev.act.exit(this.ctx);
      if (s.act.setup) s.act.setup(this.ctx);
    }
    this.i = i; this.t = t || 0;
    if (s.enter) s.enter(this.ctx);
    s._fired = (s.cues || []).map((c) => jumped && c[0] < this.t);
    this.step(0);
  };

  Director.prototype.step = function (dt) {
    const s = this.shots[this.i];
    const t0 = this.t;
    this.t += dt;
    if (s.cues) {
      for (let k = 0; k < s.cues.length; k++) {
        if (!s._fired[k] && this.t >= s.cues[k][0]) {
          s._fired[k] = true;
          s.cues[k][1](this.ctx, this.t - s.cues[k][0]);
        }
      }
    }
    const T = s.actStart + Math.min(this.t, s.dur);
    if (s.act.update) s.act.update(this.ctx, T, dt);
    if (s.update) s.update(this.ctx, Math.min(this.t, s.dur), T, dt);
    return t0;
  };

  Director.prototype.update = function (dt) {
    if (!this.running) return;
    this.step(dt);
    const s = this.shots[this.i];
    if (this.t >= s.dur) {
      if (this.i + 1 < this.shots.length) this.enter(this.i + 1, this.t - s.dur);
      else this.finish();
    }
  };

  Director.prototype.finish = function () {
    if (!this.running) return;
    this.running = false;
    const s = this.shots[this.i];
    if (s && s.exit) s.exit(this.ctx);
    if (s && s.act.exit) s.act.exit(this.ctx);
    if (this.onDone) this.onDone();
  };

  Director.prototype.stop = function () { this.running = false; };

  // Global time position, for the skip bar / debugging
  Director.prototype.time = function () {
    const s = this.shots[this.i];
    return s ? s.globalStart + this.t : 0;
  };

  G.Director = Director;
})(window.Game);
