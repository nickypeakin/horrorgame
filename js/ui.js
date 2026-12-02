'use strict';
// Everything on top of the 3D view: menus, rank emblems, lobby, HUD and results.
const UI = (() => {
  const $ = (id) => document.getElementById(id);
  const SCREENS = ['menu', 'practice', 'custom', 'ranks', 'settings', 'help', 'party', 'lobby', 'between', 'results', 'pause', 'confirm'];
  let game = null;
  let backTarget = 'menu';
  let uid = 0;
  const timers = [];
  const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); return t; };
  const clearTimers = () => { while (timers.length) clearTimeout(timers.pop()); };

  const api = { menuView: 'menu', ffHeld: false };

  // ---------------- rank emblems (SVG) ----------------
  function emblem(div, o) {
    o = o || {};
    const unr = div == null || div < 0;
    const tier = unr ? null : Ranked.TIERS[Ranked.tierOf(div)];
    const c1 = unr ? '#ddd6f3' : tier.color, c2 = unr ? '#8a80a8' : tier.dark;
    const id = 'emb' + (uid++);
    const champ = !unr && div >= Ranked.MASTERS;
    const outer = champ
      ? 'M50 2 L62 14 L80 10 L84 30 L98 42 L88 58 L92 78 L72 82 L60 98 L50 88 L40 98 L28 82 L8 78 L12 58 L2 42 L16 30 L20 10 L38 14 Z'
      : 'M50 4 L88 17 L85 60 Q80 83 50 96 Q20 83 15 60 L12 17 Z';
    const inner = champ
      ? 'M50 14 L59 23 L73 20 L76 34 L86 43 L79 55 L82 70 L67 73 L58 85 L50 78 L42 85 L33 73 L18 70 L21 55 L14 43 L24 34 L27 20 L41 23 Z'
      : 'M50 12 L80 22 L78 59 Q74 77 50 88 Q26 77 22 59 L20 22 Z';
    const drop = '<path d="M50 32 C60 32 66 42 66 54 C66 64 59 70 50 70 C41 70 34 64 34 54 C34 42 40 32 50 32 Z" fill="#fff"/>'
      + `<ellipse cx="45" cy="51" rx="2.6" ry="3.6" fill="${c2}"/><ellipse cx="55" cy="51" rx="2.6" ry="3.6" fill="${c2}"/>`;
    const wings = '<path d="M34 52 C24 50 17 42 15 31 C24 35 30 39 35 45 Z" fill="#fff" opacity=".85"/><path d="M66 52 C76 50 83 42 85 31 C76 35 70 39 65 45 Z" fill="#fff" opacity=".85"/>';
    const crown = '<path d="M37 31 L38 19 L44 25 L50 15 L56 25 L62 19 L63 31 Z" fill="#fff"/>';
    let glyph = '';
    if (unr) glyph = `<text x="50" y="63" text-anchor="middle" font-size="40" font-weight="700" fill="#fff" font-family="Fredoka, sans-serif">?</text>`;
    else {
      switch (tier.id) {
        case 'bronze': glyph = drop; break;
        case 'silver': glyph = wings + drop; break;
        case 'gold': glyph = crown + drop; break;
        case 'platinum': glyph = wings + crown + drop; break;
        case 'diamond':
          glyph = `<path d="M50 22 L70 42 L50 76 L30 42 Z" fill="#fff"/><path d="M30 42 L70 42 M50 22 L42 42 L50 76 L58 42 Z" stroke="${c2}" stroke-width="2" fill="none" stroke-linejoin="round"/>` + wings;
          break;
        default:
          glyph = '<path d="M33 40 L35 22 L43 31 L50 18 L57 31 L65 22 L67 40 Z" fill="#fff"/><path d="M50 44 L54.5 54 L65 55 L57 62 L59.5 72 L50 66.5 L40.5 72 L43 62 L35 55 L45.5 54 Z" fill="#fff"/>';
      }
    }
    let pips = '';
    if (!unr && !champ && !o.noPips) {
      const n = 3 - (div % 3);
      for (let i = 0; i < n; i++) {
        const x = 50 + (i - (n - 1) / 2) * 11;
        pips += `<path d="M${x} 77 L${x + 4} 81 L${x} 85 L${x - 4} 81 Z" fill="#fff" stroke="${c2}" stroke-width="1.2"/>`;
      }
    }
    return `<svg viewBox="0 0 100 100" class="emb" aria-label="${unr ? 'Unranked' : Ranked.divName(div)}">
      <defs><linearGradient id="${id}" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>
      <path d="${outer}" fill="${c2}" stroke="#2a1d4a" stroke-width="3" stroke-linejoin="round"/>
      <path d="${inner}" fill="url(#${id})"/>
      <path d="${inner}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2"/>
      ${glyph}${pips}</svg>`;
  }

  // your rank as shown on buttons and screens: name, a line about MMR, and progress through the division
  function rankLabel() {
    const S = Ranked.state;
    const mmr = Math.round(S.mmr);
    if (S.placementsLeft > 0) {
      const done = Ranked.PLACEMENTS - S.placementsLeft;
      return { div: -1, name: 'Unranked', rp: `Placements ${done} / ${Ranked.PLACEMENTS} · ${mmr} MMR`, frac: done / Ranked.PLACEMENTS, mmr };
    }
    const div = Ranked.rankDiv();
    if (div >= Ranked.MASTERS) {
      const pos = Ranked.mastersPos();
      return { div, name: 'Masters #' + pos, rp: `${mmr} MMR · #${pos} of ${Ranked.LADDER_SIZE + 1}`, frac: 1, mpos: pos, mmr };
    }
    const next = Ranked.divMMR(div + 1);
    return { div, name: Ranked.divName(div), rp: `${mmr} MMR · ${next - mmr} to ${Ranked.divName(div + 1)}`, frac: Ranked.divProgress(S.mmr), mmr };
  }
  // short "Gold II · 1123" style label for any MMR (bots, friends)
  function mmrTag(mmr, unranked) {
    if (unranked) return 'Unranked · ' + Math.round(mmr);
    return Ranked.divName(Ranked.mmrToDiv(mmr)) + ' · ' + Math.round(mmr);
  }

  // ---------------- ranked cards and banners ----------------
  function rankCard(id, o) {
    o = o || {};
    const c = Cosmetics.CARDS.find((x) => x.id === id);
    const size = o.size ? ' ' + o.size : '';
    if (!c || c.id === 'none') return `<div class="rcard empty${size}"><span>No card</span></div>`;
    const ti = Math.max(0, Ranked.TIERS.findIndex((t) => t.id === c.tier));
    const t = Ranked.TIERS[ti];
    const div = ti === 5 ? Ranked.MASTERS : ti * 3;
    return `<div class="rcard t-${c.tier}${c.special ? ' special' : ''}${size}${o.locked ? ' locked' : ''}" style="--c1:${t.color};--c2:${t.dark}">
      <div class="rc-frame"></div><div class="rc-shine"></div>
      <div class="rc-top">SEASON ${Ranked.SEASON}</div>
      <div class="rc-emb">${emblem(div, { noPips: true })}</div>
      ${c.special ? `<div class="rc-special">${c.special}</div>` : ''}
      <div class="rc-name">${t.name.toUpperCase()}</div></div>`;
  }
  // b: { name, bg, card, title, div, mpos }
  function bannerHTML(b, o) {
    o = o || {};
    const bg = Cosmetics.BANNERS.find((x) => x.id === b.bg) || Cosmetics.BANNERS[0];
    const title = Cosmetics.TITLES.find((x) => x.id === b.title);
    const tt = title && title.id !== 'none' ? title.name : '';
    let rk = '';
    if (b.div != null) {
      const nm = b.div < 0 ? 'Unranked' : b.div >= Ranked.MASTERS ? 'Masters' + (b.mpos ? ' #' + b.mpos : '') : Ranked.divName(b.div);
      const mm = Number.isFinite(b.mmr) ? `<em>${Math.round(b.mmr)} MMR</em>` : '';
      rk = `<div class="pb-rank">${emblem(b.div)}<span>${nm}</span>${mm}</div>`;
    }
    const card = b.card && b.card !== 'none' ? `<div class="pb-card">${rankCard(b.card, { size: 'mini' })}</div>` : '';
    return `<div class="pbanner${o.small ? ' small' : ''}" style="background:${bg.css}">${card}`
      + `<div class="pb-main"><div class="pb-name">${U.esc(b.name)}${o.you ? ' <i>(you)</i>' : ''}${o.tag ? ` <span class="friend-tag">${o.tag}</span>` : ''}</div>`
      + `${tt ? `<div class="pb-title">${U.esc(tt)}</div>` : ''}</div>${rk}</div>`;
  }

  // ---------------- screens ----------------
  function show(name) {
    for (const s of SCREENS) $('screen-' + s).classList.toggle('on', s === name);
    api.menuView = name;
  }
  function hideAll() { show(null); }

  function init(g) {
    game = g;
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      Sfx.init();
      Sfx.play('click');
      act(b.getAttribute('data-act'));
    });
    document.addEventListener('pointerover', (e) => {
      if (e.target.closest && e.target.closest('.big-btn, .nav-btn, .pick')) Sfx.play('hover');
    });
    document.querySelectorAll('[data-practice]').forEach((b) => b.addEventListener('click', () => {
      Sfx.play('click');
      game.startMatch('practice', { type: b.getAttribute('data-practice') });
    }));
    // customise
    const nameIn = $('name-input');
    nameIn.addEventListener('input', () => {
      const v = nameIn.value.replace(/[^\w \-.]/g, '').slice(0, 16);
      game.profile.name = v.trim() || 'Player';
      game.saveProfile();
      refreshMenu();
      $('banner-preview').innerHTML = bannerHTML(game.bannerInfo());
    });
    // settings
    const S = game.settings;
    const bind = (id, key, conv, prop) => {
      const el = $(id);
      el.addEventListener('input', () => game.setSetting(key, conv(el[prop || 'value'])));
      el.addEventListener('change', () => game.setSetting(key, conv(el[prop || 'value'])));
    };
    bind('set-music', 'music', Number);
    bind('set-sfx', 'sfx', Number);
    bind('set-sens', 'sensitivity', Number);
    bind('set-invert', 'invertY', Boolean, 'checked');
    bind('set-quality', 'quality', Number);
    bind('set-fps', 'showFps', Boolean, 'checked');
    $('set-webgl').addEventListener('change', () => game.setSetting('useWebgl', $('set-webgl').checked));
    bind('set-tags', 'nameTags', Boolean, 'checked');
    $('reset-ranked').addEventListener('click', () => {
      confirmBox('Reset ranked?', 'This wipes your rank, skill rating, stats and match history. Your name and style stay.', () => {
        Ranked.reset();
        game.validateProfile();
        refreshMenu();
        show('settings');
        toast('Ranked progress reset');
      }, () => show('settings'));
    });
    // spectator buttons
    const ff = $('spec-ff');
    const ffOn = (e) => { e.preventDefault(); api.ffHeld = true; };
    const ffOff = () => { api.ffHeld = false; };
    ff.addEventListener('mousedown', ffOn); ff.addEventListener('touchstart', ffOn, { passive: false });
    window.addEventListener('mouseup', ffOff); window.addEventListener('touchend', ffOff);
    $('spec-next').addEventListener('click', () => { api.nextSpec = true; });
    $('pause-btn').addEventListener('click', () => game.pause(true));
    $('sb-btn').addEventListener('click', () => { api.sbOpen = !api.sbOpen; Sfx.play('click'); });
    $('pause-resume').addEventListener('click', () => { Sfx.play('click'); game.pause(false); });
    $('pause-settings').addEventListener('click', () => { Sfx.play('click'); backTarget = 'pause'; openSettings(); });
    $('pause-quit').addEventListener('click', () => {
      Sfx.play('click');
      confirmBox('Leave the match?', leaveText(), () => game.quitMatch(), () => show('pause'));
    });
    refreshMenu();
    show('menu');
  }

  function act(a) {
    switch (a) {
      case 'ranked': game.startMatch('ranked'); break;
      case 'casual': game.startMatch('casual'); break;
      case 'party': openParty(); break;
      case 'practice': backTarget = 'menu'; show('practice'); break;
      case 'custom': backTarget = 'menu'; openCustom('look'); break;
      case 'banner': backTarget = 'menu'; openCustom('banner'); break;
      case 'ranks': backTarget = 'menu'; openRanks(); break;
      case 'settings': backTarget = 'menu'; openSettings(); break;
      case 'help': backTarget = 'menu'; show('help'); break;
      case 'back': if (backTarget === 'pause') show('pause'); else { refreshMenu(); show('menu'); } break;
      case 'quit-match':
        confirmBox('Leave the match?', leaveText(), () => game.quitMatch(), () => show('between'));
        break;
      default: break;
    }
  }

  function leaveText() {
    const m = game.match;
    if (!m) return 'You will leave this match.';
    if (m.isClient) return 'You will leave the party. A bot takes over your bean.';
    if (m.mode === 'party') return 'You are the host: leaving ends the match for everyone. Your party stays together.';
    if (m.mode === 'ranked') return 'Leaving counts as being knocked out right now, so your MMR changes as if you placed where you are now.';
    return 'You will leave this match.';
  }

  function confirmBox(title, text, yes, no) {
    $('confirm-title').textContent = title;
    $('confirm-text').textContent = text;
    show('confirm');
    $('confirm-yes').onclick = () => { Sfx.play('click'); yes(); };
    $('confirm-no').onclick = () => { Sfx.play('click'); no(); };
  }

  // ---------------- main menu ----------------
  function refreshMenu() {
    const r = rankLabel();
    $('menu-emblem').innerHTML = emblem(r.div);
    $('menu-rank-name').textContent = r.name;
    $('menu-rp-text').textContent = r.rp;
    $('menu-rp-fill').style.width = Math.round(r.frac * 100) + '%';
    const S = Ranked.state;
    $('menu-stats').innerHTML = `<div class="stat-chip">👑 ${S.all.crowns}</div><div class="stat-chip">🎮 ${S.all.matches} played</div>`
      + (S.placementsLeft === 0 ? `<div class="stat-chip">Peak: ${Ranked.divName(S.peakDiv)}</div>` : '')
      + `<div class="stat-chip ver-chip" title="Game version and graphics mode">v${GAME_VERSION} · ${game.graphicsName()}</div>`;
    $('menu-banner').innerHTML = bannerHTML(game.bannerInfo());
    const O = Online.state;
    $('menu-party-sub').textContent = O.role ? `In party ${O.code} · ${O.members.length} player${O.members.length === 1 ? '' : 's'}` : 'Host or join an online party';
  }

  // ---------------- customise ----------------
  let customTab = 'look';
  function openCustom(tab) {
    customTab = tab || customTab;
    show('custom');
    $('name-input').value = game.profile.name;
    document.querySelectorAll('#screen-custom .tab').forEach((b) => {
      b.onclick = () => { Sfx.play('click'); customTab = b.getAttribute('data-tab'); buildCustom(); };
    });
    buildCustom();
  }
  function buildCustom() {
    const stats = Ranked.unlockStats();
    const p = game.profile;
    const cw = $('sw-colors');
    cw.innerHTML = '';
    for (const c of Cosmetics.COLORS) {
      const ok = Cosmetics.unlocked(c, stats);
      const b = U.el('button', 'swatch' + (p.color === c.hex ? ' sel' : '') + (ok ? '' : ' locked'));
      b.style.background = '#' + c.hex.toString(16).padStart(6, '0');
      b.title = c.name + (ok ? '' : ' (' + Cosmetics.requirement(c) + ')');
      b.onclick = () => {
        if (!ok) { Sfx.play('bump'); toast('🔒 ' + c.name + ': ' + Cosmetics.requirement(c)); return; }
        Sfx.play('click'); p.color = c.hex; game.saveProfile(); game.menu.buildPlayer(); game.menu.hop(); buildCustom();
      };
      cw.appendChild(b);
    }
    const chips = (el, list, key) => {
      el.innerHTML = '';
      for (const it of list) {
        const ok = Cosmetics.unlocked(it, stats);
        const b = U.el('button', 'chip' + (p[key] === it.id ? ' sel' : '') + (ok ? '' : ' locked'), U.esc(it.name));
        b.title = ok ? it.name : Cosmetics.requirement(it);
        b.onclick = () => {
          if (!ok) { Sfx.play('bump'); toast('🔒 ' + it.name + ': ' + Cosmetics.requirement(it)); return; }
          Sfx.play('click'); p[key] = it.id; game.saveProfile(); game.menu.buildPlayer(); game.menu.hop(); buildCustom();
        };
        el.appendChild(b);
      }
    };
    chips($('sw-hats'), Cosmetics.HATS, 'hat');
    chips($('sw-eyes'), Cosmetics.EYES, 'eyes');
    chips($('sw-titles'), Cosmetics.TITLES, 'title');
    document.querySelectorAll('#screen-custom .tab').forEach((b) => b.classList.toggle('sel', b.getAttribute('data-tab') === customTab));
    $('tab-look').classList.toggle('hidden', customTab !== 'look');
    $('tab-banner').classList.toggle('hidden', customTab !== 'banner');
    $('banner-preview').innerHTML = bannerHTML(game.bannerInfo());
    // ranked cards
    const cards = $('sw-cards');
    cards.innerHTML = '';
    for (const c of Cosmetics.CARDS) {
      const ok = Cosmetics.unlocked(c, stats);
      const b = U.el('button', 'card-pick' + (p.card === c.id ? ' sel' : '') + (ok ? '' : ' locked'), rankCard(c.id, { size: 'small', locked: !ok }));
      b.title = ok ? c.name : c.name + ' (' + Cosmetics.requirement(c) + ')';
      b.onclick = () => {
        if (!ok) { Sfx.play('bump'); toast('🔒 ' + c.name + ': ' + Cosmetics.requirement(c)); return; }
        Sfx.play('click'); p.card = c.id; game.saveProfile(); buildCustom(); refreshMenu();
      };
      cards.appendChild(b);
    }
    // banner backgrounds
    const bgs = $('sw-banners');
    bgs.innerHTML = '';
    for (const it of Cosmetics.BANNERS) {
      const ok = Cosmetics.unlocked(it, stats);
      const b = U.el('button', 'bg-pick' + (p.banner === it.id ? ' sel' : '') + (ok ? '' : ' locked'), `<span>${U.esc(it.name)}</span>`);
      b.style.background = it.css;
      b.title = ok ? it.name : it.name + ' (' + Cosmetics.requirement(it) + ')';
      b.onclick = () => {
        if (!ok) { Sfx.play('bump'); toast('🔒 ' + it.name + ': ' + Cosmetics.requirement(it)); return; }
        Sfx.play('click'); p.banner = it.id; game.saveProfile(); buildCustom(); refreshMenu();
      };
      bgs.appendChild(b);
    }
  }

  // ---------------- ranks ----------------
  function openRanks() {
    show('ranks');
    const S = Ranked.state;
    const r = rankLabel();
    let extra = '';
    if (S.placementsLeft > 0) extra = '<div class="muted small">Play your placement matches to get a rank</div>';
    $('rank-current').innerHTML = `${bannerHTML(game.bannerInfo(), { small: true })}${emblem(r.div)}<div class="rname">${r.name}</div>
      <div class="rp-bar"><div class="rp-fill" style="width:${Math.round(r.frac * 100)}%"></div></div>
      <div class="small"><b>${r.rp}</b></div>${extra}`;
    const rs = S.ranked;
    const avg = rs.played ? (rs.sumPlace / rs.played).toFixed(1) : '–';
    const stat = (v, l) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`;
    $('rank-stats').innerHTML = stat(rs.played, 'Ranked matches') + stat(rs.crowns, 'Crowns') + stat(rs.finals, 'Finals reached')
      + stat(rs.top3, 'Top 3 finishes') + stat(avg, 'Average place') + stat(rs.best ? U.ordinal(rs.best) : '–', 'Best place')
      + stat(S.placementsLeft === 0 ? Ranked.divName(S.peakDiv) : '–', 'Peak rank') + stat(Math.round(S.mmr), 'MMR')
      + stat(Math.round(S.peakMmr || S.mmr), 'Peak MMR');
    const lad = $('ladder');
    lad.innerHTML = '';
    Ranked.TIERS.forEach((t, i) => {
      const div = i === 5 ? Ranked.MASTERS : i * 3 + 2;
      const curT = S.placementsLeft === 0 ? Ranked.tierOf(S.div) : -1;
      const cls = 'ladder-tier' + (curT === i ? ' cur' : '') + (curT > i ? ' done' : '');
      const sub = i === 5 ? 'Numbered #1, #2…' : 'III · II · I';
      const range = i === 5 ? '1550+ MMR' : i === 0 ? 'Below 950 MMR' : `${t.from}–${Ranked.TIERS[i + 1].from - 1} MMR`;
      const el = U.el('div', cls, `${emblem(div, { noPips: true })}<b>${t.name}</b><span>${range}</span><span>${sub}</span>`);
      lad.appendChild(el);
    });
    // ranked card collection
    const stats = Ranked.unlockStats();
    const coll = $('card-collection');
    coll.innerHTML = '';
    for (const c of Cosmetics.CARDS) {
      if (c.id === 'none') continue;
      const ok = Cosmetics.unlocked(c, stats);
      const eq = game.profile.card === c.id;
      const el = U.el('div', 'coll-card' + (ok ? '' : ' locked'), rankCard(c.id, { size: 'small', locked: !ok })
        + `<b>${U.esc(c.name)}</b><span>${ok ? (eq ? '✔ Equipped' : 'Tap to equip') : '🔒 ' + U.esc(Cosmetics.requirement(c))}</span>`);
      if (ok) el.onclick = () => { Sfx.play('click'); game.profile.card = eq ? 'none' : c.id; game.saveProfile(); refreshMenu(); openRanks(); };
      coll.appendChild(el);
    }
    // Masters ladder
    const v = Ranked.ladderView(2);
    const inM = S.div >= Ranked.MASTERS && S.placementsLeft === 0;
    const row = (x) => `<div class="ml-row${x.you ? ' you' : ''}"><b>#${x.pos}</b><span class="dot" style="background:#${(x.you ? game.profile.color : Cosmetics.COLORS[x.c || 0].hex).toString(16).padStart(6, '0')}"></span>`
      + `<span class="nm">${x.you ? U.esc(game.profile.name) + ' (you)' : U.esc(x.name)}</span><span>${Math.round(x.mmr)} MMR</span></div>`;
    $('mladder').innerHTML = `<div class="ml-note">${inM ? `You are <b>#${Ranked.mastersPos()}</b> of ${v.size} Masters players.` : 'Reach Masters to get your own number on this ladder.'}`
      + (S.bestMastersPos ? ` Best ever: <b>#${S.bestMastersPos}</b>.` : '') + '</div>'
      + v.top.map(row).join('') + (v.near.length ? '<div class="ml-gap">⋯</div>' + v.near.map(row).join('') : '')
      + '<div class="muted small">The other Masters players are bots, like everyone you race in Ranked. They keep playing as you do, so your number can move.</div>';
    const h = $('history');
    h.innerHTML = '';
    if (!S.history.length) h.innerHTML = '<div class="muted">No matches yet. Go play!</div>';
    for (const m of S.history.slice(0, 15)) {
      let delta = '';
      if (m.mode === 'ranked') {
        if (m.placement) delta = `<span class="hdelta">Placement${m.mmrDelta != null ? ` · ${m.mmrDelta >= 0 ? '+' : ''}${m.mmrDelta}` : ''}</span>`;
        else if (m.mmrDelta != null) delta = `<span class="hdelta ${m.mmrDelta >= 0 ? 'up' : 'down'}">${m.mmrDelta >= 0 ? '+' : ''}${m.mmrDelta} MMR</span>`;
      } else delta = '<span class="hdelta"></span>';
      const row = U.el('div', 'hrow', `<span class="hplace">${m.won ? '👑' : U.ordinal(m.place)}</span>
        <span class="hrounds">${U.esc((m.rounds || []).join(' → '))}</span>
        <span class="hmode">${m.mode === 'ranked' ? 'Ranked' : m.mode === 'party' ? 'Party' : 'Quick Play'}</span>${delta}`);
      h.appendChild(row);
    }
  }

  // ---------------- settings ----------------
  function openSettings() {
    const S = game.settings;
    $('set-music').value = S.music;
    $('set-sfx').value = S.sfx;
    $('set-sens').value = S.sensitivity;
    $('set-invert').checked = !!S.invertY;
    $('set-quality').value = String(S.quality);
    $('set-fps').checked = !!S.showFps;
    const glOk = Soft3D.webglWorks();
    $('set-webgl').checked = !game.soft;
    $('set-version').textContent = `Version ${GAME_VERSION} (${GAME_DATE}) · Graphics: ${game.graphicsName()}`
      + (!glOk ? ' (WebGL is not available in this browser)' : '');
    // WebGL can only be switched on if this browser has it
    $('set-webgl').disabled = !glOk;
    $('set-tags').checked = S.nameTags !== false;
    $('reset-ranked').parentElement.style.display = backTarget === 'pause' ? 'none' : '';
    show('settings');
  }

  // ---------------- lobby ----------------
  function lobby(match, onReady) {
    clearTimers();
    show('lobby');
    const S = Ranked.state;
    const mode = match.mode;
    const title = mode === 'ranked' ? 'Ranked match' : mode === 'casual' ? 'Quick Play' : mode === 'party' ? 'Party match' : 'Practice';
    $('lobby-title').textContent = title;
    const r = rankLabel();
    $('lobby-emblem').innerHTML = mode === 'ranked' ? emblem(r.div) : '<div class="lobby-icon">' + (mode === 'casual' ? '🎉' : mode === 'party' ? '👫' : '🎯') + '</div>';
    $('lobby-me').innerHTML = bannerHTML(game.bannerInfo(), { small: true });
    // everyone's MMR (yours is live, bots have theirs, friends sent theirs)
    const mmrOf = (e) => Math.round(e.isPlayer ? S.mmr : e.rating);
    const list = match.entrants.slice().sort((a, b) => mmrOf(b) - mmrOf(a));
    const others = match.entrants.filter((e) => !e.isPlayer);
    const ms = list.map(mmrOf);
    const avg = Math.round(ms.reduce((t, x) => t + x, 0) / ms.length);
    const lo = Math.min(...ms), hi = Math.max(...ms);
    let sub = '';
    if (mode === 'ranked') sub = S.placementsLeft > 0 ? `Placement match ${Ranked.PLACEMENTS - S.placementsLeft + 1} of ${Ranked.PLACEMENTS} · bots matched to your MMR` : 'Bots matched to your MMR · your MMR changes after this match';
    else if (mode === 'casual') sub = 'Relaxed bot lobby · MMR does not change';
    else if (mode === 'party') {
      const nh = match.entrants.filter((e) => e.human).length;
      const nb = match.entrants.length - nh;
      sub = `${nh} ${nh === 1 ? 'person' : 'people'}` + (nb ? ` + ${nb} bots` : '') + ' · MMR does not change';
    } else sub = 'Easy bots · nothing counts';
    $('lobby-sub').textContent = sub;
    const chip = (label, value) => `<div class="lchip"><span>${label}</span><b>${value}</b></div>`;
    let chips = chip('Your MMR', `${Math.round(S.mmr)}${S.placementsLeft > 0 ? ' (placements)' : ' · ' + Ranked.divName(Ranked.rankDiv())}`)
      + chip('Lobby average', avg + ' MMR')
      + chip('MMR range', `${lo}–${hi}`)
      + chip('Ranks', Ranked.divName(Ranked.mmrToDiv(lo)) + ' – ' + Ranked.divName(Ranked.mmrToDiv(hi)));
    if (mode === 'ranked') {
      // what's at stake: the MMR you would gain for a win and lose for last place
      const K = S.placementsLeft > 0 ? 140 : 56;
      const opp = (place) => others.map((e, i) => ({ rating: e.rating, place: place === 1 ? i + 2 : i + 1 }));
      const win = Ranked.mmrChange(S.mmr, 1, opp(1), K).delta;
      const last = Ranked.mmrChange(S.mmr, list.length, opp(list.length), K).delta;
      chips += chip('At stake', `<span class="up">+${win}</span> for 1st · <span class="down">${last}</span> for last`);
    }
    $('lobby-chips').innerHTML = chips;
    const grid = $('lobby-grid');
    grid.innerHTML = '';
    $('lobby-rounds').innerHTML = '';
    $('lobby-status').textContent = 'Finding players…';
    const fill = $('lobby-bar-fill');
    fill.style.transition = 'none';
    fill.style.width = '0%';
    list.forEach((e, i) => {
      later(() => {
        const unr = e.isPlayer ? S.placementsLeft > 0 : !!e.unranked;
        const m = mmrOf(e);
        const div = unr ? -1 : Ranked.mmrToDiv(m);
        const col = '#' + e.look.color.toString(16).padStart(6, '0');
        const tag = e.isPlayer ? '<span class="friend-tag you">you</span>' : e.human ? '<span class="friend-tag">friend</span>' : '';
        grid.appendChild(U.el('div', 'lp2' + (e.isPlayer ? ' me' : '') + (e.human ? ' human' : ''),
          `<div class="lp2-emb">${emblem(div)}</div><div class="lp2-main"><b><span class="dot" style="background:${col}"></span>${U.esc(e.name)}</b>`
          + `<span>${Ranked.divName(div)}</span></div><div class="lp2-mmr">${m}<small>MMR</small></div>${tag}`));
        Sfx.play('tick');
      }, 120 + i * 60);
    });
    const tEnd = 120 + list.length * 60;
    later(() => {
      $('lobby-status').textContent = `${list.length} players ready!`;
      $('lobby-rounds').innerHTML = '<span class="rtag-label">Rounds:</span>' + match.rounds.map((rd) => `<span class="rtag${rd.final ? ' final' : ''}">${rd.final ? '👑 ' : ''}${U.esc(rd.name)}</span>`).join('');
      if (onReady) {
        void fill.offsetWidth;
        fill.style.transition = 'width 3s linear';
        fill.style.width = '100%';
      }
    }, tEnd);
    later(() => { $('lobby-status').textContent = onReady ? 'Starting…' : 'Waiting for the host…'; }, tEnd + 2400);
    if (onReady) later(() => { hideAll(); onReady(); }, tEnd + 3000);
  }

  // ---------------- in round ----------------
  function roundUI(on) {
    $('hud').classList.toggle('hidden', !on);
    if (on) {
      hideAll();
      $('hud-hint').classList.remove('fade');
      later(() => $('hud-hint').classList.add('fade'), 12000);
      const rd = game.match && game.match.current;
      $('hud-round').textContent = rd ? (rd.practice ? 'Practice' : rd.final ? 'Final' : 'Round ' + (rd.index + 1)) + ' · ' + rd.name : '';
      $('hud-obj').innerHTML = ''; $('hud-timer').textContent = ''; $('hud-pos').textContent = ''; $('hud-pos-label').textContent = '';
    } else {
      $('round-intro').classList.add('hidden');
      $('hud-spec').classList.add('hidden');
      api.sbOpen = false;
      scoreboard(null);
    }
  }
  function roundIntro(o) {
    $('ri-label').textContent = o.label;
    $('ri-name').textContent = o.name;
    $('ri-type').textContent = o.type;
    $('ri-goal').textContent = o.goal;
    $('ri-tip').textContent = o.tip;
    document.querySelector('#round-intro .ri-skip').textContent = o.skip || 'Press Space to skip';
    const el = $('round-intro');
    el.classList.remove('hidden');
    el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  }
  function roundIntroHide() { $('round-intro').classList.add('hidden'); }
  function countdown(text) {
    const el = $('countdown');
    el.textContent = text;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  }
  function banner(text, cls) {
    const el = $('banner');
    el.textContent = text;
    el.className = cls || '';
    void el.offsetWidth;
    el.classList.add('show');
  }
  let toastT = null;
  function toast(text) {
    const el = $('toast');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => el.classList.remove('show'), 2200);
  }
  function hud(h) {
    $('hud-obj').innerHTML = h.objective;
    $('hud-timer').textContent = h.timer;
    $('hud-pos').textContent = h.pos;
    $('hud-pos-label').textContent = h.posLabel;
    const spec = $('hud-spec');
    if (h.spectate) { spec.classList.remove('hidden'); $('hud-spec-name').textContent = h.spectate; }
    else spec.classList.add('hidden');
  }
  // hold Tab in a round: every player with their rank and MMR
  let sbKey = '';
  function scoreboard(rows, cfg) {
    const el = $('scoreboard');
    if (!rows) { el.classList.add('hidden'); sbKey = ''; return; }
    el.classList.remove('hidden');
    $('sb-title').textContent = `Players · ${rows.length}` + (cfg && cfg.name ? ' · ' + cfg.name : '');
    const html = rows.map((x) => `<div class="sb-row${x.you ? ' you' : ''}${x.status === 'Out' ? ' out' : ''}"><b>${x.pos}</b>`
      + `<span class="nm">${U.esc(x.name)}${x.you ? ' (you)' : ''}${x.human && !x.you ? ' <span class="friend-tag">friend</span>' : ''}</span>`
      + `<span class="sb-rank">${emblem(x.unranked ? -1 : Ranked.mmrToDiv(x.mmr))}${x.unranked ? 'Unranked' : Ranked.divName(Ranked.mmrToDiv(x.mmr))}</span>`
      + `<span class="sb-mmr">${x.mmr}</span><span class="sb-st st-${x.status.toLowerCase()}">${x.status}</span></div>`).join('');
    if (html !== sbKey) { $('sb-list').innerHTML = html; sbKey = html; }
  }
  function consumeNextSpectate() { const v = !!api.nextSpec; api.nextSpec = false; return v; }
  function pauseScreen(on) {
    if (on) {
      const ranked = game.match && game.match.mode === 'ranked';
      const online = game.round && game.round.net;
      $('pause-note').textContent = online ? 'Online games keep going while this menu is open!' : ranked ? 'The match is paused. Leaving counts as being knocked out.' : 'The match is paused.';
      $('screen-pause').querySelector('h2').textContent = online ? 'Menu' : 'Paused';
      show('pause');
    } else hideAll();
  }

  // ---------------- between rounds ----------------
  function between(match, result, onNext) {
    clearTimers();
    show('between');
    const done = match.rounds[match.roundIdx - 1];
    $('between-title').textContent = (done.index === 0 ? 'Round 1' : 'Round ' + (done.index + 1)) + ' complete · ' + done.name;
    const msg = $('between-msg');
    const me = match.entrants.find((e) => e.isPlayer);
    const youQ = me && result.qualified.has(me.id);
    const wasIn = me && result.order.indexOf(me.id) >= 0;
    if (youQ || !match.mode || match.mode !== 'party') {
      msg.textContent = '🎉 You qualified! ' + match.alive.length + ' beans go through.';
      msg.className = 'between-msg good';
    } else {
      const pl = me && match.places && match.places.get(me.id);
      const friends = match.alive.filter((e) => e.human).map((e) => e.name);
      msg.textContent = (wasIn && pl ? `You're out in ${U.ordinal(pl)} place. ` : 'You are watching. ')
        + (friends.length ? 'Still in: ' + friends.join(', ') + '!' : '');
      msg.className = 'between-msg';
    }
    const grid = $('qual-grid');
    grid.innerHTML = '';
    const byId = new Map(match.entrants.map((e) => [e.id, e]));
    result.order.filter((id) => result.qualified.has(id)).forEach((id, i) => {
      const e = byId.get(id);
      const col = '#' + e.look.color.toString(16).padStart(6, '0');
      const tag = e.human && !e.isPlayer ? '<span class="friend-tag">friend</span>' : '';
      const mm = Math.round(e.isPlayer ? Ranked.state.mmr : e.rating);
      grid.appendChild(U.el('div', 'lp' + (e.isPlayer ? ' me' : '') + (e.human ? ' human' : ''), `<b>${i + 1}</b><span class="dot" style="background:${col}"></span><span class="nm">${U.esc(e.name)}</span>${tag}<span class="lp-mmr">${mm}</span>`));
    });
    const nx = match.current;
    const kind = nx.type === 'race' ? 'Race' : 'Survival';
    $('next-round').innerHTML = nx.final
      ? `Next up, the <b>FINAL: ${U.esc(nx.name)}</b> · ${nx.type === 'race' ? 'first to grab the crown wins' : 'last one standing wins'}`
      : `Next up: <b>${U.esc(nx.name)}</b> · ${kind} · ${nx.quota} go through`;
    const go = $('between-go');
    if (!onNext) {
      // a client waits for the host to start the next round
      go.disabled = true;
      go.textContent = 'Waiting for the host…';
      go.onclick = null;
      return;
    }
    go.disabled = false;
    let n = 8;
    go.textContent = `Next round (${n})`;
    const tick = () => {
      n--;
      if (n <= 0) { go.onclick(); return; }
      go.textContent = `Next round (${n})`;
      later(tick, 1000);
    };
    later(tick, 1000);
    go.onclick = () => { clearTimers(); Sfx.play('click'); hideAll(); onNext(); };
  }

  // ---------------- results ----------------
  function tween(from, to, ms, fn, done) {
    const t0 = performance.now();
    const stepFn = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      fn(from + (to - from) * U.smooth(k));
      if (k < 1) requestAnimationFrame(stepFn); else if (done) done();
    };
    requestAnimationFrame(stepFn);
  }

  function results(sum, onAgain, onMenu) {
    clearTimers();
    show('results');
    const pl = $('res-place');
    pl.textContent = sum.won ? '👑 1st' : U.ordinal(sum.place);
    pl.className = 'res-place' + (sum.won ? ' crown' : '');
    let label = `out of ${sum.players}`;
    if (sum.won) label = sum.mode === 'practice' ? 'You won the practice round!' : 'You won the crown!';
    else if (sum.reachedFinal) label += ' · Finalist!';
    $('res-label').textContent = label;
    const box = $('res-rank');
    box.className = 'res-rank';
    const un = $('res-unlocks');
    un.innerHTML = '';
    $('res-again').textContent = 'Play again';
    $('res-menu').textContent = 'Main menu';
    $('res-again').onclick = () => { Sfx.play('click'); onAgain(); };
    $('res-menu').onclick = () => { Sfx.play('click'); onMenu(); };
    lobbyTable(sum);
    if (sum.mode !== 'ranked') {
      box.className = 'res-rank casual';
      const S = Ranked.state;
      box.innerHTML = sum.mode === 'practice'
        ? '<b>Practice</b><div class="muted">Nothing counts here. Try Ranked when you feel ready!</div>'
        : `<b>Quick Play</b><div class="muted">No rank change. Total crowns: 👑 ${S.all.crowns}</div>`;
      showUnlocks(sum.unlocks, 300);
      return;
    }
    const R = sum.ranked;
    if (R.placement) { placementResult(R, box, sum); return; }
    const before = R.before, after = R.after;
    box.innerHTML = `<div><div class="res-emb" id="res-emb">${emblem(before.div)}</div></div>
      <div><div class="res-rname" id="res-rname">${Ranked.divName(before.div)}</div>
      <div class="res-big" id="res-big"></div>
      <div class="rp-bar"><div class="rp-fill" id="res-fill"></div></div>
      <div class="res-rp-text" id="res-rp-text"></div>
      <ul class="res-lines" id="res-lines"></ul>
      ${after.div >= Ranked.MASTERS ? `<div class="res-mpos">Masters ladder: ${before.mpos ? '#' + before.mpos : 'new'} → <b>#${after.mpos}</b></div>` : ''}</div>`;
    const fill = $('res-fill'), txt = $('res-rp-text');
    let shownDiv = before.div;
    // the bar shows how far through the division your MMR is
    const setBar = (mmr) => {
      const div = Ranked.mmrToDiv(mmr);
      fill.style.width = Math.round(Ranked.divProgress(mmr) * 100) + '%';
      txt.textContent = div >= Ranked.MASTERS ? `${Math.round(mmr)} MMR`
        : `${Math.round(mmr)} MMR · ${Ranked.divMMR(div + 1) - Math.round(mmr)} to ${Ranked.divName(div + 1)}`;
      if (div !== shownDiv) {
        const up = div > shownDiv;
        shownDiv = div;
        Sfx.play(up ? 'promote' : 'demote');
        swap(div, up ? (div >= Ranked.MASTERS ? '🏆 MASTERS!' : '⬆ PROMOTED!') : '⬇ Demoted', up ? 'up' : 'down');
      }
    };
    setBar(before.mmr);
    const rows = [
      ['Your place', U.ordinal(sum.place)],
      ['Expected place (from everyone\'s MMR)', '~' + U.ordinal(R.expectedPlace)],
      ['Players you beat', String(R.beat)],
      ['Players who beat you', String(R.lostTo)],
      ['Lobby average', R.avgOpp + ' MMR'],
    ];
    const d = R.mmrDelta;
    const lines = $('res-lines');
    let i = 0;
    const addLine = () => {
      if (i < rows.length) {
        const l = rows[i++];
        lines.appendChild(U.el('li', '', `<span>${U.esc(l[0])}</span><span class="v">${U.esc(l[1])}</span>`));
        Sfx.play('tick');
        later(addLine, 280);
        return;
      }
      lines.appendChild(U.el('li', 'total', `<span>MMR change</span><span class="v ${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '+' : ''}${d} MMR</span>`));
      const big = $('res-big');
      big.textContent = (d >= 0 ? '+' : '') + d + ' MMR';
      big.className = 'res-big ' + (d >= 0 ? 'up' : 'down');
      later(() => tween(before.mmr, after.mmr, 900, setBar, () => showUnlocks(sum.unlocks, 200)), 350);
    };
    const swap = (div, txtLabel, cls) => {
      const em = $('res-emb');
      em.innerHTML = emblem(div);
      em.classList.remove('bump'); void em.offsetWidth; em.classList.add('bump');
      $('res-rname').textContent = Ranked.divName(div);
      const big = $('res-big');
      big.textContent = txtLabel;
      big.className = 'res-big ' + cls;
      box.classList.remove('flash-up'); void box.offsetWidth; box.classList.add('flash-up');
    };
    later(addLine, 500);
  }

  function placementResult(R, box, sum) {
    const S = Ranked.state;
    const n = R.placementIndex;
    let dots = '';
    for (let k = 0; k < Ranked.PLACEMENTS; k++) dots += `<i class="${k < n ? 'on' : ''}"></i>`;
    const d = R.mmrDelta;
    box.innerHTML = `<div><div class="res-emb" id="res-emb">${emblem(-1)}</div></div>
      <div><div class="res-rname" id="res-rname">Placement match ${n} / ${Ranked.PLACEMENTS}</div>
      <div class="dots">${dots}</div>
      <div class="res-big ${d >= 0 ? 'up' : 'down'}" id="res-big">${d >= 0 ? '+' : ''}${d} MMR</div>
      <div class="res-rp-text">${Math.round(R.before.mmr)} → ${Math.round(S.mmr)} MMR · expected ~${U.ordinal(R.expectedPlace)}, you came ${U.ordinal(sum.place)}</div>
      <div class="muted small">Placement matches move your MMR a lot. Your placements so far: ${S.placementPlaces.map((p) => U.ordinal(p)).join(', ')}</div></div>`;
    if (R.placed) {
      later(() => {
        Sfx.play('promote');
        const em = $('res-emb');
        em.innerHTML = emblem(R.after.div);
        em.classList.add('bump');
        $('res-rname').textContent = Ranked.divName(R.after.div);
        const big = $('res-big');
        big.textContent = `You've been placed in ${Ranked.divName(R.after.div)}!`;
        big.className = 'res-big up';
        box.classList.add('flash-up');
        showUnlocks(sum.unlocks, 400);
      }, 1500);
    } else showUnlocks(sum.unlocks, 300);
  }

  // every player in the match with their MMR
  function lobbyTable(sum) {
    const el = $('res-lobby');
    if (!sum.lobby || !sum.lobby.length) { el.innerHTML = ''; return; }
    const list = sum.lobby.slice().sort((a, b) => (a.place || 0) - (b.place || 0) || b.mmr - a.mmr);
    const avg = Math.round(list.reduce((t, x) => t + x.mmr, 0) / list.length);
    const rows = list.map((x) => `<div class="rl-row${x.you ? ' you' : ''}"><b>${x.place ? (x.place === 1 ? '👑' : U.ordinal(x.place)) : 'In'}</b>`
      + `<span class="nm">${U.esc(x.name)}${x.you ? ' (you)' : ''}${x.human && !x.you ? ' <span class="friend-tag">friend</span>' : ''}</span>`
      + `<span class="rl-mmr">${emblem(x.unranked ? -1 : Ranked.mmrToDiv(x.mmr))}${x.mmr}</span></div>`).join('');
    el.innerHTML = `<div class="rl-head">Everyone in this match · average ${avg} MMR</div><div class="rl-grid">${rows}</div>`
      + '<div class="muted small">"In" = still in the match when it ended for you.</div>';
  }

  function showUnlocks(list, delay) {
    if (!list || !list.length) return;
    later(() => {
      const un = $('res-unlocks');
      for (const u of list) {
        if (u.kind === 'k') un.appendChild(U.el('div', 'unlock card-unlock', rankCard(u.id, { size: 'small' }) + '<b>New ranked card!</b><span>' + U.esc(u.label) + '</span>'));
        else un.appendChild(U.el('div', 'unlock', '🔓 Unlocked ' + U.esc(u.label || String(u))));
      }
      Sfx.play('qualify');
    }, delay);
  }

  // ---------------- party results ----------------
  function partyResults(sum) {
    clearTimers();
    show('results');
    const pl = $('res-place');
    pl.textContent = sum.place ? (sum.won ? '👑 1st' : U.ordinal(sum.place)) : '–';
    pl.className = 'res-place' + (sum.won ? ' crown' : '');
    $('res-label').textContent = sum.won ? 'You won the crown!' : sum.place ? `out of ${sum.players}` : 'Match over';
    const box = $('res-rank');
    box.className = 'res-rank casual';
    const rows = (sum.standings || []).map((x) => `<div class="ps-row${x.you ? ' you' : ''}"><b>${x.place ? (x.place === 1 ? '👑' : U.ordinal(x.place)) : '–'}</b>`
      + `<span>${U.esc(x.name)}${x.you ? ' (you)' : ''}${x.left ? ' <i>left</i>' : ''}</span>${Number.isFinite(x.mmr) ? `<span class="rl-mmr">${x.mmr} MMR</span>` : ''}</div>`).join('');
    const winnerIsBot = sum.winner && !(sum.standings || []).some((x) => x.place === 1);
    box.innerHTML = `<b>Party results</b><div class="party-standings">${rows}</div>`
      + (winnerIsBot ? `<div class="muted">👑 The crown went to the bot ${U.esc(sum.winner)}</div>` : '')
      + '<div class="muted small">Party matches count toward crowns and unlocks, not your rank.</div>';
    $('res-unlocks').innerHTML = '';
    $('res-lobby').innerHTML = '';
    showUnlocks(sum.unlocks, 300);
    $('res-again').textContent = 'Back to party';
    $('res-menu').textContent = 'Main menu';
    $('res-again').onclick = () => { Sfx.play('click'); openParty(); };
    $('res-menu').onclick = () => { Sfx.play('click'); refreshMenu(); show('menu'); };
    if (sum.won) Sfx.play('crown');
  }

  // ---------------- party screen ----------------
  let partyBound = false;
  function bindParty() {
    if (partyBound) return;
    partyBound = true;
    $('party-host').onclick = () => { Sfx.init(); Sfx.play('click'); Online.host(); };
    const join = () => { Sfx.init(); Sfx.play('click'); Online.join($('party-code-in').value); };
    $('party-join').onclick = join;
    $('party-code-in').addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });
    $('party-code-in').addEventListener('input', (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5); });
    $('party-leave').onclick = () => { Sfx.play('click'); Online.leave(); partyUpdate(); refreshMenu(); };
    $('party-start-btn').onclick = () => { Sfx.play('click'); game.startMatch('party'); };
    $('party-copy').onclick = () => {
      const link = Online.inviteLink();
      const done = () => toast('Invite link copied!');
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(done, () => toast(link));
      else toast(link);
    };
  }
  function openParty(code) {
    bindParty();
    backTarget = 'menu';
    if (code) $('party-code-in').value = String(code).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    show('party');
    partyUpdate();
  }
  function partyUpdate() {
    if (!game) return;
    bindParty();
    const O = Online.state;
    const on = !!O.role;
    $('party-start').classList.toggle('hidden', on || O.busy);
    $('party-room').classList.toggle('hidden', !on);
    const st = $('party-msg');
    st.textContent = O.error || O.status || '';
    st.className = 'party-msg' + (O.error ? ' err' : '') + (O.busy ? ' busy' : '');
    if (!Online.available()) { st.textContent = 'Online play could not load in this browser.'; st.className = 'party-msg err'; }
    refreshMenu();
    if (!on) return;
    $('party-code-show').textContent = O.code;
    $('party-count').textContent = `(${O.members.length}/${Online.MAX_PLAYERS})`;
    const mem = $('party-members');
    mem.innerHTML = '';
    for (const m of O.members) {
      const you = m.pid === O.myPid;
      const bn = m.bn || { bg: 'candy', card: 'none', title: 'none', div: null };
      mem.appendChild(U.el('div', 'pm', bannerHTML({ name: m.name, bg: bn.bg, card: bn.card, title: bn.title, div: bn.div, mpos: bn.mpos }, { small: true, you, tag: m.host ? 'host' : '' })));
    }
    const isHost = O.role === 'host';
    const bots = $('party-bots');
    bots.innerHTML = '';
    for (const [id, label] of [['none', 'No bots'], ['easy', 'Easy bots'], ['normal', 'Normal bots'], ['hard', 'Hard bots']]) {
      const b = U.el('button', 'chip' + (O.bots === id ? ' sel' : ''), label);
      b.disabled = !isHost;
      if (isHost) b.onclick = () => { Sfx.play('click'); Online.setBots(id); };
      bots.appendChild(b);
    }
    const start = $('party-start-btn');
    start.classList.toggle('hidden', !isHost);
    start.disabled = O.inMatch || (O.bots === 'none' && O.members.length < 2);
    $('party-wait').textContent = isHost
      ? (O.members.length < 2 ? 'Share the code. You can also start now and play with bots.' : 'Everyone ready? Start the match!')
      : (O.inMatch ? 'A match is going on. You will play in the next one.' : 'Waiting for the host to start the match…');
  }

  // a newer version is on the website
  function showUpdate(v) {
    const bar = $('update-bar');
    $('update-text').textContent = `Version ${v} is out (you have ${GAME_VERSION})`;
    bar.classList.remove('hidden');
    $('update-btn').onclick = () => {
      const q = new URLSearchParams(location.search);
      q.set('v', v);
      location.replace(location.pathname + '?' + q.toString());
    };
  }

  function setFps(text) {
    const el = $('fps');
    el.classList.toggle('hidden', !game.settings.showFps);
    if (game.settings.showFps) el.textContent = text;
  }

  return Object.assign(api, {
    init, show, hideAll, refreshMenu, emblem, rankCard, bannerHTML, lobby, roundUI, roundIntro, roundIntroHide, countdown, banner, toast, hud,
    consumeNextSpectate, scoreboard, pauseScreen, showUpdate, between, results, setFps, clearTimers, openParty, partyUpdate, partyResults,
  });
})();
