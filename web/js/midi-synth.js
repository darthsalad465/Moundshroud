// Real instruments for MIDI playback: FluidSynth (web/vendor/fluidsynth, WebAssembly, LGPL 2.1) running in an AudioWorklet
// with S. Christian Collins's GeneralUser GS SoundFont v2.0.3 (web/data/soundfont, free to use and share; sampled piano,
// strings, winds, brass, voices, organ, guitars and percussion). It is an uncompressed .sf2, so it loads in a fraction
// // of a second (a compressed .sf3 had to be decoded first, which took over 7 seconds). A MIDI file is played exactly as
// written: every channel's own instrument, how hard each note is struck, the sustain pedal, volume and pan changes, tempo
// changes and pitch bends, with a concert-hall reverb. Each piece is brought to the same listening level (see level()).
// Used by the Sheet music shelf and Studio > Composer. Everything is on this PC; nothing is fetched from the internet.
(() => {
  const V = '/web/vendor/fluidsynth/', SF = '/web/data/soundfont/GeneralUser-GS.sf2';
  let ctx = null, synth = null, sfont = 0, ready = null, master = null, auto = null, sfBytes = null, cur = null, playToken = 0;
  const SETTINGS = { polyphony: 512, reverbActive: true, reverbRoomSize: .62, reverbDamp: .35, reverbWidth: .9, reverbLevel: .5, chorusActive: false, initialGain: .55, midiBankSelect: 'gs' };

  const script = src => new Promise((ok, no) => { if (window.JSSynth) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Could not load ' + src)); document.head.appendChild(s); });

  /* the first call loads the engine and the SoundFont (a few seconds); later calls return at once */
  function init(onStatus) {
    if (ready) return ready;
    ready = (async () => {
      const t0 = performance.now(); const say = m => { try { onStatus && onStatus(m); } catch (e) { } };
      if (!window.AudioWorkletNode) throw new Error('This browser has no AudioWorklet.');
      say('Loading the instruments…');
      ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback', sampleRate: 48000 });
      const sfP = fetch(SF).then(r => { if (!r.ok) throw new Error('The SoundFont is missing (HTTP ' + r.status + ').'); return r.arrayBuffer(); });
      await ctx.audioWorklet.addModule(V + 'libfluidsynth-2.4.6.js');
      await ctx.audioWorklet.addModule(V + 'js-synthesizer.worklet.min.js');
      await ctx.audioWorklet.addModule('/web/js/midi-synth-quiet.js');
      await script(V + 'js-synthesizer.min.js');
      synth = new JSSynth.AudioWorkletNodeSynthesizer();
      /* a warm, roomy hall; gentle chorus off (it smears orchestral strings); enough voices for a full orchestra with pedal */
      synth.init(ctx.sampleRate, SETTINGS);
      const node = synth.createAudioNode(ctx, { outputChannelCount: [2] });
      /* synth -> the piece's level -> a soft limiter so a loud tutti never clips -> the listener's volume */
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -8; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = .004; comp.release.value = .3;
      auto = ctx.createGain(); master = ctx.createGain(); master.gain.value = +ls.get('msyn_vol', '1') || 1;
      node.connect(auto); auto.connect(comp); comp.connect(master); master.connect(ctx.destination);
      sfBytes = await sfP;
      sfont = await synth.loadSFont(sfBytes.slice(0));
      say('');
      return { ms: Math.round(performance.now() - t0) };
    })().catch(e => { ready = null; throw e; });
    return ready;
  }

  /* ---------------------------------------------------------------- instruments named in the score
     Many files put every staff on the default piano (program 0) and only name the instrument ("Violin I", "Flauto",
     "Soprano"). Those program numbers are rewritten to the instrument the name says, so a string quartet sounds like one. */
  const NAMED = [
    [/\b(piccolo|ottavino)\b/i, 72], [/\b(flute|flauto|flöte|flote|fl\.)\b|flute/i, 73], [/\b(oboe|hautbois|oboi)\b/i, 68], [/\b(english horn|cor anglais|corno inglese)\b/i, 69],
    [/\b(clarinet|clarinetto|klarinette|clarinette|cl\.)\b/i, 71], [/\b(bassoon|fagott|fagotto|basson|bsn)\b/i, 70], [/\b(sax|saxophone)\b/i, 65], [/\b(recorder|blockflöte|flauto dolce)\b/i, 74],
    [/\b(horn|corno|cor|hörner|horns|corni)\b/i, 60], [/\b(trumpet|tromba|trompete|trompette|clarino)\b/i, 56], [/\b(trombone|posaune|tromboni)\b/i, 57], [/\b(tuba)\b/i, 58],
    [/\b(timpani|timpano|pauken|timbales)\b/i, 47], [/\b(harp|arpa|harfe|harpe)\b/i, 46], [/\b(celesta)\b/i, 8], [/\b(glockenspiel)\b/i, 9], [/\b(marimba)\b/i, 12], [/\b(xylophone)\b/i, 13],
    [/\b(violino|violin|violine|violon|geige|vl\.|vln)\b/i, 40], [/\b(viola|bratsche|alto viola|vla)\b/i, 41], [/\b(cello|violoncello|vc\.|vlc)\b/i, 42], [/\b(contrabass|double bass|kontrabass|contrabbasso|violone)\b/i, 43], [/\b(basso|continuo|bc)\b/i, 42],
    [/\b(strings|streicher|archi)\b/i, 48], [/\b(organ|orgel|organo|orgue|pedal)\b/i, 19], [/\b(harpsichord|cembalo|clavecin|clavicembalo)\b/i, 6], [/\b(clavichord)\b/i, 7],
    [/\b(lute|laute|liuto|theorbo|vihuela)\b/i, 24], [/\b(guitar|gitarre|guitarra|chitarra)\b/i, 24], [/\b(mandolin)\b/i, 25], [/\b(banjo)\b/i, 105],
    [/\b(soprano|sopran|alto|alt|contralto|mezzo|tenor|tenore|baritone|bass voice|bass\b.*voice|choir|chorus|coro|chor|voice|vox|cantus|altus|bassus|satb)\b/i, 52]];
  const KEYBOARD = /\b(piano|klavier|pianoforte|fortepiano|keyboard|cembalo|harpsichord|organ|orgel)\b/i;
  /* name -> program, or -1 when the name says nothing */
  function programOfName(name, strings) { const n = String(name || ''); if (strings && /^\s*alto\b/i.test(n)) return 41; if (!n || KEYBOARD.test(n) && !/\b(organ|orgel|harpsichord|cembalo)\b/i.test(n)) return -1; for (const [re, p] of NAMED) if (re.test(n)) return p; return -1; }

  /* read the tracks of a MIDI file: names, channels used, and where program changes are */
  function scan(buf) {
    const d = new Uint8Array(buf); let i = 0; const u32 = () => ((d[i++] << 24) | (d[i++] << 16) | (d[i++] << 8) | d[i++]) >>> 0, u16 = () => (d[i++] << 8) | d[i++];
    if (d.length < 14 || String.fromCharCode(d[0], d[1], d[2], d[3]) !== 'MThd') throw new Error('Not a MIDI file.');
    i = 4; const hl = u32(), fmt = u16(), nt = u16(), div = u16(); i = 8 + hl; const tracks = [];
    for (let t = 0; t < nt && i + 8 <= d.length; t++) {
      const tagAt = i, tag = String.fromCharCode(d[i], d[i + 1], d[i + 2], d[i + 3]); i += 4; const len = u32(), start = i, end = Math.min(d.length, i + len);
      const tr = { tagAt, start, end, name: '', chans: new Set(), progs: [] }; tracks.push(tr);
      if (tag !== 'MTrk') { i = end; continue; }
      let run = 0;
      const vl = () => { let v = 0, b; do { b = d[i++]; v = (v << 7) | (b & 127); } while (b & 128 && i < end); return v; };
      while (i < end) {
        vl(); let st = d[i]; if (st & 128) { i++; if (st < 0xf0) run = st; } else st = run; if (!st) break;
        if (st === 0xff) { const ty = d[i++], ln = vl(); if ((ty === 3 || ty === 4) && !tr.name) { let s = ''; for (let k = 0; k < ln; k++) s += String.fromCharCode(d[i + k]); tr.name = s.replace(/[\x00-\x1f]/g, '').trim(); } i += ln; continue; }
        if (st === 0xf0 || st === 0xf7) { const n = vl(); i += n; continue; }
        const hi = st & 0xf0, ch = st & 15;
        if (hi === 0xc0) { tr.progs.push({ at: i, ch, p: d[i] }); i++; continue; }
        if (hi === 0xd0) { i++; continue; }
        if (hi === 0x90 && d[i + 1] > 0) tr.chans.add(ch);
        i += 2;
      }
      i = end;
    }
    return { d, fmt, div, tracks };
  }
  /* the file with named staves moved off the piano: program bytes changed in place, or a program change put at the start
     of a track that has none. Returns { buf, changed: [[track name, program]] } */
  function retarget(buf) {
    const s = scan(buf), out = s.d.slice(), inserts = [], changed = [];
    /* next to violins, "Alto" is the French and Italian name of the viola, not a singer */
    const strings = s.tracks.some(t => /\b(violin|violino|violon|violine)\b/i.test(t.name));
    for (const tr of s.tracks) {
      /* one named staff on one channel; a single-track file names the whole piece, not an instrument */
      if (tr.chans.size !== 1 || tr.chans.has(9) || s.tracks.length < 2) continue;
      const want = programOfName(tr.name, strings); if (want < 0) continue;
      const pianoish = !tr.progs.length || tr.progs.every(p => p.p <= 1);
      if (!pianoish) continue;
      if (tr.progs.length) tr.progs.forEach(p => { out[p.at] = want; });
      else [...tr.chans].forEach(ch => inserts.push({ tr, bytes: [0, 0xc0 | ch, want] }));
      changed.push([tr.name, want]);
    }
    if (!inserts.length) return { buf: out.buffer, changed };
    /* rebuild with the new events at tick 0 of their tracks (delta 0, so every later delta is unchanged) */
    const parts = []; let last = 0;
    for (const tr of s.tracks) {
      const add = inserts.filter(x => x.tr === tr).flatMap(x => x.bytes); if (!add.length) continue;
      parts.push(out.subarray(last, tr.tagAt + 4));
      const len = tr.end - tr.start + add.length; parts.push(new Uint8Array([(len >>> 24) & 255, (len >>> 16) & 255, (len >>> 8) & 255, len & 255]), new Uint8Array(add));
      last = tr.start;
    }
    parts.push(out.subarray(last));
    const total = parts.reduce((a, p) => a + p.length, 0), res = new Uint8Array(total); let o = 0; parts.forEach(p => { res.set(p, o); o += p.length; });
    return { buf: res.buffer, changed };
  }

  /* how loud a file is written: every note's level in dB as FluidSynth hears it (velocity, channel volume CC7 and expression
     CC11 each count as 40·log10(x/127)), and the level three quarters of the notes stay under. A soft nocturne and a
     tutti concerto differ by about 30 dB; the player evens that out so every piece starts at a comfortable volume. */
  function loudness(buf) {
    const d = new Uint8Array(buf); let i = 0; const u32 = () => ((d[i++] << 24) | (d[i++] << 16) | (d[i++] << 8) | d[i++]) >>> 0, u16 = () => (d[i++] << 8) | d[i++];
    if (d.length < 14) return null; i = 4; const hl = u32(); u16(); const nt = u16(); u16(); i = 8 + hl; const ev = [];
    for (let t = 0; t < nt && i + 8 <= d.length; t++) {
      i += 4; const len = u32(), end = Math.min(d.length, i + len); let run = 0, tick = 0;
      const vl = () => { let v = 0, b; do { b = d[i++]; v = (v << 7) | (b & 127); } while (b & 128 && i < end); return v; };
      while (i < end) {
        tick += vl(); let st = d[i]; if (st & 128) { i++; if (st < 0xf0) run = st; } else st = run; if (!st) break;
        if (st === 0xff) { i++; const n = vl(); i += n; continue; }
        if (st === 0xf0 || st === 0xf7) { const n = vl(); i += n; continue; }
        const hi = st & 0xf0, ch = st & 15; if (hi === 0xc0 || hi === 0xd0) { i++; continue; }
        const a = d[i++], b = d[i++];
        if (hi === 0x90 && b > 0) ev.push([tick, 0, ch, b]); else if (hi === 0xb0 && (a === 7 || a === 11)) ev.push([tick, a, ch, b]);
      }
      i = end;
    }
    ev.sort((x, y) => x[0] - y[0]);
    const vol = new Array(16).fill(100), ex = new Array(16).fill(127), dbs = [], L = x => 40 * Math.log10(Math.max(1, x) / 127);
    for (const e of ev) { if (e[1] === 7) vol[e[2]] = e[3]; else if (e[1] === 11) ex[e[2]] = e[3]; else dbs.push(L(e[3]) + L(vol[e[2]]) + L(ex[e[2]])); }
    if (!dbs.length) return null;
    dbs.sort((x, y) => x - y);
    return { notes: dbs.length, p75: dbs[Math.floor(dbs.length * .75)] };
  }
  /* ---------------------------------------------------------------- the listening level
     The first 15 seconds of a piece are rendered silently (an OfflineAudioContext with its own synthesizer, while the
     piece already plays), the level of its sounding parts is measured, and the piece is brought to TARGET dB with a
     one-second glide. The result is kept per piece, so the next time it starts at the right level straight away.
     Until then the note-level estimate from loudness() sets a first guess. */
  const TARGET = -18, GAINS = (() => { try { return new Map(Object.entries(JSON.parse(ls.get('msyn_gain', '{}')))); } catch (e) { return new Map(); } })();
  const keyOf = buf => { const d = new Uint8Array(buf); let h = d.length; for (let i = 0; i < d.length; i += Math.max(1, d.length >> 9)) h = (h * 31 + d[i]) >>> 0; return 'k' + h.toString(36); };
  const clampDb = x => Math.max(-9, Math.min(30, x));
  async function level(buf) {
    const SR = 24000, secs = 15, oc = new OfflineAudioContext(2, SR * secs, SR);
    await oc.audioWorklet.addModule(V + 'libfluidsynth-2.4.6.js'); await oc.audioWorklet.addModule(V + 'js-synthesizer.worklet.min.js'); await oc.audioWorklet.addModule('/web/js/midi-synth-quiet.js');
    const s = new JSSynth.AudioWorkletNodeSynthesizer(); s.init(SR, SETTINGS); s.createAudioNode(oc, { outputChannelCount: [2] }).connect(oc.destination);
    await s.loadSFont(sfBytes.slice(0)); await s.addSMFDataToPlayer(buf.slice(0)); await s.playPlayer();
    const ab = await oc.startRendering(); try { s.close(); } catch (e) { }
    const a = ab.getChannelData(0), b = ab.getChannelData(1), blk = SR / 10; let sum = 0, n = 0;
    for (let i = 0; i + blk <= a.length; i += blk) { let p = 0; for (let k = i; k < i + blk; k++) p += a[k] * a[k] + b[k] * b[k]; p /= blk * 2; if (p > 1e-6) { sum += p; n++; } }
    return n ? 10 * Math.log10(sum / n) : null;
  }
  function setAuto(db, glide) { if (!auto) return; const g = Math.pow(10, clampDb(db) / 20); if (glide) { auto.gain.cancelScheduledValues(ctx.currentTime); auto.gain.setTargetAtTime(g, ctx.currentTime, .35); } else auto.gain.value = g; }
  /* ---------------------------------------------------------------- the player */
  async function stop() {
    playToken++; const was = cur; cur = null;
    if (!synth) return;
    try { synth.stopPlayer(); } catch (e) { }
    try { synth.midiAllSoundsOff(); } catch (e) { }
    if (was && was.onEnd) { /* not an ending: only stop */ }
  }
  /* play a MIDI file from a tick; tempo is a multiplier of the file's own tempo. Returns a handle with tick(), total and stop() */
  async function play(buf, o = {}) {
    await stop(); const my = ++playToken;
    await init(o.onStatus);
    if (ctx.state === 'suspended') await ctx.resume();
    await synth.resetPlayer();
    if (my !== playToken) return null;
    await synth.addSMFDataToPlayer(buf.slice(0));
    const k = keyOf(buf), known = GAINS.get(k);
    if (known != null) setAuto(known, false);
    else {
      const est = loudness(buf); setAuto(est ? TARGET - (est.p75 - 20) : 0, false);
      level(buf).then(db => { if (db == null) return; const g = clampDb(TARGET - db); GAINS.set(k, Math.round(g * 10) / 10); if (GAINS.size > 600) GAINS.delete(GAINS.keys().next().value); try { ls.set('msyn_gain', JSON.stringify(Object.fromEntries(GAINS))); } catch (e) { } if (cur && cur.token === my) setAuto(g, true); }).catch(() => { });
    }
    synth.setPlayerTempo(0, Math.max(.25, Math.min(4, o.tempo || 1)));
    await synth.playPlayer();
    if (o.fromTick > 0) synth.seekPlayer(Math.round(o.fromTick));
    const total = await synth.retrievePlayerTotalTicks();
    if (my !== playToken) return null;
    const h = cur = { total, token: my, tick: () => synth.retrievePlayerCurrentTick(), playing: () => cur === h && synth.isPlayerPlaying(), stop };
    /* tell the caller when the piece has really finished (the player stops by itself at the end of the file) */
    (async () => { try { await synth.waitForPlayerStopped(); } catch (e) { } if (cur === h && my === playToken) { cur = null; if (o.onEnd) o.onEnd(); } })();
    return h;
  }
  const setTempo = m => { if (synth && cur) try { synth.setPlayerTempo(0, Math.max(.25, Math.min(4, m))); } catch (e) { } };
  const setVolume = v => { v = Math.max(0, Math.min(2, v)); ls.set('msyn_vol', String(v)); if (master) master.gain.value = v; };

  A.midiSynth = { init, play, stop, setTempo, setVolume, retarget, programOfName, loudness, level: buf => init().then(() => level(buf)), volume: () => +ls.get('msyn_vol', '1') || 1, isReady: () => !!synth && !!sfont, playing: () => !!cur };
})();
