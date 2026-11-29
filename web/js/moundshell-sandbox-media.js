/* MoundShell Sandbox Photorealistic Image Renderer & Forensics Photo Viewer.
   Renders 18 distinct photographic, CCTV, screenshot, document-scan, and forensic
   evidence scenes onto high-res 960x640 HTML5 Canvas images — completely offline,
   seeded per world, with a hidden FLAG{...} visually embedded in every image. */
(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function mulberry32(a) {
    return function () {
      let t = a += 0x6D2B79F5;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hashStr(s) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }

  function wrapLines(ctx, text, maxW) {
    const words = String(text || '').split(/\s+/);
    const lines = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; }
      else cur = test;
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function addFilmGrain(ctx, w, h, rand, amount) {
    const a = amount || 18;
    ctx.save();
    for (let i = 0; i < 1800; i++) {
      const x = rand() * w, y = rand() * h;
      const v = rand() > 0.5 ? 255 : 0;
      ctx.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + (rand() * a / 255).toFixed(3) + ')';
      ctx.fillRect(x, y, 1.5, 1.5);
    }
    ctx.restore();
  }

  function addVignette(ctx, w, h, strength) {
    const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.25, w / 2, h / 2, w * 0.72);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,' + (strength || 0.58) + ')');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  function drawBokeh(ctx, w, h, rand, count, palette) {
    ctx.save();
    for (let i = 0; i < count; i++) {
      const x = rand() * w, y = rand() * h * 0.72;
      const r = 6 + rand() * 32;
      const col = palette[Math.floor(rand() * palette.length)];
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBarcode(ctx, x, y, w, h, rand, color) {
    ctx.save();
    ctx.fillStyle = color || '#111';
    let cx = x;
    while (cx < x + w) {
      const bw = 1 + Math.floor(rand() * 4);
      if (rand() > 0.35) ctx.fillRect(cx, y, bw, h);
      cx += bw + 1 + Math.floor(rand() * 2);
    }
    ctx.restore();
  }

  /* Draws the embedded FLAG{...} camouflaged on the photo: subtle, tiny & low-contrast in Normal mode so users
     genuinely have to scan & zoom the image (or unlock the UV Blacklight lens on The Hidden Wiki to illuminate it). */
  function drawEmbeddedFlag(ctx, text, x, y, opts) {
    if (!text) return;
    const o = opts || {};
    ctx.save();
    if (o.rot) { ctx.translate(x, y); ctx.rotate(o.rot); x = 0; y = 0; }
    ctx.textAlign = o.align || 'left';
    if (o.uvMode) {
      ctx.font = 'bold 12px ui-monospace, Consolas, monospace';
      ctx.globalAlpha = 0.96;
      ctx.shadowColor = '#00ffcc';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#5affea';
      ctx.fillText(text, x, y);
    } else {
      /* Shrink and camouflage into the photo/document surface */
      ctx.font = o.tinyFont || '9.5px ui-monospace, Consolas, monospace';
      ctx.globalAlpha = o.alpha != null ? o.alpha : 0.24;
      ctx.fillStyle = o.color || '#cbd5e1';
      ctx.fillText(text, x, y);
    }
    ctx.restore();
  }

  /* ------------------------------------------------------------------ Scene Renderers */
  const SCENES = {
    rooftop_night(ctx, w, h, spec, rand, uv) {
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.7);
      sky.addColorStop(0, '#070b18'); sky.addColorStop(0.55, '#191c38'); sky.addColorStop(1, '#3b2442');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
      drawBokeh(ctx, w, h, rand, 36, ['rgba(255,190,90,.28)', 'rgba(255,110,160,.22)', 'rgba(110,200,255,.22)']);
      /* City skyline buildings */
      for (let i = 0; i < 24; i++) {
        const bx = i * 44 - 10, bw = 28 + rand() * 34, bh = 110 + rand() * 240;
        ctx.fillStyle = i % 3 === 0 ? '#0b1020' : '#11172b';
        ctx.fillRect(bx, h * 0.68 - bh, bw, bh + 40);
        for (let wy = h * 0.68 - bh + 12; wy < h * 0.66; wy += 14) {
          for (let wx = bx + 5; wx < bx + bw - 6; wx += 9) {
            if (rand() > 0.45) {
              ctx.fillStyle = rand() > 0.25 ? 'rgba(255,222,140,.58)' : 'rgba(130,210,255,.45)';
              ctx.fillRect(wx, wy, 4, 7);
            }
          }
        }
      }
      /* Rooftop ledge & marble bar */
      const bar = ctx.createLinearGradient(0, h * 0.66, 0, h);
      bar.addColorStop(0, '#1e1b24'); bar.addColorStop(1, '#0c0b10');
      ctx.fillStyle = bar; ctx.fillRect(0, h * 0.66, w, h * 0.34);
      ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, h * 0.66); ctx.lineTo(w, h * 0.66); ctx.stroke();
      /* Two champagne flutes + bottle */
      const drawGlass = (gx, gy) => {
        ctx.save();
        ctx.fillStyle = 'rgba(255,232,165,.42)';
        ctx.beginPath(); ctx.moveTo(gx - 18, gy - 85); ctx.lineTo(gx + 18, gy - 85); ctx.lineTo(gx + 9, gy - 20); ctx.lineTo(gx - 9, gy - 20); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(gx, gy - 20); ctx.lineTo(gx, gy + 45); ctx.moveTo(gx - 22, gy + 45); ctx.lineTo(gx + 22, gy + 45); ctx.stroke();
        ctx.restore();
      };
      drawGlass(290, 480); drawGlass(380, 492);
      /* Champagne bottle with label holding the flag */
      ctx.fillStyle = '#14261a';
      roundRect(ctx, 560, 310, 94, 240, 26); ctx.fill();
      ctx.fillStyle = '#1c3a25'; ctx.fillRect(591, 225, 32, 95);
      ctx.fillStyle = '#d4af37'; ctx.fillRect(589, 220, 36, 36);
      ctx.fillStyle = '#f5ecd7'; roundRect(ctx, 568, 388, 78, 92, 4); ctx.fill();
      ctx.fillStyle = '#222'; ctx.font = 'bold 11px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('CUVÉE PRIVÉE', 607, 408);
      ctx.font = '10px Georgia, serif'; ctx.fillText(spec.subtitle || 'PENTHOUSE SUITE', 607, 424);
      drawEmbeddedFlag(ctx, spec.flag, 607, 456, { align: 'center', font: 'bold 10.5px ui-monospace, monospace', color: '#2b2218', uvMode: uv });
      /* Camera caption stamp */
      ctx.fillStyle = 'rgba(255,220,150,.82)'; ctx.font = 'bold 15px ui-monospace, monospace'; ctx.textAlign = 'left';
      ctx.fillText((spec.caption || 'Rooftop Suite · 11:48 PM'), 28, h - 26);
      ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = '12px ui-monospace, monospace';
      ctx.fillText(spec.exifDate || '2026-08-14 23:48', w - 28, h - 26);
      addFilmGrain(ctx, w, h, rand, 22); addVignette(ctx, w, h, 0.55);
    },

    cctv_night(ctx, w, h, spec, rand, uv) {
      ctx.fillStyle = '#07130c'; ctx.fillRect(0, 0, w, h);
      const rad = ctx.createRadialGradient(w * 0.52, h * 0.48, 30, w * 0.52, h * 0.48, w * 0.6);
      rad.addColorStop(0, '#2a4a35'); rad.addColorStop(0.55, '#12261a'); rad.addColorStop(1, '#040a06');
      ctx.fillStyle = rad; ctx.fillRect(0, 0, w, h);
      /* Hallway perspective walls + doorway */
      ctx.strokeStyle = 'rgba(140,230,170,.24)'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 40); ctx.lineTo(290, 170); ctx.lineTo(290, 480); ctx.lineTo(0, h);
      ctx.moveTo(w, 40); ctx.lineTo(670, 170); ctx.lineTo(670, 480); ctx.lineTo(w, h);
      ctx.strokeRect(290, 170, 380, 310); ctx.stroke();
      /* Doorway on back wall */
      ctx.fillStyle = '#09150d'; ctx.fillRect(410, 210, 140, 270);
      ctx.strokeStyle = 'rgba(160,255,190,.32)'; ctx.strokeRect(410, 210, 140, 270);
      /* Silhouetted person entering with bag/object */
      ctx.fillStyle = 'rgba(10,18,12,.92)';
      ctx.beginPath(); ctx.arc(478, 286, 24, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(436, 480); ctx.lineTo(448, 326); ctx.quadraticCurveTo(478, 308, 508, 326); ctx.lineTo(524, 480); ctx.closePath(); ctx.fill();
      /* Briefcase / package */
      ctx.fillStyle = 'rgba(180,255,205,.18)'; ctx.fillRect(512, 398, 42, 30);
      ctx.strokeStyle = 'rgba(180,255,205,.45)'; ctx.strokeRect(512, 398, 42, 30);
      /* Scanlines */
      ctx.fillStyle = 'rgba(0,0,0,.22)';
      for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1.5);
      /* CCTV OSD HUD */
      ctx.fillStyle = '#9dffbe'; ctx.font = 'bold 20px ui-monospace, Consolas, monospace'; ctx.textAlign = 'left';
      ctx.fillText('● REC   ' + (spec.camLabel || 'CAM-04 · HALLWAY NORTH'), 28, 46);
      ctx.font = '16px ui-monospace, Consolas, monospace';
      ctx.fillText(spec.exifDate || '2026-09-12  02:14:33', 28, 74);
      ctx.fillStyle = 'rgba(165,255,195,.82)'; ctx.font = '14px ui-monospace, monospace';
      ctx.fillText(spec.caption || 'MOTION TRIGGER · IR NIGHT VISION 1080P', 28, h - 28);
      drawEmbeddedFlag(ctx, spec.flag, w - 28, h - 28, { align: 'right', font: 'bold 14px ui-monospace, monospace', color: 'rgba(157,255,190,0.75)', uvMode: uv });
      /* Corner crosshair brackets */
      ctx.strokeStyle = 'rgba(157,255,190,.55)'; ctx.lineWidth = 2;
      [[18, 18, 1, 1], [w - 18, 18, -1, 1], [18, h - 18, 1, -1], [w - 18, h - 18, -1, -1]].forEach(([cx, cy, dx, dy]) => {
        ctx.beginPath(); ctx.moveTo(cx, cy + dy * 24); ctx.lineTo(cx, cy); ctx.lineTo(cx + dx * 24, cy); ctx.stroke();
      });
      addFilmGrain(ctx, w, h, rand, 32); addVignette(ctx, w, h, 0.62);
    },

    dashcam_car(ctx, w, h, spec, rand, uv) {
      ctx.fillStyle = '#0b0e14'; ctx.fillRect(0, 0, w, h);
      /* Parking garage ceiling & concrete floor */
      const ceil = ctx.createLinearGradient(0, 0, 0, h * 0.42);
      ceil.addColorStop(0, '#141822'); ceil.addColorStop(1, '#252b38');
      ctx.fillStyle = ceil; ctx.fillRect(0, 0, w, h * 0.42);
      const flr = ctx.createLinearGradient(0, h * 0.56, 0, h);
      flr.addColorStop(0, '#2a2f3a'); flr.addColorStop(1, '#101319');
      ctx.fillStyle = flr; ctx.fillRect(0, h * 0.56, w, h * 0.44);
      /* Concrete pillars + overhead fluorescent tubes */
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = '#1b202b'; ctx.fillRect(70 + i * 250, 95, 58, 310);
        ctx.fillStyle = 'rgba(220,240,255,.78)'; ctx.fillRect(140 + i * 210, 56, 110, 7);
      }
      /* Luxury sedan rear silhouette */
      ctx.fillStyle = '#161b26';
      roundRect(ctx, 270, 265, 420, 175, 34); ctx.fill();
      ctx.fillStyle = '#0e131d';
      roundRect(ctx, 320, 222, 320, 78, 22); ctx.fill();
      /* Glowing red tail lights */
      const glow = (gx, gy) => {
        const g = ctx.createRadialGradient(gx, gy, 4, gx, gy, 72);
        g.addColorStop(0, 'rgba(255,40,40,.95)'); g.addColorStop(0.35, 'rgba(255,20,20,.38)'); g.addColorStop(1, 'rgba(255,0,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(gx, gy, 72, 0, Math.PI * 2); ctx.fill();
      };
      glow(325, 336); glow(635, 336);
      /* License plate holding the flag */
      ctx.fillStyle = '#f2f5fa'; roundRect(ctx, 385, 342, 190, 56, 6); ctx.fill();
      ctx.strokeStyle = '#1f3a6d'; ctx.lineWidth = 3; ctx.strokeRect(389, 346, 182, 48);
      ctx.fillStyle = '#1f3a6d'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(spec.plateState || 'PRIVATE GARAGE · VIP', 480, 360);
      drawEmbeddedFlag(ctx, spec.flag, 480, 384, { align: 'center', font: 'bold 12px ui-monospace, monospace', color: '#111827', uvMode: uv });
      /* Dashcam overlay */
      ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.font = 'bold 15px ui-monospace, monospace'; ctx.textAlign = 'left';
      ctx.fillText('DASHCAM 4K  ·  ' + (spec.exifDate || '2026-08-19 01:22:09') + '  ·  04 MPH', 24, h - 24);
      ctx.textAlign = 'right'; ctx.fillText(spec.caption || 'Level B2 · Bay 19', w - 24, h - 24);
      addFilmGrain(ctx, w, h, rand, 20); addVignette(ctx, w, h, 0.5);
    },

    beach_yacht(ctx, w, h, spec, rand, uv) {
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.56);
      sky.addColorStop(0, '#1f3b6e'); sky.addColorStop(0.5, '#d96b43'); sky.addColorStop(1, '#ffd17a');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h * 0.56);
      /* Setting sun + flare */
      const sun = ctx.createRadialGradient(w * 0.72, h * 0.44, 12, w * 0.72, h * 0.44, 180);
      sun.addColorStop(0, '#fff7d6'); sun.addColorStop(0.28, 'rgba(255,200,90,.75)'); sun.addColorStop(1, 'rgba(255,130,60,0)');
      ctx.fillStyle = sun; ctx.beginPath(); ctx.arc(w * 0.72, h * 0.44, 180, 0, Math.PI * 2); ctx.fill();
      /* Ocean */
      const sea = ctx.createLinearGradient(0, h * 0.54, 0, h);
      sea.addColorStop(0, '#2a4d6e'); sea.addColorStop(1, '#0c2036');
      ctx.fillStyle = sea; ctx.fillRect(0, h * 0.54, w, h * 0.46);
      for (let i = 0; i < 65; i++) {
        ctx.fillStyle = 'rgba(255,220,130,' + (0.08 + rand() * 0.3).toFixed(2) + ')';
        ctx.fillRect(w * 0.52 + (rand() - 0.5) * 340, h * 0.56 + rand() * (h * 0.4), 25 + rand() * 80, 2.5);
      }
      /* White luxury yacht hull */
      ctx.fillStyle = '#f4f7fb';
      ctx.beginPath(); ctx.moveTo(140, 415); ctx.lineTo(660, 415); ctx.lineTo(610, 495); ctx.lineTo(195, 495); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#1c3658'; ctx.fillRect(175, 435, 455, 16);
      ctx.fillStyle = '#eef3fa';
      ctx.beginPath(); ctx.moveTo(235, 415); ctx.lineTo(285, 345); ctx.lineTo(525, 345); ctx.lineTo(565, 415); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#10243d'; ctx.fillRect(305, 362, 185, 28);
      /* Boat name + Flag painted on yacht transom/hull */
      ctx.fillStyle = '#1b2b44'; ctx.font = 'italic bold 16px Georgia, serif'; ctx.textAlign = 'left';
      ctx.fillText(spec.boatName || 'S/Y OFFSHORE ALIBI', 215, 474);
      drawEmbeddedFlag(ctx, spec.flag, 595, 475, { align: 'right', font: 'bold 12px ui-monospace, monospace', color: '#1b2b44', uvMode: uv });
      /* Location geotag pill */
      ctx.fillStyle = 'rgba(0,0,0,.55)'; roundRect(ctx, 22, 22, 420, 34, 17); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 13px ui-sans-serif, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText('📍 ' + (spec.caption || 'St. Barts Marina · "Sick Day" Photo'), 38, 44);
      addFilmGrain(ctx, w, h, rand, 14); addVignette(ctx, w, h, 0.35);
    },

    dinner_candle(ctx, w, h, spec, rand, uv) {
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.42, 40, w * 0.5, h * 0.42, w * 0.65);
      bg.addColorStop(0, '#4f2814'); bg.addColorStop(0.55, '#1d0f0b'); bg.addColorStop(1, '#090505');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
      drawBokeh(ctx, w, h, rand, 24, ['rgba(255,180,85,.28)', 'rgba(255,120,70,.2)']);
      /* White linen table */
      ctx.fillStyle = '#241917'; ctx.fillRect(0, h * 0.54, w, h * 0.46);
      /* Candle + warm glow */
      const cg = ctx.createRadialGradient(480, 290, 5, 480, 290, 140);
      cg.addColorStop(0, 'rgba(255,230,150,.95)'); cg.addColorStop(0.3, 'rgba(255,145,50,.45)'); cg.addColorStop(1, 'rgba(255,90,20,0)');
      ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(480, 290, 140, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f4ead7'; ctx.fillRect(468, 315, 24, 90);
      ctx.fillStyle = '#ffdf78'; ctx.beginPath(); ctx.ellipse(480, 298, 7, 15, 0, 0, Math.PI * 2); ctx.fill();
      /* Two red wine glasses */
      [250, 710].forEach(gx => {
        ctx.fillStyle = 'rgba(135,14,32,.75)';
        ctx.beginPath(); ctx.arc(gx, 360, 44, 0.1 * Math.PI, 0.9 * Math.PI); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(gx, 345, 46, 0, Math.PI); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(gx, 391); ctx.lineTo(gx, 490); ctx.moveTo(gx - 30, 490); ctx.lineTo(gx + 30, 490); ctx.stroke();
      });
      /* Leather bill folder & itemized slip on table */
      ctx.fillStyle = '#140c0a'; roundRect(ctx, 315, 455, 330, 155, 8); ctx.fill();
      ctx.fillStyle = '#f8f5ec'; ctx.fillRect(342, 468, 276, 130);
      ctx.fillStyle = '#222'; ctx.font = 'bold 13px ui-monospace, monospace'; ctx.textAlign = 'left';
      ctx.fillText(spec.venue || 'LE CHATEAU STEAKHOUSE', 356, 492);
      ctx.font = '12px ui-monospace, monospace';
      ctx.fillText('2x Vintage Reserve      $440.00', 356, 514);
      ctx.fillText('Private Booth #4        $820.00', 356, 532);
      ctx.fillText('CARD: CORP AMEX *9941  TOTAL $1,488', 356, 552);
      drawEmbeddedFlag(ctx, spec.flag, 356, 582, { font: 'bold 12px ui-monospace, monospace', color: '#6b1d1d', uvMode: uv });
      ctx.fillStyle = 'rgba(255,220,175,.8)'; ctx.font = '13px ui-monospace, monospace';
      ctx.fillText(spec.caption || 'Charged to "Client Recruiting"', 26, h - 22);
      addFilmGrain(ctx, w, h, rand, 18); addVignette(ctx, w, h, 0.5);
    },

    desk_afterhours(ctx, w, h, spec, rand, uv) {
      ctx.fillStyle = '#090d14'; ctx.fillRect(0, 0, w, h);
      /* Desk surface */
      ctx.fillStyle = '#231b15'; ctx.fillRect(0, h * 0.66, w, h * 0.34);
      /* Monitor glow */
      const mg = ctx.createRadialGradient(440, 265, 40, 440, 265, 350);
      mg.addColorStop(0, 'rgba(65,155,255,.32)'); mg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = mg; ctx.fillRect(0, 0, w, h);
      /* Monitor bezel + screen */
      ctx.fillStyle = '#121720'; roundRect(ctx, 180, 62, 520, 345, 14); ctx.fill();
      ctx.fillStyle = '#0a1626'; ctx.fillRect(198, 80, 484, 305);
      ctx.fillStyle = '#1b2230'; ctx.fillRect(410, 407, 60, 56); ctx.fillRect(345, 460, 190, 14);
      /* Screen lines */
      ctx.fillStyle = '#7dd3fc'; ctx.font = 'bold 13px ui-monospace, monospace'; ctx.textAlign = 'left';
      ctx.fillText(spec.screenTitle || 'CONFIDENTIAL — BOARD AUDIT OVERRIDE', 214, 108);
      const rows = spec.lines || ['> exporting payroll_shadow.csv ... OK', '> deleting audit trail entries ... 14 rows', '> transfer scheduled: $245,000 -> CAYMAN-09', '> DO NOT SYNC TO CORPORATE BACKUP'];
      ctx.fillStyle = '#a7f3d0'; ctx.font = '12.5px ui-monospace, monospace';
      rows.slice(0, 8).forEach((ln, idx) => ctx.fillText(ln, 214, 140 + idx * 24));
      /* Yellow sticky note on right bezel holding clue + flag */
      ctx.save();
      ctx.translate(650, 255); ctx.rotate(-0.06);
      ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 12;
      ctx.fillStyle = '#fef08a'; ctx.fillRect(0, 0, 225, 165);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#1e293b'; ctx.font = 'bold 13px "Comic Sans MS", cursive, sans-serif';
      ctx.fillText('REMINDER (SHRED!)', 14, 28);
      ctx.font = '12.5px ui-monospace, monospace';
      const noteLines = wrapLines(ctx, spec.note || 'Vault pin changed after HR meeting.', 198);
      noteLines.slice(0, 3).forEach((ln, i) => ctx.fillText(ln, 14, 54 + i * 20));
      drawEmbeddedFlag(ctx, spec.flag, 14, 142, { font: 'bold 12px ui-monospace, monospace', color: '#991b1b', uvMode: uv });
      ctx.restore();
      /* Coffee mug */
      ctx.fillStyle = '#d4d8e1'; roundRect(ctx, 78, 435, 76, 86, 10); ctx.fill();
      ctx.strokeStyle = '#d4d8e1'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(158, 476, 20, -1.2, 1.2); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.font = '13px ui-monospace, monospace';
      ctx.fillText(spec.caption || 'Desk photo · 01:44 AM', 24, h - 22);
      addFilmGrain(ctx, w, h, rand, 18); addVignette(ctx, w, h, 0.48);
    },

    safe_flash(ctx, w, h, spec, rand, uv) {
      ctx.fillStyle = '#06070a'; ctx.fillRect(0, 0, w, h);
      /* Heavy steel safe interior */
      ctx.fillStyle = '#1c2028'; ctx.fillRect(140, 80, 680, 480);
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 14; ctx.strokeRect(140, 80, 680, 480);
      ctx.fillStyle = '#2c3340'; ctx.fillRect(147, 315, 666, 16);
      /* Flashlight cone */
      const fl = ctx.createRadialGradient(480, 310, 20, 480, 310, 360);
      fl.addColorStop(0, 'rgba(255,250,235,.42)'); fl.addColorStop(0.6, 'rgba(210,225,255,.12)'); fl.addColorStop(1, 'rgba(0,0,0,.78)');
      /* Cash stacks */
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = '#2d5a3c'; roundRect(ctx, 185 + i * 74, 248 - (i % 2) * 14, 66, 62, 4); ctx.fill();
        ctx.fillStyle = '#d4af37'; ctx.fillRect(208 + i * 74, 248 - (i % 2) * 14, 18, 62);
      }
      /* Fake passports */
      ['#1e3a8a', '#7f1d1d'].forEach((col, i) => {
        ctx.fillStyle = col; roundRect(ctx, 540 + i * 110, 175, 92, 130, 6); ctx.fill();
        ctx.fillStyle = '#facc15'; ctx.font = 'bold 11px Georgia, serif'; ctx.textAlign = 'center';
        ctx.fillText('PASSPORT', 586 + i * 110, 205);
        ctx.beginPath(); ctx.arc(586 + i * 110, 242, 18, 0, Math.PI * 2); ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2; ctx.stroke();
      });
      /* Metal lockbox on bottom shelf holding flag stencil */
      ctx.fillStyle = '#334155'; roundRect(ctx, 210, 360, 520, 160, 10); ctx.fill();
      ctx.strokeStyle = '#64748b'; ctx.lineWidth = 3; ctx.strokeRect(220, 370, 500, 140);
      ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 15px ui-monospace, monospace'; ctx.textAlign = 'left';
      ctx.fillText(spec.boxLabel || 'OFFSHORE BACKUP — EYES ONLY', 245, 412);
      ctx.fillStyle = '#94a3b8'; ctx.font = '13px ui-monospace, monospace';
      ctx.fillText(spec.caption || 'Storage Unit #412 · Keyless Entry', 245, 442);
      drawEmbeddedFlag(ctx, spec.flag, 245, 484, { font: 'bold 15px ui-monospace, monospace', color: '#fde047', shadow: true, uvMode: uv });
      ctx.fillStyle = fl; ctx.fillRect(0, 0, w, h);
      addFilmGrain(ctx, w, h, rand, 24);
    },

    imessage_chat(ctx, w, h, spec, rand, uv) {
      ctx.fillStyle = '#07090f'; ctx.fillRect(0, 0, w, h);
      /* Phone chassis */
      ctx.fillStyle = '#181c26'; roundRect(ctx, 230, 16, 500, 608, 38); ctx.fill();
      ctx.fillStyle = '#0c0f16'; roundRect(ctx, 244, 30, 472, 580, 28); ctx.fill();
      /* Status bar */
      ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 13px ui-sans-serif, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(spec.phoneTime || '2:17 AM', 270, 56);
      ctx.textAlign = 'right'; ctx.fillText('5G  ▮▮▮▮  14% 🪫', 694, 56);
      /* Header */
      ctx.fillStyle = '#141926'; ctx.fillRect(244, 68, 472, 60);
      ctx.fillStyle = '#3b82f6'; ctx.beginPath(); ctx.arc(480, 88, 16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 14px ui-sans-serif, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText((spec.contact || 'Burner Contact')[0].toUpperCase(), 480, 93);
      ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 13.5px ui-sans-serif, sans-serif';
      ctx.fillText(spec.contact || '🔥 Private Group Chat', 480, 120);
      /* Bubbles */
      const msgs = spec.messages || [
        { me: false, text: 'Tell me you deleted the photos from Friday.' },
        { me: true, text: 'I moved them into .private_vault. Nobody has the password.' },
        { me: false, text: 'If HR sees that receipt we are BOTH done.' },
        { me: true, text: 'Relax. Nobody checks the burner folder.' }
      ];
      let y = 148;
      for (const m of msgs.slice(0, 6)) {
        ctx.font = '13.5px ui-sans-serif, sans-serif';
        const lines = wrapLines(ctx, m.text, 290);
        const bh = lines.length * 19 + 18;
        const bw = Math.min(320, Math.max(120, Math.max(...lines.map(l => ctx.measureText(l).width)) + 28));
        const bx = m.me ? (694 - bw) : 266;
        ctx.fillStyle = m.me ? '#2563eb' : '#262d3d';
        roundRect(ctx, bx, y, bw, bh, 16); ctx.fill();
        ctx.fillStyle = '#f8fafc'; ctx.textAlign = 'left';
        lines.forEach((ln, i) => ctx.fillText(ln, bx + 14, y + 21 + i * 19));
        y += bh + 12;
      }
      /* Bottom input bar + subtle flag in debug/message ref */
      ctx.fillStyle = '#151b28'; roundRect(ctx, 266, 552, 428, 36, 18); ctx.fill();
      ctx.fillStyle = '#64748b'; ctx.font = '12px ui-monospace, monospace'; ctx.textAlign = 'left';
      ctx.fillText('iMessage · End-to-End Export', 282, 575);
      drawEmbeddedFlag(ctx, spec.flag, 682, 575, { align: 'right', font: 'bold 11.5px ui-monospace, monospace', color: '#93c5fd', uvMode: uv });
      /* Side caption */
      ctx.fillStyle = '#94a3b8'; ctx.font = '12px ui-monospace, monospace'; ctx.textAlign = 'left';
      ctx.fillText('SCREENSHOT', 26, 54); ctx.fillText(spec.exifDate || '2026-08-20', 26, 74);
    },

    bank_wire(ctx, w, h, spec, rand, uv) {
      ctx.fillStyle = '#eef2f7'; ctx.fillRect(0, 0, w, h);
      /* Top bank nav */
      ctx.fillStyle = '#0f294a'; ctx.fillRect(0, 0, w, 74);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 22px Georgia, serif'; ctx.textAlign = 'left';
      ctx.fillText('🏛 ' + (spec.bankName || 'MERIDIAN PRIVATE OFFSHORE BANK'), 36, 46);
      ctx.fillStyle = '#93c5fd'; ctx.font = '13px ui-monospace, monospace'; ctx.textAlign = 'right';
      ctx.fillText('WIRE CONFIRMATION · EXECUTED', w - 36, 45);
      /* White confirmation card */
      ctx.fillStyle = '#fff'; roundRect(ctx, 64, 108, w - 128, 468, 12); ctx.fill();
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#15803d'; ctx.beginPath(); ctx.arc(118, 168, 26, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 28px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('✓', 118, 178);
      ctx.fillStyle = '#0f172a'; ctx.font = 'bold 28px ui-sans-serif, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(spec.amount || '$485,000.00 USD', 164, 168);
      ctx.fillStyle = '#475569'; ctx.font = '14px ui-sans-serif, sans-serif';
      ctx.fillText('International SWIFT Wire Completed · ' + (spec.exifDate || '2026-08-22 14:09 UTC'), 164, 194);
      const fields = [
        ['Originating Account', spec.fromAcct || 'Corporate Operating Reserve (****8821)'],
        ['Beneficiary', spec.toAcct || 'Vesper Shell Holdings LLC · Cayman Islands'],
        ['SWIFT / Routing', spec.swift || 'CAYMKYKYXXX · ACCT #9041-8820-77'],
        ['Authorized By', spec.authBy || 'Executive Override (No Dual-Signoff)'],
        ['Transfer Memo', spec.memo || 'Q3 "Advisory Retainer" — DO NOT AUDIT']
      ];
      let fy = 248;
      for (const [k, v] of fields) {
        ctx.fillStyle = '#64748b'; ctx.font = 'bold 12px ui-sans-serif, sans-serif'; ctx.fillText(k.toUpperCase(), 100, fy);
        ctx.fillStyle = '#0f172a'; ctx.font = '15px ui-monospace, monospace'; ctx.fillText(v, 310, fy);
        ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(100, fy + 14); ctx.lineTo(w - 100, fy + 14); ctx.stroke();
        fy += 48;
      }
      ctx.fillStyle = '#0f172a'; ctx.font = 'bold 12px ui-sans-serif, sans-serif'; ctx.fillText('WIRE TRACE CODE', 100, fy + 12);
      drawEmbeddedFlag(ctx, spec.flag, 310, fy + 12, { font: 'bold 15px ui-monospace, monospace', color: '#b91c1c', uvMode: uv });
      addFilmGrain(ctx, w, h, rand, 8);
    },

    dating_profile(ctx, w, h, spec, rand, uv) {
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#1a0b24'); bg.addColorStop(1, '#36102b');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
      /* Phone card */
      ctx.fillStyle = '#11131a'; roundRect(ctx, 250, 22, 460, 596, 30); ctx.fill();
      /* Top photo area with sunset silhouette */
      const ph = ctx.createLinearGradient(264, 36, 696, 360);
      ph.addColorStop(0, '#f43f5e'); ph.addColorStop(0.55, '#fb923c'); ph.addColorStop(1, '#4c1d95');
      ctx.fillStyle = ph; roundRect(ctx, 264, 36, 432, 325, 22); ctx.fill();
      /* Silhouette avatar */
      ctx.fillStyle = 'rgba(18,12,26,.72)';
      ctx.beginPath(); ctx.arc(480, 165, 58, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(480, 360, 128, Math.PI, 0); ctx.fill();
      /* App badge */
      ctx.fillStyle = 'rgba(0,0,0,.55)'; roundRect(ctx, 282, 52, 148, 30, 15); ctx.fill();
      ctx.fillStyle = '#fda4af'; ctx.font = 'bold 13px ui-sans-serif, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText('🔥 LuxMatch VIP', 296, 72);
      ctx.fillStyle = '#22c55e'; roundRect(ctx, 560, 52, 118, 30, 15); ctx.fill();
      ctx.fillStyle = '#052e16'; ctx.font = 'bold 12px ui-sans-serif, sans-serif'; ctx.fillText('● Active Now', 576, 71);
      /* Name & Bio */
      ctx.fillStyle = '#fff'; ctx.font = 'bold 26px ui-sans-serif, sans-serif';
      ctx.fillText(spec.profileName || 'Alex, 34  ✓', 284, 398);
      ctx.fillStyle = '#94a3b8'; ctx.font = '13.5px ui-sans-serif, sans-serif';
      ctx.fillText('📍 ' + (spec.distance || '1.4 miles away · "Definitely Single"'), 284, 422);
      ctx.fillStyle = '#e2e8f0'; ctx.font = '14px ui-sans-serif, sans-serif';
      const bioLines = wrapLines(ctx, spec.bio || '"Working late at the office 😉 Looking for spontaneous weekend getaways — my phone is always on DND."', 392);
      bioLines.slice(0, 4).forEach((ln, i) => ctx.fillText(ln, 284, 456 + i * 21));
      /* Action buttons */
      [['✕', '#ef4444', 360], ['★', '#38bdf8', 480], ['♥', '#22c55e', 600]].forEach(([ic, col, cx]) => {
        ctx.fillStyle = '#1e2230'; ctx.beginPath(); ctx.arc(cx, 564, 28, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.fillStyle = col; ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(ic, cx, 573);
      });
      drawEmbeddedFlag(ctx, spec.flag, 480, 608, { align: 'center', font: 'bold 11.5px ui-monospace, monospace', color: '#fbcfe8', uvMode: uv });
    },

    slack_dm(ctx, w, h, spec, rand, uv) {
      ctx.fillStyle = '#1a1d21'; ctx.fillRect(0, 0, w, h);
      /* Left workspace sidebar */
      ctx.fillStyle = '#19171d'; ctx.fillRect(0, 0, 220, h);
      ctx.strokeStyle = '#2c2d33'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(220, 0); ctx.lineTo(220, h); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 17px ui-sans-serif, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(spec.company || 'Apex Corp HQ', 20, 40);
      ctx.fillStyle = '#9ca3af'; ctx.font = '13px ui-sans-serif, sans-serif';
      ['# general', '# random', '🔒 exec-private', '🔒 damage-control', '🔒 layoffs-q4', '● Direct Messages'].forEach((ch, i) => {
        if (i === 2) { ctx.fillStyle = '#1164a3'; ctx.fillRect(10, 62 + i * 32, 200, 26); ctx.fillStyle = '#fff'; }
        else ctx.fillStyle = '#a3a8b3';
        ctx.fillText(ch, 22, 80 + i * 32);
      });
      /* Channel header */
      ctx.fillStyle = '#222529'; ctx.fillRect(221, 0, w - 221, 56);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 16px ui-sans-serif, sans-serif';
      ctx.fillText(spec.channel || '🔒 exec-private', 246, 35);
      /* Messages */
      const posts = spec.posts || [
        { who: 'CFO', time: '11:02 PM', col: '#e11d48', text: 'Did IT wipe the staging server before the auditors arrived?' },
        { who: 'VP Ops', time: '11:04 PM', col: '#2563eb', text: 'Mostly. One intern copied a backup to Downloads before we revoked their badge.' },
        { who: 'CFO', time: '11:05 PM', col: '#e11d48', text: 'Put them on the Friday layoff list and lock the archive.' }
      ];
      let py = 92;
      for (const p of posts.slice(0, 5)) {
        ctx.fillStyle = p.col || '#6366f1'; roundRect(ctx, 246, py, 40, 40, 8); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(p.who[0], 266, py + 26);
        ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = 'bold 14.5px ui-sans-serif, sans-serif'; ctx.fillText(p.who, 300, py + 15);
        ctx.fillStyle = '#8b949e'; ctx.font = '12px ui-monospace, monospace'; ctx.fillText(p.time, 300 + ctx.measureText(p.who).width + 16, py + 15);
        ctx.fillStyle = '#d1d5db'; ctx.font = '14px ui-sans-serif, sans-serif';
        const lns = wrapLines(ctx, p.text, 610);
        lns.forEach((l, i) => ctx.fillText(l, 300, py + 38 + i * 20));
        py += Math.max(66, 46 + lns.length * 20) + 14;
      }
      /* Footer & embedded flag */
      ctx.fillStyle = '#222529'; roundRect(ctx, 246, h - 66, w - 276, 44, 8); ctx.fill();
      ctx.fillStyle = '#9ca3af'; ctx.font = '12.5px ui-monospace, monospace';
      ctx.fillText('Exported Slack Archive · Retention Disabled', 264, h - 40);
      drawEmbeddedFlag(ctx, spec.flag, w - 44, h - 40, { align: 'right', font: 'bold 12.5px ui-monospace, monospace', color: '#fbbf24', uvMode: uv });
    },

    boarding_pass(ctx, w, h, spec, rand, uv) {
      /* Wooden table background */
      ctx.fillStyle = '#2d1f16'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = 'rgba(0,0,0,' + (0.04 + rand() * 0.08).toFixed(2) + ')';
        ctx.fillRect(0, i * 16, w, 6);
      }
      /* Boarding pass paper */
      ctx.save();
      ctx.translate(480, 320); ctx.rotate(-0.025); ctx.translate(-410, -180);
      ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 24;
      ctx.fillStyle = '#fcfaf4'; roundRect(ctx, 0, 0, 820, 360, 16); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#1e3a8a'; roundRect(ctx, 0, 0, 820, 74, 16); ctx.fill();
      ctx.fillRect(0, 48, 820, 26);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 22px ui-sans-serif, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText('✈  ' + (spec.airline || 'SOVEREIGN AIRLINES · FIRST CLASS'), 28, 46);
      ctx.textAlign = 'right'; ctx.fillStyle = '#bfdbfe'; ctx.font = 'bold 14px ui-monospace, monospace';
      ctx.fillText('BOARDING PASS', 790, 45);
      /* Route */
      ctx.fillStyle = '#0f172a'; ctx.font = 'bold 52px ui-sans-serif, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(spec.route || 'JFK  →  NAS', 32, 152);
      ctx.fillStyle = '#475569'; ctx.font = '15px ui-sans-serif, sans-serif';
      ctx.fillText('PASSENGER: ' + (spec.passenger || 'UNKNOWN GUEST (+1 COMPANION)'), 32, 195);
      ctx.fillText('DATE: ' + (spec.exifDate || '2026-08-14') + '   ·   SEAT: 1A / 1B   ·   GATE: B14', 32, 224);
      ctx.fillText(spec.caption || 'Paid with Personal Cash — Not on Work Calendar', 32, 254);
      /* Dashed tear line */
      ctx.strokeStyle = '#94a3b8'; ctx.setLineDash([6, 6]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(575, 76); ctx.lineTo(575, 360); ctx.stroke(); ctx.setLineDash([]);
      /* Barcode & Flag */
      drawBarcode(ctx, 32, 278, 340, 56, rand, '#0f172a');
      ctx.fillStyle = '#1e3a8a'; ctx.font = 'bold 12px ui-sans-serif, sans-serif'; ctx.fillText('CONFIRMATION / RECORD', 598, 128);
      drawEmbeddedFlag(ctx, spec.flag, 598, 162, { font: 'bold 12px ui-monospace, monospace', color: '#b91c1c', uvMode: uv });
      drawBarcode(ctx, 598, 190, 190, 130, rand, '#0f172a');
      ctx.restore();
      addFilmGrain(ctx, w, h, rand, 12);
    },

    receipt_paper(ctx, w, h, spec, rand, uv) {
      ctx.fillStyle = '#13161d'; ctx.fillRect(0, 0, w, h);
      /* Thermal paper receipt */
      ctx.save();
      ctx.translate(275, 34);
      ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = 22;
      ctx.fillStyle = '#f6f3e8'; ctx.fillRect(0, 0, 410, 572);
      ctx.shadowBlur = 0;
      /* Subtle crinkle lines */
      for (let i = 0; i < 6; i++) {
        ctx.strokeStyle = 'rgba(0,0,0,.05)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, 90 + i * 85); ctx.lineTo(410, 75 + i * 85); ctx.stroke();
      }
      ctx.fillStyle = '#1c1917'; ctx.font = 'bold 20px ui-monospace, Consolas, monospace'; ctx.textAlign = 'center';
      ctx.fillText(spec.store || 'LUXE JEWELERS & WATCHES', 205, 50);
      ctx.font = '12.5px ui-monospace, monospace';
      ctx.fillText(spec.storeSub || '440 FIFTH AVE · MIDNIGHT PRIVATE SALE', 205, 72);
      ctx.fillText('========================================', 205, 96);
      ctx.textAlign = 'left';
      const rows = spec.items || [
        '1x Diamond Tennis Bracelet     $8,400.00',
        '1x Custom Engraving "Secret"     $250.00',
        '1x Cash Gift Box Wrap             $45.00',
        '----------------------------------------',
        'SUBTOTAL                       $8,695.00',
        'TAX                              $769.51',
        'TOTAL PAID (CASH)              $9,464.51'
      ];
      rows.slice(0, 11).forEach((ln, i) => ctx.fillText(ln, 24, 128 + i * 28));
      ctx.fillText('DATE: ' + (spec.exifDate || '2026-08-18 22:41'), 24, 444);
      ctx.fillText('AUTH CODE:', 24, 474);
      drawEmbeddedFlag(ctx, spec.flag, 114, 474, { font: 'bold 13px ui-monospace, monospace', color: '#991b1b', uvMode: uv });
      drawBarcode(ctx, 56, 494, 298, 52, rand, '#1c1917');
      ctx.restore();
      addFilmGrain(ctx, w, h, rand, 15);
    },

    sticky_note(ctx, w, h, spec, rand, uv) {
      /* Dark desk wood */
      ctx.fillStyle = '#1f1813'; ctx.fillRect(0, 0, w, h);
      /* Torn lined notebook page */
      ctx.save();
      ctx.translate(150, 52); ctx.rotate(0.015);
      ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 24;
      ctx.fillStyle = '#fbf7e6'; ctx.fillRect(0, 0, 660, 520);
      ctx.shadowBlur = 0;
      /* Notebook lines + red margin */
      ctx.strokeStyle = 'rgba(96,165,250,.35)'; ctx.lineWidth = 1;
      for (let y = 70; y < 500; y += 34) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(660, y); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(239,68,68,.45)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(76, 0); ctx.lineTo(76, 520); ctx.stroke();
      /* Handwritten ink notes */
      ctx.fillStyle = '#1e3a8a'; ctx.font = 'bold 22px Georgia, serif'; ctx.textAlign = 'left';
      ctx.fillText(spec.heading || 'PRIVATE — DO NOT LEAVE ON DESK', 94, 56);
      ctx.font = 'italic 19px Georgia, serif';
      const noteLines = spec.lines || ['Changed the vault password again.', 'Nobody must know about the second phone.', 'Burn this page after Friday.'];
      noteLines.slice(0, 9).forEach((ln, i) => ctx.fillText(ln, 94, 100 + i * 34));
      drawEmbeddedFlag(ctx, spec.flag, 94, 470, { font: 'bold 16px ui-monospace, monospace', color: '#991b1b', uvMode: uv });
      ctx.restore();
      addFilmGrain(ctx, w, h, rand, 16);
    },

    polaroid_strip(ctx, w, h, spec, rand, uv) {
      ctx.fillStyle = '#18141c'; ctx.fillRect(0, 0, w, h);
      /* Two angled Polaroids on a dark desk */
      const drawPol = (px, py, rot, c1, c2, cap, showFlag) => {
        ctx.save();
        ctx.translate(px, py); ctx.rotate(rot);
        ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = 22;
        ctx.fillStyle = '#f8f6f0'; ctx.fillRect(0, 0, 340, 415);
        ctx.shadowBlur = 0;
        const g = ctx.createLinearGradient(20, 20, 320, 320);
        g.addColorStop(0, c1); g.addColorStop(1, c2);
        ctx.fillStyle = g; ctx.fillRect(20, 20, 300, 300);
        /* Two silhouettes at a party */
        ctx.fillStyle = 'rgba(15,12,24,.72)';
        ctx.beginPath(); ctx.arc(125, 165, 36, 0, Math.PI * 2); ctx.arc(212, 172, 34, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(125, 320, 74, Math.PI, 0); ctx.arc(212, 320, 72, Math.PI, 0); ctx.fill();
        drawBokeh(ctx, 300, 240, rand, 12, ['rgba(255,220,120,.35)', 'rgba(255,100,180,.28)']);
        ctx.fillStyle = '#1f2937'; ctx.font = 'italic bold 17px Georgia, serif'; ctx.textAlign = 'center';
        ctx.fillText(cap, 170, 360);
        if (showFlag) drawEmbeddedFlag(ctx, spec.flag, 170, 392, { align: 'center', font: 'bold 12px ui-monospace, monospace', color: '#7f1d1d', uvMode: uv });
        ctx.restore();
      };
      drawPol(95, 95, -0.07, '#312e81', '#ec4899', spec.cap1 || 'After-party · 1:15 AM', false);
      drawPol(500, 110, 0.06, '#7c2d12', '#f59e0b', spec.caption || '"Just coworkers"', true);
      addFilmGrain(ctx, w, h, rand, 18);
    },

    crime_floorplan(ctx, w, h, spec, rand, uv) {
      ctx.fillStyle = '#071626'; ctx.fillRect(0, 0, w, h);
      /* Blueprint grid */
      ctx.strokeStyle = 'rgba(96,165,250,.14)'; ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 28) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 0; y < h; y += 28) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
      /* Header */
      ctx.fillStyle = '#e0f2fe'; ctx.font = 'bold 20px ui-monospace, monospace'; ctx.textAlign = 'left';
      ctx.fillText('FORENSIC FLOORPLAN · ' + (spec.venue || 'ESTATE MAIN LEVEL'), 32, 42);
      ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 3;
      /* Rooms */
      const rooms = spec.rooms || [
        [70, 80, 260, 210, 'STUDY (CRIME SCENE)'],
        [330, 80, 280, 210, 'GRAND HALLWAY'],
        [610, 80, 280, 210, 'WINE CELLAR / VAULT'],
        [70, 290, 260, 240, 'TERRACE BALCONY'],
        [330, 290, 280, 240, 'DINING SALON'],
        [610, 290, 280, 240, 'SECURITY OFFICE']
      ];
      rooms.forEach(([rx, ry, rw, rh, label], idx) => {
        ctx.fillStyle = idx === 0 ? 'rgba(239,68,68,.16)' : 'rgba(56,189,248,.07)';
        ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeStyle = idx === 0 ? '#f87171' : '#7dd3fc'; ctx.lineWidth = 2.5;
        ctx.strokeRect(rx, ry, rw, rh);
        ctx.fillStyle = idx === 0 ? '#fca5a5' : '#bae6fd'; ctx.font = 'bold 13px ui-monospace, monospace';
        ctx.fillText(label, rx + 12, ry + 26);
      });
      /* Red X crime marker + dotted movement path */
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.moveTo(740, 185); ctx.lineTo(470, 185); ctx.lineTo(200, 185); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#ef4444'; ctx.font = 'bold 28px sans-serif'; ctx.fillText('✕', 186, 195);
      ctx.fillStyle = '#fde047'; ctx.font = '13px ui-monospace, monospace';
      ctx.fillText('📷 CAM-04 COVERING HALLWAY  ·  🔑 KEYCARD READER AT STUDY DOOR', 32, h - 54);
      ctx.fillStyle = '#93c5fd'; ctx.fillText(spec.caption || 'Scale 1:100 · Forensics Division', 32, h - 26);
      drawEmbeddedFlag(ctx, spec.flag, w - 32, h - 26, { align: 'right', font: 'bold 13px ui-monospace, monospace', color: '#fde047', uvMode: uv });
    },

    tabloid_clipping(ctx, w, h, spec, rand, uv) {
      ctx.fillStyle = '#1c1917'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ebe4d1'; ctx.fillRect(58, 28, w - 116, h - 56);
      ctx.fillStyle = '#111'; ctx.fillRect(82, 52, w - 164, 5); ctx.fillRect(82, 114, w - 164, 2);
      ctx.font = 'bold 34px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText(spec.paper || 'THE METROPOLITAN CHRONICLE', w / 2, 98);
      ctx.font = 'bold 30px Georgia, serif';
      const headLines = wrapLines(ctx, spec.headline || 'SCANDAL ROCKS EXECUTIVE BOARD AS SECRET FILES LEAK', w - 200);
      headLines.slice(0, 2).forEach((ln, i) => ctx.fillText(ln, w / 2, 162 + i * 36));
      /* Halftone photo box */
      ctx.fillStyle = '#292524'; ctx.fillRect(92, 224, 340, 250);
      ctx.fillStyle = '#57534e'; ctx.beginPath(); ctx.arc(262, 320, 44, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(262, 474, 96, Math.PI, 0); ctx.fill();
      /* Column article text */
      ctx.fillStyle = '#1c1917'; ctx.font = '15px Georgia, serif'; ctx.textAlign = 'left';
      const bodyLines = wrapLines(ctx, spec.body || 'Insiders confirmed late Tuesday that investigators discovered unauthorized transfers, private photographs, and encrypted records contradicting official public statements. Key witnesses declined to comment as auditors locked down the building.', 385);
      bodyLines.slice(0, 12).forEach((ln, i) => ctx.fillText(ln, 456, 248 + i * 22));
      ctx.fillStyle = '#57534e'; ctx.font = '12px ui-monospace, monospace';
      ctx.fillText('EDITION ARCHIVE · ' + (spec.exifDate || '2026-08-25'), 92, h - 52);
      drawEmbeddedFlag(ctx, spec.flag, w - 92, h - 52, { align: 'right', font: 'bold 12.5px ui-monospace, monospace', color: '#7f1d1d', uvMode: uv });
      addFilmGrain(ctx, w, h, rand, 24);
    },

    forensic_card(ctx, w, h, spec, rand, uv) {
      ctx.fillStyle = '#0d1117'; ctx.fillRect(0, 0, w, h);
      /* Evidence mat grid */
      ctx.strokeStyle = 'rgba(255,255,255,.06)'; ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 0; y < h; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
      /* Card frame */
      ctx.fillStyle = '#161b22'; roundRect(ctx, 64, 52, w - 128, h - 104, 14); ctx.fill();
      ctx.strokeStyle = spec.accent || '#f59e0b'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = spec.accent || '#f59e0b'; ctx.fillRect(64, 52, w - 128, 52);
      ctx.fillStyle = '#0b0e14'; ctx.font = 'bold 19px ui-monospace, monospace'; ctx.textAlign = 'left';
      ctx.fillText('🧪 ' + (spec.banner || 'EVIDENCE EXHIBIT · FORENSICS UNIT'), 88, 85);
      /* Left mugshot / specimen frame */
      const g = ctx.createLinearGradient(96, 132, 340, 410);
      g.addColorStop(0, '#1e293b'); g.addColorStop(1, '#0f172a');
      ctx.fillStyle = g; ctx.fillRect(96, 132, 248, 286);
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 2; ctx.strokeRect(96, 132, 248, 286);
      if (spec.isPortrait) {
        /* Height ruler lines */
        ctx.strokeStyle = 'rgba(148,163,184,.25)';
        for (let y = 160; y < 400; y += 28) { ctx.beginPath(); ctx.moveTo(96, y); ctx.lineTo(344, y); ctx.stroke(); }
        ctx.fillStyle = spec.silhouette || '#475569';
        ctx.beginPath(); ctx.arc(220, 232, 46, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(220, 418, 92, Math.PI, 0); ctx.fill();
      } else {
        /* Evidence specimen graphic (vial / blade / watch / keycard) */
        ctx.strokeStyle = spec.accent || '#38bdf8'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(220, 274, 72, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = spec.accent || '#38bdf8'; ctx.font = 'bold 48px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(spec.icon || '🔎', 220, 290);
      }
      /* Right metadata dossier */
      ctx.textAlign = 'left'; ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 22px ui-sans-serif, sans-serif';
      ctx.fillText(spec.title || 'EXHIBIT #01', 378, 164);
      ctx.fillStyle = '#94a3b8'; ctx.font = '13.5px ui-monospace, monospace';
      const details = spec.details || ['Recovered at crime scene', 'Chain of custody: SEALED'];
      details.slice(0, 8).forEach((d, i) => ctx.fillText(d, 378, 206 + i * 28));
      /* Evidence scale ruler at bottom */
      ctx.fillStyle = '#e2e8f0'; ctx.fillRect(96, 456, 360, 24);
      ctx.fillStyle = '#0f172a';
      for (let i = 0; i < 18; i++) if (i % 2 === 0) ctx.fillRect(96 + i * 20, 456, 20, 24);
      ctx.fillStyle = '#94a3b8'; ctx.font = '11px ui-monospace, monospace'; ctx.fillText('CM SCALE · LAB VERIFIED', 96, 500);
      drawEmbeddedFlag(ctx, spec.flag, w - 92, 496, { align: 'right', font: 'bold 13.5px ui-monospace, monospace', color: '#fde047', uvMode: uv });
      addFilmGrain(ctx, w, h, rand, 14);
    },

    lockscreen(ctx, w, h, spec, rand, uv) {
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#090d1f'); bg.addColorStop(0.5, '#1e1b4b'); bg.addColorStop(1, '#311035');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
      /* Phone frame */
      ctx.fillStyle = '#0f131c'; roundRect(ctx, 250, 18, 460, 604, 38); ctx.fill();
      const wp = ctx.createLinearGradient(264, 32, 696, 608);
      wp.addColorStop(0, '#1e1b4b'); wp.addColorStop(0.6, '#4c1d95'); wp.addColorStop(1, '#be185d');
      ctx.fillStyle = wp; roundRect(ctx, 264, 32, 432, 576, 28); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 64px ui-sans-serif, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(spec.clock || '02:19', 480, 126);
      ctx.font = '15px ui-sans-serif, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.82)';
      ctx.fillText(spec.exifDate || 'Saturday, August 22', 480, 152);
      /* Stacked notifications */
      const notifs = spec.notifications || [
        ['Missed Call (7)', 'Unknown Caller · 2m ago'],
        ['Signal · Burner', 'DO NOT answer the door. Wipe the laptop NOW.'],
        ['Bank Alert', 'Wire of $120,000 flagged for compliance review'],
        ['Ring Security', 'Motion detected at Back Gate — 02:14 AM']
      ];
      let ny = 186;
      for (const [title, body] of notifs.slice(0, 4)) {
        ctx.fillStyle = 'rgba(15,23,42,.74)'; roundRect(ctx, 284, ny, 392, 76, 16); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 14px ui-sans-serif, sans-serif'; ctx.textAlign = 'left';
        ctx.fillText(title, 304, ny + 26);
        ctx.fillStyle = '#cbd5e1'; ctx.font = '13px ui-sans-serif, sans-serif';
        const lns = wrapLines(ctx, body, 352);
        lns.slice(0, 2).forEach((l, i) => ctx.fillText(l, 304, ny + 48 + i * 17));
        ny += 90;
      }
      drawEmbeddedFlag(ctx, spec.flag, 480, 588, { align: 'center', font: 'bold 11.5px ui-monospace, monospace', color: 'rgba(255,255,255,.85)', uvMode: uv });
    },

    spreadsheet(ctx, w, h, spec, rand, uv) {
      ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, w, h);
      /* Toolbar */
      ctx.fillStyle = '#166534'; ctx.fillRect(0, 0, w, 52);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 17px ui-sans-serif, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText('📊  ' + (spec.sheetTitle || 'CONFIDENTIAL_LAYOFF_AND_PAYROLL.xlsx'), 24, 32);
      /* Grid */
      const cols = spec.cols || ['EMPLOYEE', 'DEPT', 'SALARY', 'STATUS', 'NOTES'];
      const rows = spec.rows || [
        ['J. Vance', 'Executive', '$490,000', 'BONUS +40%', 'Approved privately'],
        ['M. Chen', 'Audit', '$118,000', 'TERMINATE', 'Asked about Cayman wire'],
        ['R. Patel', 'Security', '$134,000', 'REASSIGN', 'Saw badge logs'],
        ['S. Brooks', 'Finance', '$142,000', 'TERMINATE', 'Refused to sign Q3'],
        ['T. Mercer', 'Legal', '$310,000', 'RETAIN', 'Drafted NDA waiver']
      ];
      ctx.fillStyle = '#1e293b'; ctx.fillRect(24, 72, w - 48, 38);
      ctx.fillStyle = '#94a3b8'; ctx.font = 'bold 12.5px ui-monospace, monospace';
      const cw = (w - 48) / cols.length;
      cols.forEach((c, i) => ctx.fillText(c, 36 + i * cw, 96));
      rows.slice(0, 10).forEach((r, ri) => {
        const ry = 110 + ri * 44;
        const bad = String(r[3] || '').includes('TERMINATE') || String(r[3] || '').includes('FLAG');
        ctx.fillStyle = bad ? 'rgba(220,38,38,.22)' : (ri % 2 === 0 ? '#111827' : '#172033');
        ctx.fillRect(24, ry, w - 48, 42);
        ctx.strokeStyle = '#273449'; ctx.strokeRect(24, ry, w - 48, 42);
        r.forEach((val, ci) => {
          ctx.fillStyle = (ci === 3 && bad) ? '#fca5a5' : '#e2e8f0';
          ctx.font = ci === 0 ? 'bold 13px ui-monospace, monospace' : '12.5px ui-monospace, monospace';
          ctx.fillText(String(val).slice(0, 22), 36 + ci * cw, ry + 26);
        });
      });
      ctx.fillStyle = '#94a3b8'; ctx.font = '12px ui-monospace, monospace';
      ctx.fillText('DOC SIGNATURE · INTERNAL LEAK', 26, h - 22);
      drawEmbeddedFlag(ctx, spec.flag, w - 26, h - 22, { align: 'right', font: 'bold 13px ui-monospace, monospace', color: '#fde047', uvMode: uv });
    },

    badge_card(ctx, w, h, spec, rand, uv) {
      ctx.fillStyle = '#141820'; ctx.fillRect(0, 0, w, h);
      /* Lanyard strap */
      ctx.fillStyle = '#1d4ed8'; ctx.fillRect(450, 0, 60, 115);
      /* Keycard plastic body */
      ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 24;
      ctx.fillStyle = '#f8fafc'; roundRect(ctx, 290, 96, 380, 500, 22); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#0f172a'; roundRect(ctx, 290, 96, 380, 92, 22); ctx.fill();
      ctx.fillRect(290, 150, 380, 38);
      ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 20px ui-sans-serif, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(spec.org || 'EXECUTIVE SECURITY PASS', 480, 148);
      ctx.fillStyle = '#e2e8f0'; ctx.font = '12px ui-monospace, monospace';
      ctx.fillText(spec.clearance || 'CLEARANCE LEVEL 5 · ALL DOORS', 480, 174);
      /* Photo box */
      ctx.fillStyle = '#cbd5e1'; roundRect(ctx, 390, 212, 180, 190, 12); ctx.fill();
      ctx.fillStyle = '#334155'; ctx.beginPath(); ctx.arc(480, 286, 40, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(480, 402, 74, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#0f172a'; ctx.font = 'bold 22px ui-sans-serif, sans-serif';
      ctx.fillText(spec.holder || 'HOLDER NAME', 480, 438);
      ctx.fillStyle = '#475569'; ctx.font = '14px ui-monospace, monospace';
      ctx.fillText(spec.badgeNo || 'RFID #8841-A · CLONED COPY', 480, 464);
      drawBarcode(ctx, 340, 486, 280, 52, rand, '#0f172a');
      drawEmbeddedFlag(ctx, spec.flag, 480, 572, { align: 'center', font: 'bold 13px ui-monospace, monospace', color: '#991b1b', uvMode: uv });
    },

    router_map(ctx, w, h, spec, rand, uv) {
      ctx.fillStyle = '#080e1a'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 19px ui-monospace, monospace'; ctx.textAlign = 'left';
      ctx.fillText('📡  SMART-HOME & WI-FI INTRUSION LOG · ' + (spec.netName || 'ESTATE_5G'), 32, 44);
      /* Radar rings */
      [90, 170, 250].forEach(r => {
        ctx.strokeStyle = 'rgba(56,189,248,.22)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(310, 340, r, 0, Math.PI * 2); ctx.stroke();
      });
      ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(310, 340, 10, 0, Math.PI * 2); ctx.fill();
      const devs = spec.devices || [
        ['iPhone-Burner-02', '02:11 AM', '#ef4444', 210, 240],
        ['MacBook-Pro-Exec', '01:58 AM', '#22c55e', 420, 260],
        ['SmartLock-Study', '02:14 AM', '#f59e0b', 370, 430],
        ['Guest-Android-9', '02:16 AM', '#a855f7', 190, 420]
      ];
      devs.forEach(([name, tm, col, dx, dy], i) => {
        ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(310, 340); ctx.lineTo(dx, dy); ctx.stroke();
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(dx, dy, 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e2e8f0'; ctx.font = '12px ui-monospace, monospace'; ctx.fillText(name, dx + 12, dy + 4);
        /* Right table */
        ctx.fillStyle = '#111a2c'; roundRect(ctx, 575, 110 + i * 95, 345, 78, 10); ctx.fill();
        ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 14px ui-monospace, monospace'; ctx.fillText(name, 594, 140 + i * 95);
        ctx.fillStyle = '#94a3b8'; ctx.font = '12.5px ui-monospace, monospace'; ctx.fillText('CONNECTED: ' + tm + ' · RSSI -42dBm', 594, 166 + i * 95);
      });
      ctx.fillStyle = '#94a3b8'; ctx.font = '12.5px ui-monospace, monospace';
      ctx.fillText(spec.caption || 'Router DHCP Snapshot', 32, h - 26);
      drawEmbeddedFlag(ctx, spec.flag, w - 32, h - 26, { align: 'right', font: 'bold 13.5px ui-monospace, monospace', color: '#fde047', uvMode: uv });
    },

    paparazzi_cafe(ctx, w, h, spec, rand, uv) {
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#2a2018'); bg.addColorStop(1, '#120e0b');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
      drawBokeh(ctx, w, h, rand, 30, ['rgba(255,205,130,.28)', 'rgba(255,150,80,.2)']);
      /* Cafe window frame + table silhouettes */
      ctx.fillStyle = '#3b2b20'; ctx.fillRect(80, 60, 800, 500);
      ctx.fillStyle = '#5c412c'; ctx.fillRect(100, 80, 760, 460);
      /* Two people leaning across table passing envelope */
      ctx.fillStyle = '#18120e';
      ctx.beginPath(); ctx.arc(310, 260, 48, 0, Math.PI * 2); ctx.arc(640, 252, 46, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(310, 490, 110, Math.PI, 0); ctx.arc(640, 490, 108, Math.PI, 0); ctx.fill();
      /* Manila envelope on table */
      ctx.fillStyle = '#d6b272'; ctx.fillRect(425, 420, 120, 68);
      ctx.fillStyle = '#7c2d12'; ctx.font = 'bold 11px ui-monospace, monospace'; ctx.textAlign = 'center';
      ctx.fillText('CONFIDENTIAL', 485, 456);
      /* Telephoto window blinds slats framing */
      ctx.fillStyle = 'rgba(0,0,0,.52)';
      for (let y = 0; y < 120; y += 22) ctx.fillRect(0, y, w, 10);
      /* Camera telephoto viewfinder */
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2;
      ctx.strokeRect(48, 48, w - 96, h - 96);
      ctx.fillStyle = '#fde68a'; ctx.font = 'bold 14px ui-monospace, monospace'; ctx.textAlign = 'left';
      ctx.fillText('200mm f/2.8  ISO 3200  ·  ' + (spec.caption || 'Back Booth Meeting'), 64, h - 64);
      drawEmbeddedFlag(ctx, spec.flag, w - 64, h - 64, { align: 'right', font: 'bold 13.5px ui-monospace, monospace', color: '#fef08a', shadow: true, uvMode: uv });
      addFilmGrain(ctx, w, h, rand, 26); addVignette(ctx, w, h, 0.65);
    }
  };

  const PHOTO_ASSETS = {
    rooftop: '/web/img/sandbox/rooftop.jpg',
    cctv: '/web/img/sandbox/cctv.jpg',
    yacht: '/web/img/sandbox/yacht.jpg',
    desk: '/web/img/sandbox/desk.jpg',
    dinner: '/web/img/sandbox/dinner.jpg',
    safe: '/web/img/sandbox/safe.jpg'
  };
  const assetCache = new Map();
  const aiPhotoCache = new Map();
  let artModelReady = null; /* null=unknown, true=installed, false=not installed */

  function loadPhotoImage(url, onReady) {
    if (typeof Image === 'undefined' || !url) return null;
    const hit = assetCache.get(url);
    if (hit) {
      if (hit.complete && hit.naturalWidth > 0) return hit;
      if (onReady && hit._waiters) hit._waiters.push(onReady);
      return null;
    }
    const img = new Image();
    img._waiters = onReady ? [onReady] : [];
    img.onload = () => {
      const ws = img._waiters || [];
      img._waiters = [];
      for (const fn of ws) { try { fn(); } catch (e) { } }
    };
    img.onerror = () => { img._failed = true; img._waiters = []; };
    img.src = url;
    assetCache.set(url, img);
    return null;
  }

  function drawCoverImage(ctx, img, w, h) {
    const iw = img.naturalWidth || img.width || w;
    const ih = img.naturalHeight || img.height || h;
    const scale = Math.max(w / iw, h / ih);
    const dw = iw * scale, dh = ih * scale;
    ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
  }

  function drawHiddenPhotoFlag(ctx, w, h, spec, uv) {
    if (!spec || !spec.flag) return;
    /* Deterministic hidden spot across the photograph so every photo requires real visual inspection */
    const hVal = hashStr('spot:' + String(spec.id || '') + ':' + String(spec.flag || ''));
    const spots = [
      { x: 54, y: 122, rot: -0.09, align: 'left', col: '#d1d5db' },
      { x: w - 62, y: 108, rot: 0.08, align: 'right', col: '#cbd5e1' },
      { x: 148, y: h * 0.48, rot: -0.14, align: 'left', col: '#e2e8f0' },
      { x: w - 135, y: h * 0.42, rot: 0.12, align: 'right', col: '#d1d5db' },
      { x: w * 0.46, y: 86, rot: -0.05, align: 'center', col: '#cbd5e1' },
      { x: 84, y: h - 128, rot: 0.07, align: 'left', col: '#e2e8f0' },
      { x: w - 92, y: h - 138, rot: -0.11, align: 'right', col: '#cbd5e1' },
      { x: w * 0.58, y: h * 0.64, rot: 0.06, align: 'center', col: '#d1d5db' }
    ];
    const s = spots[hVal % spots.length];
    drawEmbeddedFlag(ctx, spec.flag, s.x, s.y, {
      align: s.align, rot: s.rot, color: s.col, alpha: 0.21, tinyFont: '9px ui-monospace, Consolas, monospace', uvMode: uv
    });
  }

  function drawPhotoOverlay(ctx, w, h, spec, uv) {
    const t = spec && spec.template;
    if (t === 'cctv_night') {
      /* Authentic CCTV scanlines + green OSD HUD + camouflaged flag */
      ctx.fillStyle = 'rgba(0,0,0,.18)';
      for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1.5);
      ctx.fillStyle = 'rgba(0,0,0,.48)'; ctx.fillRect(0, 0, w, 88); ctx.fillRect(0, h - 54, w, 54);
      ctx.fillStyle = '#9dffbe'; ctx.font = 'bold 20px ui-monospace, Consolas, monospace'; ctx.textAlign = 'left';
      ctx.fillText('● REC   ' + (spec.camLabel || 'CAM-04 · HALLWAY'), 26, 38);
      ctx.font = '15px ui-monospace, Consolas, monospace';
      ctx.fillText(spec.exifDate || '2026-09-12 02:14:33', 26, 66);
      ctx.fillStyle = 'rgba(175,255,205,.88)'; ctx.font = '14px ui-monospace, monospace';
      ctx.fillText(spec.caption || 'MOTION TRIGGER · IR NIGHT VISION', 26, h - 22);
      drawHiddenPhotoFlag(ctx, w, h, spec, uv);
      return;
    }
    if (t === 'desk_afterhours' && spec.note) {
      /* Sticky note pasted onto the photo corner with password clue; flag camouflaged elsewhere on photo */
      ctx.save();
      ctx.translate(w - 265, h - 210); ctx.rotate(-0.045);
      ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 16;
      ctx.fillStyle = '#fef08a'; ctx.fillRect(0, 0, 236, 152);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#1e293b'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'left';
      ctx.fillText('REMINDER (SHRED!)', 14, 26);
      ctx.font = '12.5px ui-monospace, monospace';
      const lns = wrapLines(ctx, spec.note, 208);
      lns.slice(0, 4).forEach((ln, i) => ctx.fillText(ln, 14, 52 + i * 20));
      ctx.restore();
      ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(0, h - 42, w - 280, 42);
      ctx.fillStyle = '#e2e8f0'; ctx.font = '13px ui-monospace, monospace'; ctx.textAlign = 'left';
      ctx.fillText((spec.caption || 'Desk photo') + ' · ' + (spec.exifDate || ''), 18, h - 16);
      drawHiddenPhotoFlag(ctx, w, h, spec, uv);
      return;
    }
    /* Standard candid photograph overlay: bottom caption bar + flag camouflaged inside the photo itself */
    const bar = ctx.createLinearGradient(0, h - 84, 0, h);
    bar.addColorStop(0, 'rgba(0,0,0,0)'); bar.addColorStop(1, 'rgba(0,0,0,0.72)');
    ctx.fillStyle = bar; ctx.fillRect(0, h - 84, w, 84);
    ctx.fillStyle = 'rgba(255,244,214,.92)'; ctx.font = 'bold 14.5px ui-monospace, Consolas, monospace'; ctx.textAlign = 'left';
    ctx.fillText((spec.caption || spec.filename || 'Candid Photo'), 24, h - 24);
    ctx.fillStyle = 'rgba(255,255,255,.68)'; ctx.font = '12px ui-monospace, monospace';
    ctx.fillText((spec.exifDate || '') + (spec.gps ? '  ·  📍 ' + spec.gps : ''), 24, h - 46);
    drawHiddenPhotoFlag(ctx, w, h, spec, uv);
  }

  async function checkAppArtModel() {
    if (typeof fetch !== 'function') return false;
    try {
      const r = await fetch('/api/art/status', { cache: 'no-store' });
      const d = await r.json().catch(() => ({}));
      artModelReady = !!(d && d.sd);
      return artModelReady;
    } catch (e) { artModelReady = false; return false; }
  }

  async function renderWithAppModel(spec) {
    if (!spec) return null;
    const key = String(spec.id || spec.path) + ':' + String(spec.seed || 0);
    if (aiPhotoCache.has(key)) return aiPhotoCache.get(key);
    const prompt = spec.aiPrompt || ('candid realistic smartphone photograph of ' + (spec.caption || spec.filename) + ', realistic lighting, natural film grain, no text or watermarks');
    const r = await fetch('/api/art/sd', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, neg: 'text, watermark, cartoon, anime, blurry, deformed', w: 768, h: 512, steps: 20, seed: (spec.seed || 1) % 2147483647 })
    });
    if (!r.ok) {
      const err = await r.json().catch(() => ({}));
      throw new Error((err && err.error) || 'App image model is not installed or busy.');
    }
    const blob = await r.blob();
    const url = URL.createObjectURL(blob);
    const img = await new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error('Could not decode generated image.'));
      im.src = url;
    });
    aiPhotoCache.set(key, img);
    return img;
  }

  function renderToCanvas(canvas, spec, opts) {
    const w = canvas.width = 960;
    const h = canvas.height = 640;
    const ctx = canvas.getContext('2d');
    const o = opts || {};
    const filter = o.filter || 'normal';
    const brightness = o.brightness != null ? Number(o.brightness) : 100;
    const contrast = o.contrast != null ? Number(o.contrast) : 100;
    const uv = filter === 'uv';
    const rand = mulberry32(hashStr(String((spec && spec.id) || '') + ':' + String((spec && spec.flag) || '')));

    const cacheKey = spec ? (String(spec.id || spec.path) + ':' + String(spec.seed || 0)) : '';
    const aiImg = cacheKey && aiPhotoCache.get(cacheKey);
    const permUrl = spec && spec.photoAsset && PHOTO_ASSETS[spec.photoAsset];
    const permImg = (!aiImg && permUrl) ? loadPhotoImage(permUrl, o.onAssetLoad) : null;

    if (aiImg) {
      drawCoverImage(ctx, aiImg, w, h);
      drawPhotoOverlay(ctx, w, h, spec, uv);
    } else if (permImg) {
      drawCoverImage(ctx, permImg, w, h);
      drawPhotoOverlay(ctx, w, h, spec, uv);
    } else {
      const fn = SCENES[spec && spec.template] || SCENES.rooftop_night;
      fn(ctx, w, h, spec || {}, rand, uv);
    }

    /* Apply interactive Brightness / Contrast / Channel / Edge / Invert / UV pixel forensics */
    if (filter === 'uv') {
      ctx.save();
      ctx.globalCompositeOperation = 'color';
      ctx.fillStyle = '#3b0764';
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(8, 2, 24, 0.42)';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
      if (aiImg || permImg) {
        drawHiddenPhotoFlag(ctx, w, h, spec, true);
      } else {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = 'rgba(10, 40, 60, 0.18)';
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }
    } else if (filter === 'contrast' || filter === 'invert' || filter === 'red' || filter === 'green' || filter === 'blue' || filter === 'edges' || brightness !== 100 || contrast !== 100) {
      try {
        const imgData = ctx.getImageData(0, 0, w, h);
        const d = imgData.data;
        const bOff = (brightness - 100) * 2.1;
        const cEff = filter === 'contrast' ? Math.max(contrast, 220) : contrast;
        const cFac = (259 * ((cEff - 100) * 1.45 + 255)) / (255 * (259 - (cEff - 100) * 1.45));
        const clamp = v => v < 0 ? 0 : v > 255 ? 255 : v;

        if (filter === 'edges') {
          const src = new Uint8ClampedArray(d);
          for (let y = 1; y < h - 1; y++) {
            for (let x = 1; x < w - 1; x++) {
              const i = (y * w + x) * 4;
              const l = (src[i - 4] + src[i - 3] + src[i - 2]) / 3;
              const r = (src[i + 4] + src[i + 5] + src[i + 6]) / 3;
              const u = (src[i - w * 4] + src[i - w * 4 + 1] + src[i - w * 4 + 2]) / 3;
              const dn = (src[i + w * 4] + src[i + w * 4 + 1] + src[i + w * 4 + 2]) / 3;
              const mag = clamp(Math.sqrt((r - l) * (r - l) + (dn - u) * (dn - u)) * 3.8);
              d[i] = mag * 0.35; d[i + 1] = mag; d[i + 2] = mag * 0.9; d[i + 3] = 255;
            }
          }
        } else {
          for (let i = 0; i < d.length; i += 4) {
            let r = clamp(cFac * (d[i] - 128) + 128 + bOff);
            let g = clamp(cFac * (d[i + 1] - 128) + 128 + bOff);
            let b = clamp(cFac * (d[i + 2] - 128) + 128 + bOff);
            if (filter === 'invert') { r = 255 - r; g = 255 - g; b = 255 - b; }
            else if (filter === 'red') { g = r * 0.12; b = r * 0.12; }
            else if (filter === 'green') { r = g * 0.12; b = g * 0.12; }
            else if (filter === 'blue') { r = b * 0.12; g = b * 0.12; }
            d[i] = r; d[i + 1] = g; d[i + 2] = b;
          }
        }
        ctx.putImageData(imgData, 0, 0);
      } catch (e) {
        /* Fallback when canvas is tainted or headless */
        if (filter === 'invert') {
          ctx.save(); ctx.globalCompositeOperation = 'difference'; ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h); ctx.restore();
        }
      }
    }
    return canvas;
  }

  function renderDataUrl(spec, opts) {
    if (typeof document === 'undefined' || !document.createElement) return '';
    const c = document.createElement('canvas');
    renderToCanvas(c, spec, opts);
    try { return c.toDataURL('image/png'); } catch (e) { return ''; }
  }

  /* Realistic binary/EXIF marker text stored inside the virtual filesystem for strings/exiftool/file/cat */
  function fileTextFor(spec) {
    const s = spec || {};
    return [
      '[SANDBOX PHOTOGRAPH — run `open ' + (s.path || s.filename || 'photo.jpg') + '` to view full image]',
      'File:         ' + (s.filename || 'IMG_0001.jpg'),
      'Format:       JPEG / PNG 960x640 (sRGB)',
      'Camera:       ' + (s.camera || 'iPhone 16 Pro · 24mm f/1.78'),
      'Captured:     ' + (s.exifDate || '2026-08-20 22:14:09'),
      'GPS:          ' + (s.gps || '40.7614° N, 73.9776° W'),
      'Caption:      ' + (s.caption || ''),
      'EXIF Comment: ' + (s.exifComment || 'Visual watermark present — open image to inspect hidden flag.'),
      s.clue ? ('Forensic Note: ' + s.clue) : ''
    ].filter(Boolean).join('\n');
  }

  /* ------------------------------------------------------------------ Floating Forensics Photo Lightbox */
  let viewerEl = null;

  function closeViewer() {
    if (viewerEl && viewerEl.parentNode) viewerEl.parentNode.removeChild(viewerEl);
    viewerEl = null;
  }

  function openViewer(spec, allMedia, opts) {
    if (typeof document === 'undefined' || !document.body || !spec) return false;
    closeViewer();
    const list = Array.isArray(allMedia) && allMedia.length ? allMedia : [spec];
    let idx = Math.max(0, list.findIndex(m => m.path === spec.path || m.id === spec.id));
    let filter = 'normal';
    let zoom = 1;
    let brightness = 100;
    let contrast = 100;
    let loupeOn = false;
    const o = opts || {};
    const store = typeof window !== 'undefined' ? window.MoundSandboxStore : null;
    const hasUV = () => !!(store && store.owns && store.owns('uv_lens'));

    const wrap = document.createElement('div');
    wrap.className = 'ms-viewer-backdrop';
    wrap.innerHTML =
      '<div class="ms-viewer" role="dialog" aria-label="Sandbox Photo Viewer">' +
        '<div class="ms-viewer-head">' +
          '<b data-v="title"></b>' +
          (list.length > 1 ? '<span class="ms-viewer-count" data-v="count"></span>' : '') +
          '<span style="flex:1"></span>' +
          (list.length > 1 ? '<button type="button" class="ib" data-act="prev" title="Previous photo">◀ Prev</button><button type="button" class="ib" data-act="next" title="Next photo">Next ▶</button>' : '') +
          '<button type="button" class="ib" data-act="loupe" title="Toggle 3x Magnifying Loupe Lens (hover over photo to inspect tiny camouflaged flags)">🔍 Loupe</button>' +
          '<button type="button" class="ib" data-act="zout" title="Zoom out">−</button>' +
          '<button type="button" class="ib" data-act="zin" title="Zoom in">＋</button>' +
          '<button type="button" class="ib" data-act="reset" title="Reset filters, sliders & zoom">↺ Reset</button>' +
          '<button type="button" class="ib" data-act="close" title="Close (Esc)">✕</button>' +
        '</div>' +
        '<div class="ms-viewer-tools">' +
          '<button type="button" class="ib" data-flt="normal">Normal</button>' +
          '<button type="button" class="ib" data-flt="contrast" title="High-contrast boost to pull faint text out of shadows">◐ Boost</button>' +
          '<button type="button" class="ib" data-flt="edges" title="Edge detection filter — outlines hidden text & watermarks">📐 Edges</button>' +
          '<button type="button" class="ib" data-flt="invert" title="Negative color invert">🌗 Invert</button>' +
          '<button type="button" class="ib" data-flt="red" title="Isolate Red channel">🔴 R</button>' +
          '<button type="button" class="ib" data-flt="green" title="Isolate Green channel">🟢 G</button>' +
          '<button type="button" class="ib" data-flt="blue" title="Isolate Blue channel">🔵 B</button>' +
          '<button type="button" class="ib" data-flt="uv" title="UV Blacklight Phosphor Scanner (unlock on The Hidden Wiki Flag Bazaar for 2 pts)">🟣 UV</button>' +
          '<label class="ms-slider-lbl" title="Adjust photo brightness">☀️<input type="range" min="40" max="200" value="100" data-v="bright"></label>' +
          '<label class="ms-slider-lbl" title="Adjust photo contrast">◐<input type="range" min="40" max="250" value="100" data-v="cont"></label>' +
          '<button type="button" class="ib" data-act="aimodel" title="Render a bespoke AI photo using Moundshroud\'s built-in local image model">✨ AI Photo</button>' +
          '<span style="flex:1"></span>' +
          '<form class="ms-viewer-flagform" data-v="flagform">' +
            '<input type="text" data-v="flagin" placeholder="Spotted FLAG{...}? Submit (+1 pt)" autocomplete="off" spellcheck="false">' +
            '<button type="submit" class="ib">🚩 Submit</button>' +
          '</form>' +
        '</div>' +
        '<div class="ms-viewer-body">' +
          '<div class="ms-viewer-stage" data-v="stage"><canvas data-v="canvas"></canvas><canvas class="ms-loupe" data-v="loupe" width="160" height="160" hidden></canvas></div>' +
          '<aside class="ms-viewer-meta" data-v="meta"></aside>' +
        '</div>' +
        '<div class="ms-viewer-status" data-v="status"></div>' +
      '</div>';

    const q = k => wrap.querySelector('[data-v="' + k + '"]');
    const paint = () => {
      const cur = list[idx] || spec;
      const tEl = q('title'); if (tEl) tEl.textContent = '📸 ' + (cur.path || cur.filename || 'photo.jpg');
      const cEl = q('count'); if (cEl) cEl.textContent = (idx + 1) + ' / ' + list.length;
      const cv = q('canvas');
      if (cv && typeof cv.getContext === 'function') {
        renderToCanvas(cv, cur, { filter, brightness, contrast, onAssetLoad: () => { if (viewerEl === wrap && list[idx] === cur) paint(); } });
        if (cv.style) cv.style.transform = 'scale(' + zoom.toFixed(2) + ')';
      }
      wrap.querySelectorAll('[data-flt]').forEach(btn => {
        btn.classList.toggle('on', btn.dataset.flt === filter);
      });
      const loupeBtn = wrap.querySelector('[data-act="loupe"]');
      if (loupeBtn) loupeBtn.classList.toggle('on', loupeOn);
      const mEl = q('meta');
      if (mEl) mEl.innerHTML =
        '<h4>EXIF &amp; Forensics</h4>' +
        '<dl>' +
          '<dt>File</dt><dd>' + esc(cur.filename || cur.path) + '</dd>' +
          '<dt>Captured</dt><dd>' + esc(cur.exifDate || 'Unknown') + '</dd>' +
          '<dt>Camera</dt><dd>' + esc(cur.camera || 'iPhone 16 Pro') + '</dd>' +
          '<dt>GPS</dt><dd>' + esc(cur.gps || 'Stripped') + '</dd>' +
          '<dt>Caption</dt><dd>' + esc(cur.caption || '—') + '</dd>' +
          (cur.clue ? '<dt>Lead</dt><dd>' + esc(cur.clue) + '</dd>' : '') +
        '</dl>' +
        '<p class="small mute" style="margin-top:10px">Forensics Tip: Use <b>🔍 Loupe</b>, <b>◐ Boost</b>, <b>📐 Edges</b>, <b>RGB channels</b>, or the <b>☀️/◐ sliders</b> to pull camouflaged <code>FLAG{...}</code> codes out of shadows &amp; fine print! Unlock <b>🟣 UV</b> on The Hidden Wiki (2 pts) for phosphor glow.</p>';
    };

    const brEl = q('bright'), ctEl = q('cont');
    if (brEl) brEl.addEventListener('input', () => { brightness = Number(brEl.value) || 100; paint(); });
    if (ctEl) ctEl.addEventListener('input', () => { contrast = Number(ctEl.value) || 100; paint(); });

    const stageEl = q('stage'), cvEl = q('canvas'), lpEl = q('loupe');
    if (stageEl && cvEl && lpEl && typeof lpEl.getContext === 'function') {
      const updateLoupe = e => {
        if (!loupeOn) { lpEl.hidden = true; return; }
        const r = cvEl.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) { lpEl.hidden = true; return; }
        const sr = stageEl.getBoundingClientRect();
        const fx = (e.clientX - r.left) / r.width;
        const fy = (e.clientY - r.top) / r.height;
        const sx = Math.max(0, Math.min(cvEl.width - 54, fx * cvEl.width - 27));
        const sy = Math.max(0, Math.min(cvEl.height - 54, fy * cvEl.height - 27));
        const lctx = lpEl.getContext('2d');
        lctx.clearRect(0, 0, 160, 160);
        lctx.save();
        lctx.filter = 'contrast(185%) brightness(115%)';
        lctx.drawImage(cvEl, sx, sy, 54, 54, 0, 0, 160, 160);
        lctx.restore();
        /* subtle crosshair inside loupe */
        lctx.strokeStyle = 'rgba(103,232,249,0.55)'; lctx.lineWidth = 1;
        lctx.beginPath(); lctx.moveTo(80, 68); lctx.lineTo(80, 92); lctx.moveTo(68, 80); lctx.lineTo(92, 80); lctx.stroke();
        lpEl.style.left = (e.clientX - sr.left + 16) + 'px';
        lpEl.style.top = (e.clientY - sr.top - 80) + 'px';
        lpEl.hidden = false;
      };
      stageEl.addEventListener('mousemove', updateLoupe);
      stageEl.addEventListener('mouseleave', () => { lpEl.hidden = true; });
    }

    wrap.addEventListener('click', e => {
      if (e.target === wrap) { closeViewer(); return; }
      const act = e.target.closest && e.target.closest('[data-act]');
      if (act) {
        const a = act.dataset.act;
        if (a === 'close') closeViewer();
        else if (a === 'prev') { idx = (idx - 1 + list.length) % list.length; zoom = 1; paint(); }
        else if (a === 'next') { idx = (idx + 1) % list.length; zoom = 1; paint(); }
        else if (a === 'zin') { zoom = Math.min(3.2, zoom + 0.4); paint(); }
        else if (a === 'zout') { zoom = Math.max(0.7, zoom - 0.35); paint(); }
        else if (a === 'loupe') {
          loupeOn = !loupeOn;
          if (!loupeOn && lpEl) lpEl.hidden = true;
          const stEl = q('status');
          if (stEl) stEl.textContent = loupeOn ? '🔍 3× Forensics Loupe ON — hover over the photo to magnify & boost contrast!' : 'Loupe OFF.';
          paint();
        }
        else if (a === 'reset') {
          filter = 'normal'; zoom = 1; brightness = 100; contrast = 100; loupeOn = false;
          if (brEl) brEl.value = '100';
          if (ctEl) ctEl.value = '100';
          if (lpEl) lpEl.hidden = true;
          const stEl = q('status'); if (stEl) stEl.textContent = 'Filters & zoom reset.';
          paint();
        }
        else if (a === 'aimodel') {
          const cur = list[idx] || spec;
          const stEl = q('status');
          if (stEl) stEl.textContent = '✨ Checking Moundshroud local image model (/api/art/sd)…';
          checkAppArtModel().then(ready => {
            if (!ready) {
              if (stEl) stEl.textContent = 'ℹ️ No local image model installed (install one in Settings → Local Models to render bespoke AI photos; showing permanent high-res photo).';
              return;
            }
            if (stEl) stEl.textContent = '✨ Rendering bespoke AI photo with Moundshroud\'s built-in image model…';
            return renderWithAppModel(cur).then(() => {
              if (viewerEl === wrap) {
                if (stEl) stEl.textContent = '✨ Rendered with Moundshroud\'s built-in local image model (camouflaged flag composited!).';
                paint();
              }
            });
          }).catch(err => {
            if (viewerEl === wrap && stEl) stEl.textContent = 'App image model note: ' + String(err && err.message || err);
          });
        }
        return;
      }
      const flt = e.target.closest && e.target.closest('[data-flt]');
      if (flt) {
        const f = flt.dataset.flt;
        if (f === 'uv' && !hasUV()) {
          const stEl = q('status');
          if (stEl) stEl.textContent = '🔒 🟣 UV Blacklight unlocks for 2 Flag Points on The Hidden Wiki → Flag Bazaar (`shop`)! All other tools (🔍 Loupe, ◐ Boost, 📐 Edges, RGB, Invert & sliders) are free right now.';
          return;
        }
        filter = f;
        const stEl = q('status'); if (stEl) stEl.textContent = 'Forensics filter: ' + f.toUpperCase();
        paint();
      }
    });

    const flagForm = q('flagform');
    if (flagForm) flagForm.addEventListener('submit', e => {
      e.preventDefault();
      const fin = q('flagin');
      const code = fin ? fin.value.trim() : '';
      if (!code) return;
      if (typeof o.onSubmitFlag === 'function') {
        const res = o.onSubmitFlag(code);
        const stEl = q('status'); if (stEl) stEl.textContent = (res && res.message) || 'Checked.';
        if (res && res.ok && fin) fin.value = '';
      }
    });

    const onKey = e => {
      if (!viewerEl) { document.removeEventListener('keydown', onKey, true); return; }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeViewer(); document.removeEventListener('keydown', onKey, true); }
      else if (e.key === 'ArrowRight' && document.activeElement !== q('flagin')) { idx = (idx + 1) % list.length; zoom = 1; paint(); }
      else if (e.key === 'ArrowLeft' && document.activeElement !== q('flagin')) { idx = (idx - 1 + list.length) % list.length; zoom = 1; paint(); }
    };
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(wrap);
    viewerEl = wrap;
    paint();
    return true;
  }

  function openGallery(allMedia, opts) {
    if (typeof document === 'undefined' || !document.body) return false;
    closeViewer();
    const list = Array.isArray(allMedia) ? allMedia : [];
    const wrap = document.createElement('div');
    wrap.className = 'ms-viewer-backdrop';
    wrap.innerHTML =
      '<div class="ms-viewer ms-gallery" role="dialog" aria-label="Sandbox Photo Contact Sheet">' +
        '<div class="ms-viewer-head">' +
          '<b>📸 Photo Contact Sheet (' + list.length + ' photos)</b>' +
          '<span style="flex:1"></span>' +
          '<button type="button" class="ib" data-act="close">✕ Close</button>' +
        '</div>' +
        '<div class="ms-gallery-grid" data-g="grid"></div>' +
      '</div>';
    const grid = wrap.querySelector('[data-g="grid"]');
    list.forEach((m, i) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'ms-gallery-card';
      const url = renderDataUrl(m, { filter: 'normal' });
      card.innerHTML = '<img src="' + url + '" alt="' + esc(m.filename) + '"><span><b>' + esc(m.filename) + '</b><small>' + esc(m.caption || m.path) + '</small></span>';
      card.onclick = () => openViewer(m, list, opts);
      grid.appendChild(card);
    });
    wrap.addEventListener('click', e => {
      if (e.target === wrap || (e.target.closest && e.target.closest('[data-act="close"]'))) closeViewer();
    });
    document.body.appendChild(wrap);
    viewerEl = wrap;
    return true;
  }

  const api = {
    SCENES: Object.keys(SCENES),
    PHOTO_ASSETS: Object.assign({}, PHOTO_ASSETS),
    checkAppArtModel,
    renderWithAppModel,
    renderToCanvas,
    renderDataUrl,
    fileTextFor,
    openViewer,
    openGallery,
    closeViewer
  };

  if (typeof window !== 'undefined') window.MoundSandboxMedia = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
