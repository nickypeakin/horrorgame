// The house map you can find: a pencil drawing of both floors, made from the real room list
// (so it always matches the house). Rooms you've been in are shaded, locked doors show a little
// padlock, and a red marker shows where you are and which way you're facing.
(function (G) {
  const FLOORS = [{ y: -3.2, title: 'GROUND FLOOR' }, { y: 0, title: 'UPSTAIRS' }];
  const INK = '#3a3024', PAPER = '#d9cfb2';
  let paperBg = null;

  function paper(W, H) {
    if (paperBg && paperBg.width === W) return paperBg;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'), R = G.U.rng(5150);
    x.fillStyle = PAPER; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) { // stains and age
      const px = R() * W, py = R() * H, r = 20 + R() * 120;
      const g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, 'rgba(120,96,56,' + (0.05 + R() * 0.1) + ')'); g.addColorStop(1, 'rgba(120,96,56,0)');
      x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2);
    }
    for (let i = 0; i < 6000; i++) { x.fillStyle = 'rgba(60,44,24,' + R() * 0.12 + ')'; x.fillRect(R() * W, R() * H, 1, 1); }
    x.strokeStyle = 'rgba(80,60,30,0.25)'; x.lineWidth = 2; // fold lines
    x.beginPath(); x.moveTo(W / 2, 0); x.lineTo(W / 2, H); x.moveTo(0, H / 2); x.lineTo(W, H / 2); x.stroke();
    const e = x.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.7);
    e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(70,50,20,0.35)');
    x.fillStyle = e; x.fillRect(0, 0, W, H);
    paperBg = c;
    return c;
  }
  function padlock(x, cx, cy) {
    x.save();
    x.fillStyle = '#7a1a14'; x.strokeStyle = '#7a1a14'; x.lineWidth = 1.6;
    x.beginPath(); x.arc(cx, cy - 3, 3.2, Math.PI, 0); x.stroke();
    x.fillRect(cx - 4.5, cy - 3, 9, 7);
    x.restore();
  }
  function label(x, text, cx, cy, maxW) {
    let size = 14;
    x.font = size + 'px "Special Elite", "Courier New", monospace';
    while (x.measureText(text).width > maxW && size > 8) { size -= 1; x.font = size + 'px "Special Elite", "Courier New", monospace'; }
    if (x.measureText(text).width > maxW && text.indexOf(' ') > 0) { // two lines
      const i = text.lastIndexOf(' ');
      x.fillText(text.slice(0, i), cx, cy - size * 0.55); x.fillText(text.slice(i + 1), cx, cy + size * 0.55);
    } else x.fillText(text, cx, cy);
  }

  G.MapUI = {
    // draw the map onto a canvas. pos/yaw = where you are, visited = { roomId: true }
    draw(canvas, house, pos, yaw, visited) {
      const x = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
      x.drawImage(paper(W, H), 0, 0);
      const rooms = house.L.rooms, doors = G.House.DOORS;
      const minX = Math.min(...rooms.map((r) => r.x0)), maxX = Math.max(...rooms.map((r) => r.x1));
      const minZ = Math.min(...rooms.map((r) => r.z0)), maxZ = Math.max(...rooms.map((r) => r.z1));
      const pad = 56, gap = 70;
      const s = Math.min((W - pad * 2 - gap) / 2 / (maxX - minX), (H - pad * 2 - 30) / (maxZ - minZ));
      const panelW = (maxX - minX) * s;
      const ox0 = (W - panelW * 2 - gap) / 2;
      const meFloor = pos.y > -0.2 ? 1 : 0;
      x.textAlign = 'center'; x.textBaseline = 'middle';
      FLOORS.forEach((fl, fi) => {
        const ox = ox0 + fi * (panelW + gap), oy = pad + 24;
        const X = (v) => ox + (v - minX) * s, Y = (v) => oy + (v - minZ) * s;
        x.fillStyle = INK; x.font = 'bold 20px "Special Elite", "Courier New", monospace';
        x.fillText(fl.title, ox + panelW / 2, pad - 6);
        const here = rooms.filter((r) => Math.abs(r.y - fl.y) < 0.5);
        // rooms
        here.forEach((r) => {
          const rx = X(r.x0), ry = Y(r.z0), rw = (r.x1 - r.x0) * s, rh = (r.z1 - r.z0) * s;
          if (visited[r.id]) { x.fillStyle = 'rgba(255,248,226,0.55)'; x.fillRect(rx, ry, rw, rh); }
          x.strokeStyle = INK; x.lineWidth = r.outdoor ? 1.2 : 2.2;
          x.setLineDash(r.outdoor ? [6, 5] : []);
          x.strokeRect(rx, ry, rw, rh);
          x.setLineDash([]);
          x.fillStyle = visited[r.id] ? INK : 'rgba(58,48,36,0.55)';
          label(x, r.name.replace('Upstairs ', ''), rx + rw / 2, ry + rh / 2, rw - 8);
        });
        // doors: a gap in the walls, a little swing arc, and a padlock while it's locked
        doors.forEach((d) => {
          if (Math.abs(d.y - fl.y) > 0.5) return;
          const alongX = d.axis === 'z';
          const a0 = d.c - d.w / 2, a1 = d.c + d.w / 2;
          x.fillStyle = visited[d.a] || visited[d.b] ? 'rgba(244,236,212,1)' : PAPER;
          if (alongX) x.fillRect(X(a0), Y(d.gap0) - 2, (a1 - a0) * s, (d.gap1 - d.gap0) * s + 4);
          else x.fillRect(X(d.gap0) - 2, Y(a0), (d.gap1 - d.gap0) * s + 4, (a1 - a0) * s);
          if (!d.arch) {
            x.strokeStyle = INK; x.lineWidth = 1;
            x.beginPath();
            if (alongX) { x.moveTo(X(a0), Y(d.gap0)); x.arc(X(a0), Y(d.gap0), (a1 - a0) * s, 0, -Math.PI / 2, true); }
            else { x.moveTo(X(d.gap0), Y(a0)); x.arc(X(d.gap0), Y(a0), (a1 - a0) * s, Math.PI / 2, 0, true); }
            x.stroke();
          }
          if (d.it && d.it.locked) padlock(x, alongX ? X(d.c) : X((d.gap0 + d.gap1) / 2), alongX ? Y((d.gap0 + d.gap1) / 2) : Y(d.c));
        });
        // the stairs between the floors
        x.strokeStyle = INK; x.lineWidth = 1;
        for (let z = 5.0; z <= 10.6; z += 0.35) { x.beginPath(); x.moveTo(X(0.6), Y(z)); x.lineTo(X(2.0), Y(z)); x.stroke(); }
        x.strokeRect(X(0.6), Y(5.0), 1.4 * s, 5.6 * s);
        x.fillStyle = INK; x.font = '11px "Special Elite", monospace';
        x.fillText(fl.y < -1 ? 'UP' : 'DOWN', X(1.3), Y(fl.y < -1 ? 6.0 : 9.8));
        if (fl.y < -1) { x.font = '12px "Special Elite", monospace'; x.fillText('front door', X(0), Y(13.0) + 14); }
        // you are here
        if (fi === meFloor) {
          const px = X(pos.x), py = Y(pos.z);
          x.save(); x.translate(px, py); x.rotate(-yaw);
          x.fillStyle = '#9a1a14';
          x.beginPath(); x.moveTo(0, -12); x.lineTo(7, 6); x.lineTo(0, 2); x.lineTo(-7, 6); x.closePath(); x.fill();
          x.restore();
          x.strokeStyle = 'rgba(154,26,20,0.6)'; x.lineWidth = 1.5;
          x.beginPath(); x.arc(px, py, 15, 0, Math.PI * 2); x.stroke();
        }
      });
      x.fillStyle = INK; x.font = '13px "Special Elite", monospace';
      x.textAlign = 'left';
      x.fillText('shaded = rooms you have been in', 24, H - 22);
      x.fillStyle = '#9a1a14'; x.fillText('▲ you', 330, H - 22);
      padlock(x, 410, H - 22); x.fillStyle = INK; x.fillText('locked', 420, H - 22);
    },
  };
})(window.Game);
