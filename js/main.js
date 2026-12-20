'use strict';
/* Pasar Malam Rush 3D — OpenGame Game Jam #1 (Simulation & management)
   Original code & low-poly art built in-engine. Three.js (MIT, see lib/THREE-LICENSE.md).
   Same gameplay, scoring and economy as the 2D v1.2; the market is now a real-time
   3D night market: stalls, string lights, ferris wheel, queueing customers. */
import * as THREE from 'three';

const INGREDIENTS = [
  { id:'ayam',   name:'Chicken', icon:'🍗', color:0xf2c078 },
  { id:'daging', name:'Beef',    icon:'🥩', color:0xc65b4e },
  { id:'teh',    name:'Tea',     icon:'🍵', color:0x9a6b3f },
  { id:'kacang', name:'Peanut',  icon:'🥜', color:0xd9a05b },
  { id:'kecap',  name:'Kecap',   icon:'🫙', color:0x5b3a29 },
  { id:'kuah',   name:'Broth',   icon:'🍲', color:0xe8b04b },
  { id:'mi',     name:'Noodles', icon:'🍜', color:0xf5e0a8 },
  { id:'bawang', name:'Shallot', icon:'🧅', color:0xb98ac9 },
  { id:'es',     name:'Ice',     icon:'🧊', color:0xa8d8ea },
  { id:'pisang', name:'Banana',  icon:'🍌', color:0xf7d154, unlock:'pisang' },
  { id:'kopi',   name:'Coffee',  icon:'☕', color:0x6f4e37, unlock:'kopi' },
];
const ING = Object.fromEntries(INGREDIENTS.map(i => [i.id, i]));

const RECIPES = {
  sate:  { id:'sate',  name:'Sate Ayam', icon:'🍢', price:25, warm:true, steps:['ayam','kacang','kecap'] },
  bakso: { id:'bakso', name:'Bakso',     icon:'🍜', price:32, warm:true, steps:['daging','kuah','mi','bawang'] },
  esteh: { id:'esteh', name:'Es Teh',    icon:'🧋', price:12, steps:['teh','es'] },
  pisang:{ id:'pisang',name:'Pisang Goreng', icon:'🍌', price:22, warm:true, steps:['pisang','kacang','kecap'], unlock:'pisang' },
  kopi:  { id:'kopi',  name:'Es Kopi',   icon:'☕', price:16, steps:['kopi','es'], unlock:'kopi' },
  satesapi:{ id:'satesapi', name:'Sate Sapi', icon:'🥩', price:34, warm:true, steps:['daging','kacang','kecap'], unlock:'satesapi' },
  mie:   { id:'mie',   name:'Mie Goreng', icon:'🍝', price:36, warm:true, steps:['mi','bawang','kecap','daging'], unlock:'mie' },
};

const UPGRADES = [
  { id:'pisang',  icon:'🍌', name:'Pisang Goreng Menu',  max:1, costs:[120],
    desc:'Unlock banana fritters (22 coins). Customers will start ordering them!' },
  { id:'kopi',    icon:'☕', name:'Es Kopi Menu',        max:1, costs:[180],
    desc:'Unlock iced coffee (16 coins) — only 2 quick steps to make.' },
  { id:'lights',  icon:'🏮', name:'Extra String Lights', max:3, costs:[100, 160, 240],
    desc:'+15% customer patience per level. A cozier stall, a calmer queue.' },
  { id:'pricing', icon:'💰', name:'Premium Pricing',     max:3, costs:[140, 220, 320],
    desc:'+10% dish prices per level. Your stall is getting famous!' },
  { id:'grill',   icon:'🔥', name:'Turbo Grill',         max:2, costs:[130, 230],
    desc:'Wider golden PERFECT zone on the grill timing bar.' },
  { id:'tips',    icon:'🎁', name:'Tip Jar & Smile',     max:3, costs:[90, 150, 230],
    desc:'+25% tips per level. Friendly service pays.' },
  { id:'satesapi',icon:'🥩', name:'Sate Sapi Menu',      max:1, costs:[200],
    desc:'Unlock beef satay (34 coins) — premium skewers for rich customers!' },
  { id:'mie',     icon:'🍝', name:'Mie Goreng Menu',     max:1, costs:[260],
    desc:'Unlock fried noodles (36 coins) — 4 steps, big payout, crowd favourite.' },
];

const LOCATIONS = [
  { id:'kampung', name:'Lapangan Kampung', icon:'🌳', reqRep:0,
    targetMult:1.0, priceMult:1.0, spawnMult:1.0, patienceMult:1.0,
    mix:{ student:10, family:4, grandma:8 }, sky:0x241547, fog:0x2a1a5e, ground:0x3a2a4d, plaza:0x4a3566,
    canopy:[0xe4572e,0xf7ead7],
    blurb:'Cozy home turf. Students & families, relaxed pace.',
    effects:'Normal prices · normal target' },
  { id:'alun', name:'Alun-Alun Kota', icon:'🎡', reqRep:5,
    targetMult:1.25, priceMult:1.15, spawnMult:0.88, patienceMult:0.92,
    mix:{ worker:10, family:6, critic:4, tourist:8 }, sky:0x0d1b3e, fog:0x16305e, ground:0x2c3550, plaza:0x3a4666,
    canopy:[0x12808c,0xf7ead7],
    blurb:'City square under the big wheel. Busier, richer crowd.',
    effects:'Prices +15% · busier · target ×1.25' },
  { id:'dermaga', name:'Dermaga Pelabuhan', icon:'⚓', reqRep:12,
    targetMult:1.55, priceMult:1.30, spawnMult:0.78, patienceMult:0.85,
    mix:{ critic:10, worker:8, family:4, tourist:10, student:-12 }, sky:0x081226, fog:0x0e2140, ground:0x4a3826, plaza:0x5e4832,
    canopy:[0x274b8f,0xf7c948],
    blurb:'Harbour dock at dusk. Critics, sailors, serious money.',
    effects:'Prices +30% · fastest queue · target ×1.55' },
];
const GOLDEN_REP = 15;

const WEATHERS = {
  clear:   { id:'clear',   name:'Cerah',         icon:'🌙', spawnMult:1.0,  patienceMult:1.0,  tipMult:1.0,
             desc:'A clear night — normal crowd, normal prices.' },
  rain:    { id:'rain',    name:'Hujan',         icon:'🌧️', spawnMult:1.45, patienceMult:1.15, tipMult:1.5,
             desc:'Rain! Fewer customers, but warm dishes +50% and tips +50%.' },
  festive: { id:'festive', name:'Malam Festival',icon:'🎉', spawnMult:0.72, patienceMult:0.9,  tipMult:1.3,
             desc:'Festival night! Big excited crowd, prices +10%, tips +30%.' },
};
function rollWeather(current){
  const pool = current === 'rain'
    ? ['clear','clear','clear','festive','festive']
    : ['clear','clear','clear','clear','clear','rain','rain','rain','festive','festive','festive'];
  return pool[Math.floor(Math.random() * pool.length)];
}

const CUSTOMER_TYPES = {
  student: { name:'Student', patience:46, tip:3,  items:[1,1], weight:34, color:0x4e9af1, skin:0xf1c27d, hat:'cap' },
  worker:  { name:'Worker',  patience:34, tip:7,  items:[1,1], weight:30, color:0xf18c4e, skin:0xe0ac69, hat:'helmet' },
  family:  { name:'Family',  patience:62, tip:10, items:[2,2], weight:24, color:0x7bc96f, skin:0xffdbac, hat:'hijab' },
  critic:  { name:'Critic',  patience:50, tip:45, items:[1,1], weight:12, color:0x8e44ad, skin:0xf1c27d, hat:'glasses' },
  tourist: { name:'Tourist', patience:58, tip:26, items:[1,2], weight:10, color:0x14b8a6, skin:0xffdbac, hat:'tourist' },
  grandma: { name:'Grandma', patience:78, tip:6,  items:[1,1], weight:10, color:0xc65d8f, skin:0xe8b98a, hat:'bun' },
};
const PANTS = [0x33415e, 0x5e3344, 0x335e4a, 0x4a3a6e, 0x6e5233, 0x2e4a5e];

/* ---------------- audio: spatial stereo soundscape (v2.4, Chroma) ----------------
   Honest scope: browsers cannot emit true Dolby Atmos object audio from a
   web game, so this is a rich spatial-stereo mix instead — every sound is
   placed left/right by where it happens in the 3D market (StereoPanner),
   run through a generated-impulse reverb + compressor. All synthesized
   WebAudio, no audio files: a calm Sundanese suling (bamboo flute) lead
   over a thinned pelog-ish gamelan bed (sparse saron, rare bonang,
   kenong/kempul/gong colotomy, soft kendang — v2.4.1, 20 Dec: Yusron
   found the full interlocking gamelan overlapping, so density/volume
   were cut and the suling carries the melody), crowd murmur +
   chatter, grill sizzle, stereo rain, service-bell serve ding, angry NPC
   grumbles from their queue position. Nothing starts before the first
   user gesture (autoplay-safe): ensure() is only called from input handlers. */
class AudioFX {
  constructor(){
    this.ctx = null; this.muted = false; this.started = false;
    this.scene = { state:'title', weather:'clear', crowd:0, combo:0 };
    this.step = 0; this.nextStepTime = 0; this.timer = null;
    this.wantRain = false; this.rainNodes = []; this._sceneKey = '';
    // pelog-ish scale (cents from tonic) — evokes gamelan without samples
    this.scale = [0, 135, 270, 520, 670, 785, 950, 1200, 1335, 1470];
    this.tonic = 293.66; // D4
    // 32-step saron melody (scale degrees, -1 = rest)
    this.melody = [4,-1,3,2, 1,-1,2,3, 4,-1,5,4, 3,-1,2,-1,
                   4,-1,3,2, 1,-1,2,1, 0,-1,1,2, 3,-1,-1,-1];
    // suling Sunda lead: long breathy phrases over the 64-step cycle
    // (step -> [scale degree, length in eighth-note steps]); rests between
    // phrases are the point — calm, not busy. Octave above the saron.
    this.sulingLine = { 0:[4,7], 9:[3,4], 14:[2,3], 18:[1,6], 26:[2,4],
                        32:[4,7], 41:[5,4], 46:[4,3], 50:[3,5], 57:[2,3],
                        61:[1,3] };
    this._counts = { suling:0, saron:0, bonang:0 };
  }
  ensure(){
    if (!this.ctx){
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); }
      catch(e){ return; }
      this._buildGraph();
      this._startAmbience();
      this.nextStepTime = this.ctx.currentTime + 0.08;
      this.timer = setInterval(() => this._schedule(), 90);
      this.started = true;
      if (this.wantRain) this.startRain();
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) this.ctx.suspend();
        else if (!this.muted) this.ctx.resume();
      });
    }
    if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume();
  }
  _buildGraph(){
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.9;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 6; comp.attack.value = 0.004;
    comp.release.value = 0.24;
    this.master.connect(comp).connect(c.destination);
    const bus = v => { const g = c.createGain(); g.gain.value = v; g.connect(this.master); return g; };
    this.musicBus = bus(1.2); this.sfxBus = bus(0.95); this.ambBus = bus(1.05);
    // generated stereo impulse reverb (market-hall air)
    const len = Math.floor(c.sampleRate * 1.7);
    const ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++){
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++)
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    this.verb = c.createConvolver(); this.verb.buffer = ir;
    const wet = c.createGain(); wet.gain.value = 0.26;
    this.verb.connect(wet).connect(this.master);
    // shared 2s white-noise buffer
    const nlen = c.sampleRate * 2;
    this.noiseBuf = c.createBuffer(1, nlen, c.sampleRate);
    const nd = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < nlen; i++) nd[i] = Math.random() * 2 - 1;
  }
  setMuted(m){
    this.muted = m;
    if (this.ctx && this.master)
      this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.03);
  }
  _panFromX(x){ return Math.max(-0.85, Math.min(0.85, (x || 0) / 7)); }
  /* input node routed: pan -> bus, plus a reverb send */
  _out(pan, busName, verbSend){
    const c = this.ctx, g = c.createGain();
    const bus = busName === 'music' ? this.musicBus
              : busName === 'amb' ? this.ambBus : this.sfxBus;
    if (c.createStereoPanner){
      const p = c.createStereoPanner(); p.pan.value = pan || 0;
      g.connect(p).connect(bus);
    } else g.connect(bus);
    if (verbSend > 0){
      const s = c.createGain(); s.gain.value = verbSend;
      g.connect(s).connect(this.verb);
    }
    return g;
  }
  tone(freq, dur, type, vol, slideTo, opts){
    if (!this.ctx) return;
    opts = opts || {};
    const t = opts.when || this.ctx.currentTime;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.08, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this._out(opts.pan, opts.bus, opts.verb == null ? 0.10 : opts.verb));
    o.start(t); o.stop(t + dur + 0.05);
  }
  /* metallophone / bell: inharmonic partials, long shimmering decay */
  metal(freq, when, vol, pan, dur, busName){
    if (!this.ctx) return;
    const partials = [[1, 1], [2.76, 0.42], [5.40, 0.16], [8.93, 0.05]];
    for (const [mult, amp] of partials)
      this.tone(freq * mult, (dur || 1.1) / (1 + mult * 0.35), 'sine',
                vol * amp, null, { when, pan, bus:busName || 'music', verb:0.16 });
  }
  _freq(degree, octave){
    const d = this.scale[Math.max(0, Math.min(this.scale.length - 1, degree))];
    return this.tonic * Math.pow(2, d / 1200) * Math.pow(2, octave || 0);
  }
  gamelanNote(degree, when, vol, pan, octave){
    this.metal(this._freq(degree, octave), when, vol, pan, 0.75, 'music');
  }
  gong(when, vol, big){
    const f = big ? 73.4 : 110;
    this.tone(f, big ? 3.2 : 1.8, 'sine', vol, f * 0.985, { when, pan:0, bus:'music', verb:0.35 });
    this.metal(f * 2, when, vol * 0.35, 0, big ? 2.6 : 1.5, 'music');
    this.noiseBurst(0.25, vol * 0.25, 900, { when, pan:0, bus:'music' });
  }
  kendang(when, vol, pan, deep){
    this.tone(deep ? 118 : 196, 0.16, 'sine', vol, deep ? 62 : 118,
              { when, pan, bus:'music', verb:0.06 });
    this.noiseBurst(0.045, vol * 0.5, 2600, { when, pan, bus:'music' });
  }
  /* Sundanese suling: breathy bamboo flute. Sine fundamental + faint
     harmonics, breath noise through a bandpass, slide-in pitch (the
     suling's characteristic glide), vibrato that blooms late, gentle
     attack/release. Center-panned lead, generous reverb. */
  suling(degree, when, durSec, vol){
    if (!this.ctx) return;
    this._counts.suling++;
    const c = this.ctx, f = this._freq(degree, 1);
    const out = this._out(0.05, 'music', 0.34);
    const g = c.createGain();
    const atk = Math.min(0.14, durSec * 0.25), rel = Math.min(0.28, durSec * 0.35);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(vol, when + atk);
    g.gain.setValueAtTime(vol, Math.max(when + atk, when + durSec - rel));
    g.gain.exponentialRampToValueAtTime(0.0001, when + durSec);
    g.connect(out);
    // vibrato blooms after the attack, like a real player's breath
    const vib = c.createOscillator(), vibG = c.createGain();
    vib.frequency.value = 5.1;
    vibG.gain.setValueAtTime(0, when);
    vibG.gain.linearRampToValueAtTime(9, when + Math.min(0.9, durSec * 0.6)); // cents
    vib.connect(vibG); vib.start(when); vib.stop(when + durSec + 0.05);
    for (const [mult, amp, type] of [[1, 1, 'sine'], [2, 0.16, 'sine'], [3, 0.045, 'triangle']]){
      const o = c.createOscillator(), og = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f * mult * 0.962, when); // slide up into pitch
      o.frequency.exponentialRampToValueAtTime(f * mult, when + 0.16);
      o.frequency.setValueAtTime(f * mult, Math.max(when + 0.16, when + durSec - rel));
      o.frequency.exponentialRampToValueAtTime(f * mult * 0.985, when + durSec); // breath falls off
      vibG.connect(o.detune);
      og.gain.value = amp;
      o.connect(og).connect(g);
      o.start(when); o.stop(when + durSec + 0.05);
    }
    // breath: filtered noise riding the note, louder at the attack
    const src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.value = f * 2.02; bp.Q.value = 2.4;
    const ng = c.createGain();
    ng.gain.setValueAtTime(0.0001, when);
    ng.gain.exponentialRampToValueAtTime(vol * 0.20, when + 0.07);
    ng.gain.exponentialRampToValueAtTime(vol * 0.07, when + Math.min(0.6, durSec * 0.5));
    ng.gain.exponentialRampToValueAtTime(0.0001, when + durSec);
    src.connect(bp).connect(ng).connect(out);
    src.start(when); src.stop(when + durSec + 0.05);
  }
  /* ---- music scheduler: lookahead, tempo/intensity follow the scene ---- */
  _intensity(){
    const s = this.scene;
    let i = s.state === 'playing' ? 0.72 : s.state === 'title' ? 0.42 : 0.55;
    i += Math.min(0.16, (s.crowd || 0) * 0.04) + Math.min(0.10, (s.combo || 0) * 0.015);
    if (s.weather === 'festive') i += 0.14;
    if (s.weather === 'rain') i -= 0.10;
    if (s.state === 'paused') i = 0.18;
    return Math.max(0.12, Math.min(1, i));
  }
  _bpm(){
    const s = this.scene;
    if (s.weather === 'festive') return 104;
    if (s.weather === 'rain') return 84;
    return s.state === 'playing' ? 92 : 78;
  }
  _schedule(){
    if (!this.ctx || this.ctx.state !== 'running') return;
    const stepDur = 60 / this._bpm() / 2; // eighth notes
    while (this.nextStepTime < this.ctx.currentTime + 0.20){
      this._scheduleStep(this.step, this.nextStepTime);
      this.nextStepTime += stepDur;
      this.step = (this.step + 1) % 64;
    }
  }
  _scheduleStep(step, t){
    if (this.muted) return;
    const inten = this._intensity(), cyc = step % 32;
    // colotomy: gong opens each 32-step cycle, kempul/kenong mark it,
    // kethuk ticks the off-beats — the gamelan time skeleton
    if (cyc === 0) this.gong(t, 0.09 + inten * 0.04, true);
    if (cyc === 16) this.gong(t, 0.04, false);
    if (cyc === 8 || cyc === 24)
      this.metal(this._freq(2, 0), t, 0.03, cyc === 8 ? -0.45 : 0.45, 1.5, 'music');
    // (kethuk off-beat ticks removed in v2.4.1 — main source of overlap)
    // suling lead phrase, if one starts on this step of the 64-step cycle
    const phrase = this.sulingLine[step];
    if (phrase){
      const stepDur = 60 / this._bpm() / 2;
      this.suling(phrase[0], t, phrase[1] * stepDur, 0.055 + inten * 0.030);
    }
    // saron: sparse bed under the suling — mostly on-beats, much quieter
    const deg = this.melody[cyc];
    if (deg >= 0 && (cyc % 2 === 0 || Math.random() < 0.22) &&
        Math.random() < 0.55 + inten * 0.40){
      this._counts.saron++;
      this.gamelanNote(deg, t, 0.042 + inten * 0.026, (cyc % 4 < 2) ? -0.34 : 0.34, 0);
    }
    // bonang: only a rare sparkle at high intensity now, not interlocking
    if (inten > 0.72 && cyc % 4 === 3 && Math.random() < 0.4){
      this._counts.bonang++;
      const bdeg = this.melody[(cyc + 1) % 32];
      this.gamelanNote(bdeg >= 0 ? bdeg : 4, t, 0.014, (cyc % 4 < 2) ? 0.5 : -0.5, 1);
    }
    // slenthem bass every half-cycle, soft kendang heartbeat only
    if (cyc % 8 === 0)
      this.metal(this._freq([0, 3][(cyc / 8) % 2], -1), t, 0.035, 0, 1.6, 'music');
    if (inten > 0.35){
      if (cyc % 16 === 0) this.kendang(t, 0.055, -0.15, true);
      if (inten > 0.72 && cyc % 16 === 8) this.kendang(t, 0.038, 0.15, false);
    }
    // crowd chatter: tiny formant chirps scattered around the market
    const chatterP = 0.05 + inten * 0.15 + (this.scene.crowd || 0) * 0.03;
    if (Math.random() < chatterP){
      const pan = Math.random() * 1.7 - 0.85;
      const f = 320 + Math.random() * 520;
      this.tone(f, 0.09 + Math.random() * 0.10, 'triangle', 0.010 + Math.random() * 0.008,
                f * (0.82 + Math.random() * 0.4), { when:t + Math.random() * 0.12, pan, bus:'amb', verb:0.18 });
    }
    // distant stall life: wok clink / small bell, far left or right
    if (Math.random() < 0.035)
      this.metal(1900 + Math.random() * 1400, t, 0.012,
                 Math.random() < 0.5 ? -0.8 : 0.8, 0.5, 'amb');
  }
  /* ---- ambience loops: crowd murmur (stereo) + grill sizzle ---- */
  _noiseLoop(filterType, freq, q, pan, gainVal, lfoRate, lfoDepth){
    const c = this.ctx;
    const src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    src.playbackRate.value = 0.9 + Math.random() * 0.2;
    const f = c.createBiquadFilter(); f.type = filterType; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); g.gain.value = gainVal;
    src.connect(f).connect(g).connect(this._out(pan, 'amb', 0.08));
    if (lfoRate){
      const lfo = c.createOscillator(), lg = c.createGain();
      lfo.frequency.value = lfoRate; lg.gain.value = lfoDepth;
      lfo.connect(lg).connect(g.gain); lfo.start();
    }
    src.start();
    return { src, gain:g, filter:f };
  }
  _startAmbience(){
    this.crowdL = this._noiseLoop('bandpass', 480, 0.55, -0.55, 0.016, 0.07, 0.006);
    this.crowdR = this._noiseLoop('bandpass', 1050, 0.7, 0.55, 0.010, 0.11, 0.004);
    this.grill = this._noiseLoop('highpass', 3400, 0.7, 0, 0, 13, 0);
    // soft rebab-like drone (tonic + fifth) so the market never sounds empty
    for (const [f, v, pan] of [[146.83, 0.007, -0.25], [220, 0.0045, 0.25]]){
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 620;
      o.type = 'triangle'; o.frequency.value = f; g.gain.value = v;
      const lfo = this.ctx.createOscillator(), lg = this.ctx.createGain();
      lfo.frequency.value = 0.13; lg.gain.value = v * 0.45;
      lfo.connect(lg).connect(g.gain);
      o.connect(lp).connect(g).connect(this._out(pan, 'music', 0.25));
      o.start(); lfo.start();
    }
    this.grillOn = false;
  }
  setScene(scene){
    this.scene = scene;
    if (!this.ctx || !this.crowdL) return;
    const key = [scene.state, scene.weather, scene.crowd].join('/');
    if (key === this._sceneKey) return;
    this._sceneKey = key;
    const t = this.ctx.currentTime;
    const crowd = scene.state === 'playing' ? 0.026 + (scene.crowd || 0) * 0.006
                : scene.state === 'title' ? 0.009 : 0.007;
    const fest = scene.weather === 'festive' ? 1.5 : scene.weather === 'rain' ? 0.6 : 1;
    this.crowdL.gain.gain.setTargetAtTime(crowd * fest, t, 0.6);
    this.crowdR.gain.gain.setTargetAtTime(crowd * 0.65 * fest, t, 0.6);
  }
  setGrill(on, needle){
    if (!this.ctx || !this.grill || on === this.grillOn && !on) return;
    this.grillOn = on;
    const t = this.ctx.currentTime;
    const target = on ? 0.016 + Math.min(0.02, (needle || 0) / 100 * 0.02) : 0;
    this.grill.gain.gain.setTargetAtTime(target, t, on ? 0.08 : 0.05);
    if (on) this.grill.filter.frequency.setTargetAtTime(3000 + (needle || 0) * 22, t, 0.1);
  }
  /* ---- one-shot SFX, placed where they happen ---- */
  click(x){ this.tone(660, 0.07, 'triangle', 0.05, null, { pan:this._panFromX(x) }); }
  good(x, step){
    const f = 740 * Math.pow(2, Math.min(step || 0, 4) * 2 / 12); // rises per ingredient
    this.tone(f, 0.12, 'triangle', 0.07, null, { pan:this._panFromX(x) });
    this.noiseBurst(0.06, 0.018, 5200, { pan:this._panFromX(x) }); // toss sizzle
  }
  perfect(x){
    const pan = this._panFromX(x), t = this.ctx ? this.ctx.currentTime : 0;
    [4, 5, 7].forEach((d, i) =>
      this.metal(this._freq(d, 1), t + i * 0.07, 0.055, pan, 1.2, 'sfx'));
  }
  coin(x){
    const pan = this._panFromX(x), t = this.ctx ? this.ctx.currentTime : 0;
    [2093, 2637, 3136].forEach((f, i) =>
      this.metal(f, t + i * 0.045, 0.030, pan, 0.55, 'sfx'));
  }
  /* service-bell ding at the customer's spot + coin cascade */
  serveDing(x, perfect){
    if (!this.ctx) return;
    const pan = this._panFromX(x), t = this.ctx.currentTime;
    this.metal(1568, t, 0.075, pan, 1.4, 'sfx');
    this.metal(2349, t + 0.02, 0.035, pan, 1.0, 'sfx');
    if (perfect) this.perfect(x);
    setTimeout(() => this.coin(x), 90);
  }
  bad(x){ this.tone(196, 0.25, 'sawtooth', 0.04, 130, { pan:this._panFromX(x) }); }
  pop(x){
    const pan = this._panFromX(x);
    this.tone(440, 0.09, 'sine', 0.055, 720, { pan });
    this.tone(880, 0.07, 'triangle', 0.025, 1174, { pan,
      when:this.ctx ? this.ctx.currentTime + 0.06 : 0 }); // "order up" chirp
  }
  grumble(x, furious){ this.angry(x, furious, true); }
  angry(x, furious, soft){
    if (!this.ctx) return;
    const pan = this._panFromX(x), t = this.ctx.currentTime;
    const base = furious ? 132 : 152, vol = soft ? 0.038 : 0.055;
    this.tone(base, 0.30, 'sawtooth', vol, base * 0.62, { pan, when:t });
    this.tone(base * 0.88, 0.34, 'sawtooth', vol * 0.9, base * 0.55, { pan, when:t + 0.15 });
    if (furious && !soft){ // storm-off: foot taps receding to their side
      for (let i = 0; i < 4; i++)
        this.noiseBurst(0.05, 0.035 - i * 0.007, 700,
          { when:t + 0.1 + i * 0.16, pan:pan + Math.sign(pan || -1) * i * 0.06 });
    }
  }
  noiseBurst(dur, vol, freq, opts){
    if (!this.ctx) return;
    opts = opts || {};
    const t = opts.when || this.ctx.currentTime;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf;
    src.playbackRate.value = 0.85 + Math.random() * 0.3;
    const f = this.ctx.createBiquadFilter();
    f.type = opts.highpass ? 'highpass' : 'lowpass'; f.frequency.value = freq || 800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this._out(opts.pan, opts.bus, 0.10));
    src.start(t); src.stop(t + dur + 0.05);
  }
  thunder(){
    this.noiseBurst(1.7, 0.09, 140, { pan:-0.5, bus:'amb' });
    this.noiseBurst(1.5, 0.07, 110, { pan:0.5, bus:'amb' });
    this.tone(58, 1.4, 'sine', 0.05, 38, { pan:0, bus:'amb', verb:0.3 });
  }
  firework(){
    const pan = Math.random() * 1.6 - 0.8;
    this.noiseBurst(0.55, 0.045, 2400, { pan, bus:'amb' });
    this.tone(1200, 0.4, 'sine', 0.022, 300, { pan, bus:'amb', verb:0.3 });
    for (let i = 0; i < 5; i++) // crackle rain, scattered
      this.noiseBurst(0.05, 0.014, 4200,
        { when:(this.ctx ? this.ctx.currentTime : 0) + 0.15 + Math.random() * 0.5,
          pan:Math.random() * 1.7 - 0.85, bus:'amb', highpass:true });
  }
  startRain(){
    this.wantRain = true;
    if (!this.ctx || this.rainNodes.length) return;
    // stereo rain: different filter + pan each side, slow swell
    this.rainNodes = [
      this._noiseLoop('lowpass', 1050, 0.4, -0.65, 0.030, 0.05, 0.008),
      this._noiseLoop('lowpass', 1400, 0.4, 0.65, 0.026, 0.08, 0.007),
    ];
  }
  stopRain(){
    this.wantRain = false;
    for (const n of this.rainNodes){
      try {
        n.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
        setTimeout(() => { try { n.src.stop(); } catch(e){} }, 900);
      } catch(e){}
    }
    this.rainNodes = [];
  }
}
const sfx = new AudioFX();
const $ = id => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------------- three.js scene ---------------- */
let LOW_Q = false;
try {
  const probe = document.createElement('canvas').getContext('webgl2');
  const ext = probe && probe.getExtension('WEBGL_debug_renderer_info');
  const rname = ext ? String(probe.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
  if (/swiftshader|llvmpipe|software/i.test(rname)) LOW_Q = true;
} catch(e){}
const renderer = new THREE.WebGLRenderer({ antialias:!LOW_Q, powerPreference:'high-performance' });
const PR_CAP = Math.min(window.devicePixelRatio || 1, 1.75);
renderer.setPixelRatio(LOW_Q ? 0.6 : PR_CAP);
renderer.shadowMap.enabled = !LOW_Q;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
$('scene').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x241547);
scene.fog = new THREE.Fog(0x2a1a5e, 26, 58);
const camera = new THREE.PerspectiveCamera(42, 16/9, 0.1, 140);
const CAM_BASE = new THREE.Vector3(0, 6.9, 14.6);
camera.position.copy(CAM_BASE);
camera.lookAt(0, 1.7, -1.5);

scene.add(new THREE.HemisphereLight(0x8ea6ff, 0x3a2440, 0.85));
const moonLight = new THREE.DirectionalLight(0xbdd0ff, 1.15);
moonLight.position.set(-9, 15, 7);
moonLight.castShadow = !LOW_Q;
moonLight.shadow.mapSize.set(1024, 1024);
moonLight.shadow.camera.left = -17; moonLight.shadow.camera.right = 17;
moonLight.shadow.camera.top = 15; moonLight.shadow.camera.bottom = -9;
moonLight.shadow.camera.far = 45; moonLight.shadow.bias = -0.0006;
scene.add(moonLight);
const stallGlow = new THREE.PointLight(0xffb45e, 55, 17, 1.9);
stallGlow.position.set(0, 3.6, 0.6); scene.add(stallGlow);
const rimLight = new THREE.DirectionalLight(0x7aa2ff, 0.5);
rimLight.position.set(6, 9, -14); scene.add(rimLight);


const MATS = new Map();
function mat(color, rough = 0.85, flat = false){
  const k = color + '/' + rough + '/' + flat;
  if (!MATS.has(k)) MATS.set(k, new THREE.MeshPhongMaterial({
    color, shininess:22, specular:0x3a3350, flatShading:flat }));
  return MATS.get(k);
}
const GLOW_MATS = new Map();
function glowMat(color, intensity = 1.6){
  const k = color + '/' + intensity;
  if (!GLOW_MATS.has(k)) GLOW_MATS.set(k,
    new THREE.MeshStandardMaterial({ color, emissive:color, emissiveIntensity:intensity, roughness:0.4 }));
  return GLOW_MATS.get(k);
}
/* Shared geometry cache: customers/crowd reuse shapes instead of leaking a
   fresh BufferGeometry per character (was +20 geometries per customer). */
const GEO_CACHE = new Map();
function cachedGeo(key, make){
  if (!GEO_CACHE.has(key)) GEO_CACHE.set(key, make());
  return GEO_CACHE.get(key);
}
const r3 = v => Math.round(v * 200) / 200;
function roundedBoxGeo(w, h, d){
  // Extruded rounded rectangle with a soft bevel: reads as a clay/wood
  // block instead of a sharp cube. Cached + shared like every other geo.
  const r = Math.min(0.07, Math.min(w, h, d) * 0.30);
  const bw = w / 2 - r, bh = h / 2 - r;
  const sh = new THREE.Shape();
  sh.moveTo(-bw, -h / 2);
  sh.lineTo(bw, -h / 2); sh.quadraticCurveTo(w / 2, -h / 2, w / 2, -bh);
  sh.lineTo(w / 2, bh); sh.quadraticCurveTo(w / 2, h / 2, bw, h / 2);
  sh.lineTo(-bw, h / 2); sh.quadraticCurveTo(-w / 2, h / 2, -w / 2, bh);
  sh.lineTo(-w / 2, -bh); sh.quadraticCurveTo(-w / 2, -h / 2, -bw, -h / 2);
  const geo = new THREE.ExtrudeGeometry(sh, {
    depth: Math.max(0.01, d - r * 2), bevelEnabled:true, bevelThickness:r,
    bevelSize:r * 0.92, bevelSegments:1, curveSegments:3, steps:1 });
  geo.translate(0, 0, -d / 2 + r);
  geo.computeVertexNormals();
  return geo;
}
function box(w, h, d, color, x=0, y=0, z=0, rough){
  const rounded = Math.min(w, h, d) > 0.09;
  const m = new THREE.Mesh(cachedGeo(`b${r3(w)},${r3(h)},${r3(d)}`,
    () => rounded ? roundedBoxGeo(w, h, d) : new THREE.BoxGeometry(w, h, d)), mat(color, rough));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m;
}
function cyl(rt, rb, h, color, x=0, y=0, z=0, seg=14){
  const m = new THREE.Mesh(cachedGeo(`c${r3(rt)},${r3(rb)},${r3(h)},${seg}`,
    () => new THREE.CylinderGeometry(rt, rb, h, seg)), mat(color));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m;
}
function sph(r, color, x=0, y=0, z=0, w=16, h=12){
  const m = new THREE.Mesh(cachedGeo(`s${r3(r)},${w},${h}`,
    () => new THREE.SphereGeometry(r, w, h)), mat(color, 0.7));
  m.position.set(x, y, z); m.castShadow = true; return m;
}
function cone(r, h, color, x=0, y=0, z=0, seg=14){
  const m = new THREE.Mesh(cachedGeo(`k${r3(r)},${r3(h)},${seg}`,
    () => new THREE.ConeGeometry(r, h, seg)), mat(color));
  m.position.set(x, y, z); m.castShadow = true; return m;
}

/* sky: gradient dome + stars + moon + dusk band */
let starMat = null;
{
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 256;
  const cx = cv.getContext('2d');
  const grad = cx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#0b0620'); grad.addColorStop(0.55, '#241547');
  grad.addColorStop(0.82, '#5b2a5e'); grad.addColorStop(1, '#c65d3d');
  cx.fillStyle = grad; cx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(68, 24, 14),
    new THREE.MeshBasicMaterial({ map:tex, side:THREE.BackSide, fog:false, depthWrite:false }));
  dome.position.y = 6; scene.add(dome);
}
{
  const n = 420, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++){
    pos[i*3] = rand(-46, 46); pos[i*3+1] = rand(7, 30); pos[i*3+2] = rand(-42, -20);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  starMat = new THREE.PointsMaterial({ color:0xffffff, size:0.13, transparent:true, opacity:0.9 });
  scene.add(new THREE.Points(g, starMat));
  const moon = new THREE.Mesh(new THREE.CircleGeometry(1.7, 28), glowMat(0xfff3c4, 1.15));
  moon.position.set(13.5, 12.5, -34); scene.add(moon);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(2.7, 28),
    new THREE.MeshBasicMaterial({ color:0xffe8a3, transparent:true, opacity:0.16 }));
  halo.position.set(13.5, 12.5, -34.2); scene.add(halo);
  const dusk = new THREE.Mesh(new THREE.PlaneGeometry(110, 7),
    new THREE.MeshBasicMaterial({ color:0xc65d3d, transparent:true, opacity:0.22, fog:false }));
  dusk.position.set(0, 3.4, -40); scene.add(dusk);
}

/* ground + plaza */
const groundMat = mat(0x3a2a4d, 1);
const ground = new THREE.Mesh(new THREE.CircleGeometry(34, 40), groundMat);
ground.rotation.x = -Math.PI/2; ground.receiveShadow = true; scene.add(ground);
const plazaMat = mat(0x4a3566, 0.95);
const plaza = new THREE.Mesh(new THREE.CircleGeometry(11.5, 36), plazaMat);
plaza.rotation.x = -Math.PI/2; plaza.position.y = 0.02; plaza.receiveShadow = true; scene.add(plaza);
const plazaRing = new THREE.Mesh(new THREE.RingGeometry(11.2, 11.55, 40), glowMat(0xffd166, 0.55));
plazaRing.rotation.x = -Math.PI/2; plazaRing.position.y = 0.035; scene.add(plazaRing);
/* woven queue rug + market path detail */
{
  const rugCols = [0x7a2e3e, 0xa84a2e, 0xd9a05b, 0xa84a2e, 0x7a2e3e];
  rugCols.forEach((c, i) => {
    const strip = box(9.8, 0.035, 0.62, c, 0, 0.045, -0.55 + i * 0.62);
    strip.castShadow = false; scene.add(strip);
  });
  for (let i = 0; i < 14; i++){
    const stone = cyl(rand(0.32,0.55), rand(0.4,0.62), 0.07, pick([0x5a4478,0x4a3566,0x66507f]),
      rand(-10.5,10.5), 0.04, rand(2.6,5.2), 8);
    stone.castShadow = false; scene.add(stone);
  }
}
const puddles = new THREE.Group(); puddles.visible = false; scene.add(puddles);
for (let i = 0; i < 12; i++){
  const p = new THREE.Mesh(cachedGeo('puddle', () => new THREE.CircleGeometry(0.7, 18)),
    new THREE.MeshStandardMaterial({ color:0x2a4a7a, roughness:0.08, metalness:0.55,
      transparent:true, opacity:0.82 }));
  p.rotation.x = -Math.PI/2;
  p.position.set(rand(-9.5, 9.5), 0.045, rand(-4.5, 4.8));
  p.scale.set(rand(0.7, 1.9), rand(0.45, 0.9), 1);
  p.receiveShadow = true; puddles.add(p);
}
const bulbs = [];
/* scattered ground lanterns */
for (let i = 0; i < 26; i++){
  const a = rand(0, Math.PI * 2), r = rand(8.6, 15);
  const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.72 - 1;
  if (Math.abs(x) < 7.6 && z > -4.5 && z < 4.5) continue;
  const lamp = sph(0.13, pick([0xffb703, 0xff8fa3, 0x8ce8c3, 0x8ecae6]), x, 0.16, z, 8, 6);
  lamp.material = glowMat(lamp.material.color.getHex(), 1.3); lamp.castShadow = false;
  scene.add(lamp);
  bulbs.push({ mesh:lamp, phase:Math.random() * 6.28, base:1.3 });
}

/* string lights (catenary bulbs) */
const bulbGeo = new THREE.SphereGeometry(0.085, 8, 6);
const bulbCols = [0xffd166, 0xff8fa3, 0x8ce8c3, 0x8ecae6, 0xf7c948];
function stringLights(a, b, sag = 0.85, count = 13, group = scene){
  const pts = [];
  for (let i = 0; i <= 24; i++){
    const t = i / 24;
    pts.push(new THREE.Vector3(
      a.x + (b.x - a.x) * t,
      a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * sag,
      a.z + (b.z - a.z) * t));
  }
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({ color:0x140d2b, transparent:true, opacity:0.8 }));
  group.add(line);
  for (let i = 1; i < count; i++){
    const p = pts[Math.round(i / count * 24)];
    const col = bulbCols[i % bulbCols.length];
    const bulb = new THREE.Mesh(bulbGeo, glowMat(col, 1.7));
    bulb.position.copy(p); bulb.position.y -= 0.11;
    group.add(bulb);
    bulbs.push({ mesh:bulb, phase:Math.random() * 6.28, base:1.7 });
  }
  return line;
}
const V3 = (x,y,z) => new THREE.Vector3(x,y,z);
stringLights(V3(-11.5,5.6,-3), V3(11.5,5.6,-3), 1.0, 21);
stringLights(V3(-12,5.2,3.4), V3(12,5.2,3.4), 0.9, 21);
stringLights(V3(-11.5,5.6,-3), V3(-12,5.2,3.4), 0.7, 11);
stringLights(V3(11.5,5.6,-3), V3(12,5.2,3.4), 0.7, 11);
stringLights(V3(-6,5.9,-6.5), V3(6,5.9,-6.5), 0.9, 17);
const extraLights = new THREE.Group(); extraLights.visible = false; scene.add(extraLights);
stringLights(V3(-8.5,6.2,0.4), V3(8.5,6.2,0.4), 1.05, 19, extraLights);
stringLights(V3(-8.5,6.0,-5), V3(8.5,6.0,-5), 0.95, 19, extraLights);

/* market stall builder */
function makeStall(canopyCols, scale = 1, signText = null, simple = false){
  const g = new THREE.Group();
  const Wd = 4.6;
  // poles
  for (const [x,z] of [[-Wd/2,0.85],[Wd/2,0.85],[-Wd/2,-0.95],[Wd/2,-0.95]])
    g.add(cyl(0.06, 0.07, 3.1, 0x8a5a3b, x, 1.55, z, 7));
  // striped canopy (slanted slats)
  const canopy = new THREE.Group();
  const slats = [];
  if (simple){
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 32;
    const cx2 = cv.getContext('2d');
    for (let i = 0; i < 9; i++){
      cx2.fillStyle = '#' + new THREE.Color(canopyCols[i % 2]).getHexString();
      cx2.fillRect(i * 256/9, 0, 256/9 + 1, 32);
    }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(Wd, 0.09, 2.75),
      new THREE.MeshPhongMaterial({ map:tex, shininess:5 }));
    roof.castShadow = false; roof.receiveShadow = true;
    canopy.add(roof);
    const edge = box(Wd, 0.3, 0.08, canopyCols[0], 0, -0.32, 1.34);
    edge.castShadow = false; canopy.add(edge);
  } else {
    for (let i = 0; i < 9; i++){
      const s = box(Wd/9 + 0.02, 0.09, 2.75, canopyCols[i % 2], -Wd/2 + (i + 0.5) * (Wd/9), 0, 0);
      canopy.add(s); slats.push(s);
    }
  }
  canopy.position.set(0, 3.28, -0.05); canopy.rotation.x = 0.21;
  g.add(canopy);
  // scalloped front edge
  for (let i = 0; i < (simple ? 0 : 9); i++){
    const s = sph(0.26, canopyCols[i % 2], -Wd/2 + (i + 0.5) * (Wd/9), 2.94, 1.28, 9, 6);
    s.scale.y = 0.55; g.add(s); slats.push(s);
  }
  // counter + body
  g.add(box(Wd + 0.25, 0.16, 1.05, 0x96603a, 0, 1.28, 0.62));
  g.add(box(Wd - 0.15, 1.2, 0.9, 0x5b3a29, 0, 0.62, 0.58));
  for (let i = 0; i < (simple ? 0 : 7); i++) g.add(box(0.09, 0.95, 0.05, 0x4a2e20, -Wd/2 + 0.45 + i * (Wd - 0.9)/6, 0.62, 1.05));
  // back shelf with jars/boxes
  g.add(box(Wd - 0.6, 0.1, 0.5, 0x7a4a2b, 0, 1.85, -0.78));
  for (let i = 0; i < (simple ? 3 : 6); i++){
    const jar = cyl(0.14, 0.16, rand(0.34, 0.52), pick([0xe4572e,0xf7c948,0x7bc96f,0x4e9af1,0xff8fa3]),
      -Wd/2 + 0.55 + i * (Wd - 1.1)/5, 2.12, -0.78, 8);
    g.add(jar);
  }
  // hanging lanterns
  const lanterns = [];
  for (const x of [-Wd/2 + 0.35, Wd/2 - 0.35]){
    const l = sph(0.24, 0xe4572e, x, 2.55, 1.05, 11, 8);
    l.material = glowMat(0xff7b3d, 1.35); l.scale.y = 1.22; g.add(l); lanterns.push(l);
    g.add(cyl(0.1, 0.1, 0.07, 0xf7c948, x, 2.86, 1.05, 8));
    bulbs.push({ mesh:l, phase:Math.random() * 6.28, base:1.35 });
  }
  if (signText){
    const sign = box(2.7, 0.52, 0.09, 0x5b3a29, 0, 3.62, 0.95);
    g.add(sign);
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 196;
    const cx = cv.getContext('2d');
    cx.fillStyle = '#5b3a29'; cx.fillRect(0, 0, 1024, 196);
    cx.strokeStyle = '#f7c948'; cx.lineWidth = 10; cx.strokeRect(14, 14, 996, 168);
    cx.fillStyle = '#ffd166'; cx.font = 'bold 86px "Trebuchet MS", sans-serif';
    cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillText(signText, 512, 102);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.66, 0.5),
      new THREE.MeshBasicMaterial({ map:tex }));
    face.position.set(0, 3.62, 1.0); g.add(face);
  }
  g.scale.setScalar(scale);
  g.userData.slats = slats;
  return g;
}
function setCanopy(stall, cols){
  stall.userData.slats.forEach((s, i) => { s.material = mat(cols[i % 2]); });
}

/* side + back stalls */
const sideStalls = [];
const stallPalette = [[0x12808c,0xf7ead7],[0x8e44ad,0xf7ead7],[0x2e9e5b,0xf7ead7],
                      [0xe4572e,0xf7c948],[0x274b8f,0xf7ead7],[0xc65d3d,0xffe8a3]];
const stallSpots = [
  [-8.6,-1.6,0.62,0.92],[-8.9,-5.6,0.4,0.85],[8.6,-1.6,-0.62,0.92],[8.9,-5.6,-0.4,0.85],
  [-5.4,-8.6,0.22,0.9],[5.4,-8.6,-0.22,0.9],[0,-10.2,0,0.95],
];
stallSpots.forEach(([x,z,ry,s], i) => {
  const st = makeStall(stallPalette[i % stallPalette.length], s, null, true);
  st.traverse(o => { if (o.isMesh) o.castShadow = false; });
  st.position.set(x, 0, z); st.rotation.y = ry;
  scene.add(st); sideStalls.push(st);
  // crates & stools in front
  const crate = box(0.55, 0.55, 0.55, 0x8a5a3b, x + Math.sin(ry + 0.6) * 1.6, 0.28, z + Math.cos(ry) * 1.7);
  crate.rotation.y = rand(0, 1); scene.add(crate);
});

/* ferris wheel */
const ferris = new THREE.Group();
{
  const rimMat = glowMat(0x8ecae6, 0.9);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(4.3, 0.09, 8, 44), rimMat);
  ferris.add(rim);
  const rim2 = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.06, 8, 36), glowMat(0xff8fa3, 0.8));
  ferris.add(rim2);
  for (let i = 0; i < 8; i++){
    const a = i / 8 * Math.PI * 2;
    const spoke = cyl(0.045, 0.045, 4.3, 0xd8ccff, Math.cos(a) * 2.15, Math.sin(a) * 2.15, 0, 6);
    spoke.rotation.z = a - Math.PI/2; ferris.add(spoke);
    const cabin = box(0.62, 0.55, 0.5, bulbCols[i % bulbCols.length], Math.cos(a) * 4.3, Math.sin(a) * 4.3 - 0.42, 0);
    cabin.material = glowMat(bulbCols[i % bulbCols.length], 0.85);
    cabin.userData.angle = a; cabin.userData.isCabin = true;
    ferris.add(cabin);
    const bl = new THREE.Mesh(bulbGeo, glowMat(bulbCols[(i+2) % bulbCols.length], 1.8));
    bl.position.set(Math.cos(a + 0.39) * 4.3, Math.sin(a + 0.39) * 4.3, 0.12);
    ferris.add(bl); bulbs.push({ mesh:bl, phase:i, base:1.8 });
  }
  ferris.position.set(-13.5, 5.6, -17);
  scene.add(ferris);
  for (const dx of [-1.7, 1.7]){
    const leg = cyl(0.13, 0.17, 6.4, 0x4a3566, -13.5 + dx * 0.55, 2.6, -17, 7);
    leg.rotation.z = dx > 0 ? 0.28 : -0.28; scene.add(leg);
  }
}

/* trees, tents, location scenery groups */
function tree(x, z, s = 1){
  const g = new THREE.Group();
  g.add(cyl(0.14, 0.2, 1.5, 0x5b3a29, 0, 0.75, 0, 7));
  const c1 = sph(1.05, 0x2e6e4e, 0, 2.15, 0, 9, 7); c1.scale.y = 1.15; g.add(c1);
  const c2 = sph(0.75, 0x37915f, 0.55, 1.65, 0.2, 8, 6); g.add(c2);
  const c3 = sph(0.65, 0x2a5e42, -0.55, 1.8, -0.15, 8, 6); g.add(c3);
  for (let i = 0; i < 5; i++){
    const b = new THREE.Mesh(bulbGeo, glowMat(pick(bulbCols), 1.5));
    b.position.set(rand(-0.85, 0.85), rand(1.4, 2.7), rand(0.4, 0.9)); g.add(b);
    bulbs.push({ mesh:b, phase:rand(0, 6), base:1.5 });
  }
  g.position.set(x, 0, z); g.scale.setScalar(s);
  return g;
}
const kampungGroup = new THREE.Group(); scene.add(kampungGroup);
[[-12.5,2.5,1.25],[12.5,2.5,1.25],[-11,-8.5,1.1],[11,-8.5,1.1],[-4.5,-12.5,1.3],[4.5,-12.5,1.3],[0,-14,1.45]]
  .forEach(([x,z,s]) => kampungGroup.add(tree(x, z, s)));
for (const [x,z,c] of [[-10.5,-11,0xe4572e],[10.5,-11,0x12808c]]){
  const tent = cone(2.3, 2.6, c, x, 1.3, z, 9); kampungGroup.add(tent);
  kampungGroup.add(cyl(0.05, 0.05, 1.1, 0x8a5a3b, x, 3.05, z, 6));
  const flag = box(0.7, 0.42, 0.04, 0xf7c948, x + 0.37, 3.42, z); kampungGroup.add(flag);
}

const alunGroup = new THREE.Group(); alunGroup.visible = false; scene.add(alunGroup);
{
  const winPos = [];
  for (let i = 0; i < 13; i++){
    const x = -19 + i * 3.15, h = rand(3.4, 8.6);
    if (Math.abs(x + 13.5) < 2.4) continue;
    const b = box(rand(1.9, 2.7), h, 2, pick([0x1d2a4d,0x24355e,0x2a2a52]), x, h/2, -19.5);
    b.castShadow = false; alunGroup.add(b);
    for (let wy = 0.8; wy < h - 0.4; wy += 0.85)
      for (let wx = -0.7; wx <= 0.7; wx += 0.7)
        if (Math.random() < 0.55) winPos.push([x + wx, wy]);
  }
  const wins = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.42, 0.05),
    new THREE.MeshBasicMaterial({ color:0xffd98a, toneMapped:false }), winPos.length);
  const dummy = new THREE.Object3D();
  winPos.forEach(([x, y], i) => {
    dummy.position.set(x, y, -18.45); dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(rand(0.8, 1.15)); dummy.updateMatrix();
    wins.setMatrixAt(i, dummy.matrix);
  });
  wins.instanceMatrix.needsUpdate = true;
  alunGroup.add(wins);
  const tower = box(1.5, 8.6, 1.5, 0x3a4666, 10.8, 4.3, -15.5); alunGroup.add(tower);
  alunGroup.add(cone(1.35, 1.9, 0x12808c, 10.8, 9.55, -15.5, 4));
  const clock = new THREE.Mesh(new THREE.CircleGeometry(0.62, 22), glowMat(0xfff3c4, 1.2));
  clock.position.set(10.8, 7.6, -14.72); alunGroup.add(clock);
  const hand1 = box(0.07, 0.48, 0.04, 0x2b2118, 10.8, 7.78, -14.68); alunGroup.add(hand1);
  const hand2 = box(0.36, 0.07, 0.04, 0x2b2118, 10.95, 7.6, -14.68); alunGroup.add(hand2);
  [[-12.5,2.5],[12.5,2.5]].forEach(([x,z]) => alunGroup.add(tree(x, z, 1.15)));
}

const dermagaGroup = new THREE.Group(); dermagaGroup.visible = false; scene.add(dermagaGroup);
let lighthouseBeam = null;
{
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(90, 26),
    new THREE.MeshStandardMaterial({ color:0x14406e, roughness:0.25, metalness:0.35 }));
  sea.rotation.x = -Math.PI/2; sea.position.set(0, 0.06, -27); dermagaGroup.add(sea);
  for (let i = 0; i < 9; i++)
    dermagaGroup.add(box(0.85, 0.09, 7.5, i % 2 ? 0x6e4a2e : 0x7d5636, -3.4 + i * 0.86, 0.1, -13.5));
  const boat = new THREE.Group();
  const hull = box(3.4, 0.85, 1.25, 0xc65b4e, 0, 0.45, 0); boat.add(hull);
  boat.add(box(3.7, 0.22, 1.45, 0x8a5a3b, 0, 0.95, 0));
  boat.add(cyl(0.07, 0.09, 3.4, 0x5b3a29, -0.3, 2.6, 0, 7));
  const sailShape = new THREE.Shape([new THREE.Vector2(0,0), new THREE.Vector2(0,2.7), new THREE.Vector2(1.65,0.25)]);
  const sail = new THREE.Mesh(new THREE.ShapeGeometry(sailShape),
    new THREE.MeshStandardMaterial({ color:0xf7ead7, side:THREE.DoubleSide, roughness:0.9 }));
  sail.position.set(-0.22, 1.15, 0); boat.add(sail);
  const bl = sph(0.16, 0xffd166, 1.55, 1.35, 0, 8, 6); bl.material = glowMat(0xffd166, 1.7); boat.add(bl);
  boat.position.set(-8.5, 0.12, -20.5); boat.rotation.y = 0.35;
  boat.userData.isBoat = true; dermagaGroup.add(boat);
  const boat2 = boat.clone(); boat2.position.set(9.5, 0.12, -23); boat2.rotation.y = -0.5;
  boat2.scale.setScalar(0.8); boat2.userData.isBoat = true; dermagaGroup.add(boat2);
  const lh = new THREE.Group();
  lh.add(cyl(0.85, 1.15, 2.2, 0xf7ead7, 0, 1.1, 0, 11));
  lh.add(cyl(0.68, 0.85, 1.8, 0xe4572e, 0, 3.1, 0, 11));
  lh.add(cyl(0.52, 0.68, 1.6, 0xf7ead7, 0, 4.8, 0, 11));
  const lampRoom = cyl(0.42, 0.42, 0.65, 0xffd166, 0, 5.9, 0, 10);
  lampRoom.material = glowMat(0xffd166, 2.0); lh.add(lampRoom);
  lh.add(cone(0.66, 0.8, 0x274b8f, 0, 6.6, 0, 10));
  lighthouseBeam = new THREE.Mesh(new THREE.ConeGeometry(1.5, 11, 14, 1, true),
    new THREE.MeshBasicMaterial({ color:0xffe8a3, transparent:true, opacity:0.13,
      blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide }));
  lighthouseBeam.position.set(0, 5.9, 0);
  lighthouseBeam.rotation.z = Math.PI/2 - 0.13;
  lighthouseBeam.position.x = -5.2;
  const beamPivot = new THREE.Group(); beamPivot.position.set(14.5, 0, -17.5);
  lighthouseBeam.position.set(-5.2, 5.9, 0); beamPivot.add(lighthouseBeam);
  dermagaGroup.add(beamPivot); dermagaGroup.userData.beamPivot = beamPivot;
  lh.position.set(14.5, 0, -17.5); dermagaGroup.add(lh);
  for (const [x,z] of [[-6.8,-9.5],[6.8,-9.5],[-9.5,-6],[9.5,-6]])
    dermagaGroup.add(box(0.8, 0.8, 0.8, 0x8a5a3b, x, 0.4, z));
}

for (const grp of [kampungGroup, alunGroup, dermagaGroup])
  grp.traverse(o => { if (o.isMesh) o.castShadow = false; });

/* ---------------- characters ---------------- */
function makeCharacter(typeKey, opts = {}){
  const t = CUSTOMER_TYPES[typeKey] || CUSTOMER_TYPES.worker;
  const g = new THREE.Group();
  const shirt = opts.shirt != null ? opts.shirt : t.color;
  const skin = opts.skin != null ? opts.skin : t.skin;
  const pants = pick(PANTS);
  // legs + shoes
  const legL = cyl(0.115, 0.13, 0.72, pants, -0.15, 0.4, 0, 8);
  const legR = cyl(0.115, 0.13, 0.72, pants, 0.15, 0.4, 0, 8);
  g.add(legL, legR);
  g.add(box(0.2, 0.1, 0.34, 0x2b2118, -0.15, 0.05, 0.05));
  g.add(box(0.2, 0.1, 0.34, 0x2b2118, 0.15, 0.05, 0.05));
  // body (rounded)
  const body = cyl(0.34, 0.42, 0.82, shirt, 0, 1.16, 0, 16); g.add(body);
  const belly = sph(0.4, shirt, 0, 0.82, 0, 11, 8); belly.scale.y = 0.72; g.add(belly);
  const chest = sph(0.36, shirt, 0, 1.5, 0, 11, 8); chest.scale.y = 0.8; g.add(chest);
  // arms (pivot at shoulder)
  function arm(side){
    const pivot = new THREE.Group(); pivot.position.set(0.42 * side, 1.48, 0);
    const a = cyl(0.095, 0.085, 0.66, shirt, 0, -0.3, 0, 8); pivot.add(a);
    const hand = sph(0.1, skin, 0, -0.66, 0, 8, 6); pivot.add(hand);
    pivot.rotation.z = side * 0.16;
    g.add(pivot); return pivot;
  }
  const armL = arm(-1), armR = arm(1);
  // head + face
  const head = sph(0.31, skin, 0, 1.98, 0, 20, 15); g.add(head);
  const nose = sph(0.055, skin, 0, 1.94, 0.3, 7, 5); g.add(nose);
  for (const dx of [-0.11, 0.11]){
    const eye = sph(0.035, 0x241a12, dx, 2.04, 0.285, 6, 5); eye.castShadow = false; g.add(eye);
  }
  const smile = new THREE.Mesh(cachedGeo('smile', () => new THREE.TorusGeometry(0.09, 0.02, 7, 14, Math.PI)),
    mat(0x7a3b2e, 0.6));
  smile.position.set(0, 1.88, 0.29); smile.rotation.z = Math.PI; g.add(smile);
  // angry brows (hidden until patience runs low; mood system rotates them in)
  const brows = [];
  for (const dx of [-0.11, 0.11]){
    const brow = box(0.13, 0.032, 0.03, 0x2b1a10, dx, 2.13, 0.295);
    brow.castShadow = false; brow.visible = false; g.add(brow); brows.push(brow);
  }
  for (const dx of [-0.19, 0.19]){
    const cheek = sph(0.055, 0xf2a0a0, dx, 1.9, 0.25, 7, 5); cheek.castShadow = false; g.add(cheek);
  }
  // hair / hat variants
  const hat = opts.hat || t.hat;
  if (hat === 'cap'){
    const capTop = sph(0.325, 0xe4572e, 0, 2.1, 0, 12, 8); capTop.scale.y = 0.62; g.add(capTop);
    const brim = cyl(0.24, 0.26, 0.05, 0xc64a24, 0, 2.12, 0.34, 10); brim.scale.z = 1.25; g.add(brim);
  } else if (hat === 'helmet'){
    const helm = sph(0.345, 0xf7c948, 0, 2.08, 0, 12, 8); helm.scale.y = 0.78; g.add(helm);
    g.add(cyl(0.38, 0.38, 0.05, 0xe8b04b, 0, 2.04, 0, 14));
  } else if (hat === 'hijab'){
    const scarf = sph(0.37, 0xff8fa3, 0, 1.99, -0.03, 13, 10); scarf.scale.set(1, 1.18, 1); g.add(scarf);
    const face = sph(0.29, skin, 0, 1.98, 0.07, 13, 10); g.add(face);
    for (const dx of [-0.1, 0.1]){
      const eye = sph(0.033, 0x241a12, dx, 2.04, 0.34, 6, 5); eye.castShadow = false; g.add(eye);
    }
    const drape = cyl(0.3, 0.48, 0.62, 0xff8fa3, 0, 1.52, -0.04, 11); g.add(drape);
    // small companion kid for families
    const kid = new THREE.Group();
    kid.add(cyl(0.2, 0.26, 0.55, 0xf7c948, 0, 0.62, 0, 9));
    kid.add(sph(0.21, 0xffdbac, 0, 1.12, 0, 11, 8));
    const kh = sph(0.22, 0x3a2a20, 0, 1.2, -0.02, 10, 7); kh.scale.y = 0.65; kid.add(kh);
    kid.add(cyl(0.07, 0.08, 0.4, 0x33415e, -0.09, 0.2, 0, 7));
    kid.add(cyl(0.07, 0.08, 0.4, 0x33415e, 0.09, 0.2, 0, 7));
    kid.position.set(0.62, 0, 0.18); g.add(kid);
    g.userData.kid = kid;
  } else if (hat === 'glasses'){
    const hair = sph(0.325, 0x4a3566, 0, 2.12, -0.03, 12, 8); hair.scale.y = 0.66; g.add(hair);
    for (const dx of [-0.12, 0.12]){
      const lens = new THREE.Mesh(cachedGeo('lens', () => new THREE.TorusGeometry(0.085, 0.016, 6, 14)), mat(0x241a12, 0.4));
      lens.position.set(dx, 2.04, 0.3); g.add(lens);
    }
    g.add(box(0.1, 0.025, 0.03, 0x241a12, 0, 2.06, 0.3));
    const bow = cone(0.09, 0.2, 0xf7c948, 0, 1.62, 0.34, 4); bow.rotation.z = Math.PI/2; g.add(bow);
    const bow2 = cone(0.09, 0.2, 0xf7c948, 0, 1.62, 0.34, 4); bow2.rotation.z = -Math.PI/2; g.add(bow2);
  } else if (hat === 'tourist'){
    const hair = sph(0.325, 0xd9a05b, 0, 2.12, -0.03, 12, 8); hair.scale.y = 0.66; g.add(hair);
    const shades = box(0.46, 0.11, 0.05, 0x14141f, 0, 2.05, 0.3); g.add(shades);
    const cam = box(0.3, 0.2, 0.14, 0x2b2b38, 0, 1.34, 0.4); g.add(cam);
    const lens = cyl(0.07, 0.07, 0.07, 0x8ecae6, 0, 1.34, 0.49, 10); lens.rotation.x = Math.PI/2; g.add(lens);
    const pack = box(0.52, 0.68, 0.26, 0xe4572e, 0, 1.22, -0.42); g.add(pack);
    g.add(box(0.4, 0.2, 0.05, 0xf7c948, 0, 1.5, -0.56));
  } else if (hat === 'bun'){
    const hair = sph(0.33, 0xd8d3cc, 0, 2.1, -0.04, 12, 8); hair.scale.y = 0.72; g.add(hair);
    g.add(sph(0.16, 0xd8d3cc, 0, 2.38, -0.12, 9, 7));
    for (const dx of [-0.12, 0.12]){
      const lens = new THREE.Mesh(cachedGeo('lens', () => new THREE.TorusGeometry(0.085, 0.016, 6, 14)), mat(0x6e5233, 0.4));
      lens.position.set(dx, 2.04, 0.3); g.add(lens);
    }
    const shawl = cyl(0.36, 0.52, 0.5, 0x8e44ad, 0, 1.42, -0.02, 11); g.add(shawl);
    const bag = box(0.34, 0.4, 0.16, 0x7a4a2b, 0.55, 0.85, 0.1); g.add(bag);
  } else if (hat === 'chef'){
    const band = cyl(0.325, 0.335, 0.2, 0xffffff, 0, 2.16, 0, 13); g.add(band);
    const puff = sph(0.36, 0xffffff, 0, 2.42, 0, 12, 9); puff.scale.y = 0.85; g.add(puff);
    const puff2 = sph(0.26, 0xffffff, 0.2, 2.34, 0.1, 10, 7); g.add(puff2);
    const puff3 = sph(0.26, 0xffffff, -0.2, 2.34, -0.05, 10, 7); g.add(puff3);
    g.add(box(0.62, 0.78, 0.05, 0xf7ead7, 0, 1.12, 0.37));   // apron
    g.add(box(0.62, 0.09, 0.055, 0xe4572e, 0, 1.46, 0.37));
  } else {
    const hair = sph(0.325, pick([0x2b2118,0x3a2a20,0x1d1438]), 0, 2.11, -0.03, 12, 8);
    hair.scale.y = 0.68; g.add(hair);
  }
  const blob = new THREE.Mesh(cachedGeo('blob', () => new THREE.CircleGeometry(0.46, 18)),
    new THREE.MeshBasicMaterial({ color:0x000000, transparent:true, opacity:0.3, depthWrite:false }));
  blob.rotation.x = -Math.PI/2; blob.position.y = 0.03; g.add(blob);
  g.traverse(o => { if (o.isMesh) o.castShadow = false; });
  body.castShadow = head.castShadow = legL.castShadow = legR.castShadow = true;
  g.userData.parts = { armL, armR, legL, legR, head, body, blob, smile, brows };
  return g;
}

/* player stall + cook + grill */
const playerStall = makeStall(LOCATIONS[0].canopy, 1.18, '★ PASAR MALAM RUSH ★');
playerStall.position.set(0, 0, -2.9);
scene.add(playerStall);
const cook = makeCharacter('worker', { hat:'chef', shirt:0xe4572e, skin:0xe0ac69 });
cook.position.set(0, 0.12, -3.35); cook.scale.setScalar(1.08);
scene.add(cook);
/* grill on the counter */
const grill = new THREE.Group();
grill.add(box(1.7, 0.34, 0.72, 0x333340, 0, 0, 0, 0.5));
grill.add(box(1.56, 0.07, 0.6, 0x1d1d26, 0, 0.2, 0, 0.4));
const coals = [];
for (let i = 0; i < 9; i++){
  const c = sph(0.09, 0xff6b35, -0.65 + i * 0.16, 0.26, rand(-0.18, 0.18), 7, 5);
  c.material = glowMat(0xff6b35, 0.55); c.castShadow = false; grill.add(c); coals.push(c);
}
const skewers = new THREE.Group();
for (let i = 0; i < 5; i++){
  const sk = new THREE.Group();
  const stick = cyl(0.016, 0.016, 0.85, 0xd9b380, 0, 0, 0, 5);
  stick.rotation.x = Math.PI/2; sk.add(stick);
  for (let j = 0; j < 3; j++)
    sk.add(box(0.15, 0.13, 0.15, j % 2 ? 0xc65b4e : 0xa84a2e, 0, 0.03, -0.22 + j * 0.2));
  sk.position.set(-0.56 + i * 0.28, 0.34, 0.05);
  skewers.add(sk);
}
grill.add(skewers);
const flames = [];
for (let i = 0; i < 6; i++){
  const f = cone(0.11, 0.42, 0xff8c42, -0.6 + i * 0.24, 0.42, rand(-0.15, 0.15), 7);
  f.material = glowMat(0xff8c42, 1.9); f.castShadow = false; f.visible = false;
  grill.add(f); flames.push(f);
}
grill.position.set(1.55, 1.72, -2.05);
scene.add(grill);
/* cook's hand fan (animated while grilling) */
const fan = new THREE.Group();
fan.add(cyl(0.025, 0.025, 0.42, 0x8a5a3b, 0, 0.1, 0, 6));
const fanBlade = box(0.44, 0.4, 0.03, 0xf7c948, 0, 0.46, 0); fan.add(fanBlade);
fan.position.set(0, -0.68, 0.08);
cook.userData.parts.armR.add(fan);
/* menu board with prices on the stall front */
{
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 384;
  const cx = cv.getContext('2d');
  cx.fillStyle = '#2b2118'; cx.fillRect(0, 0, 512, 384);
  cx.strokeStyle = '#f7c948'; cx.lineWidth = 8; cx.strokeRect(12, 12, 488, 360);
  cx.fillStyle = '#ffd166'; cx.font = 'bold 54px "Trebuchet MS", sans-serif';
  cx.textAlign = 'center'; cx.fillText('MENU', 256, 72);
  cx.font = 'bold 40px "Trebuchet MS", sans-serif'; cx.fillStyle = '#f7ead7';
  ['Sate Ayam  25', 'Bakso  32', 'Es Teh  12', 'Pisang  22'].forEach((line, i) =>
    cx.fillText(line, 256, 150 + i * 58));
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.86),
    new THREE.MeshBasicMaterial({ map:tex }));
  board.position.set(-2.7, 1.12, -1.5); board.rotation.y = 0.22; board.scale.setScalar(1.25); scene.add(board);
  const legB = box(0.07, 0.7, 0.07, 0x5b3a29, -2.55, 0.35, -1.68); scene.add(legB);
}
/* steaming broth pots on the counter */
const steamPots = [];
for (const px of [-0.85, 0.15]){
  const pot = cyl(0.34, 0.3, 0.42, 0x8a93a6, px, 1.82, -2.15, 13);
  pot.material = new THREE.MeshStandardMaterial({ color:0x9aa3b5, roughness:0.35, metalness:0.65 });
  scene.add(pot);
  const soup = cyl(0.3, 0.3, 0.04, 0xe8b04b, px, 2.04, -2.15, 13); scene.add(soup);
  steamPots.push(px);
}
/* banana bunch hanging from the canopy */
{
  const bunch = new THREE.Group();
  for (let i = 0; i < 6; i++){
    const b = cyl(0.045, 0.07, 0.42, 0xf7d154, Math.cos(i) * 0.13, -0.2, Math.sin(i) * 0.13, 7);
    b.rotation.z = Math.cos(i) * 0.45; b.rotation.x = Math.sin(i) * 0.45; bunch.add(b);
  }
  bunch.position.set(2.5, 3.15, -1.55); scene.add(bunch);
}
/* ingredient crates on counter */
for (let i = 0; i < 4; i++){
  const crate = box(0.52, 0.3, 0.52, 0x8a5a3b, -2.15 + i * 0.62, 1.68, -2.1);
  scene.add(crate);
  for (let j = 0; j < 4; j++)
    scene.add(sph(0.11, pick([0xe4572e,0xf7c948,0x7bc96f,0xff8fa3]),
      -2.15 + i * 0.62 + rand(-0.13, 0.13), 1.9, -2.1 + rand(-0.13, 0.13), 8, 6));
}
/* stools + tables foreground sides */
for (const [x,z] of [[-6.4,3.6],[6.4,3.6],[-7.6,1.4],[7.6,1.4]]){
  scene.add(cyl(0.55, 0.55, 0.09, 0x96603a, x, 0.78, z, 12));
  scene.add(cyl(0.09, 0.12, 0.75, 0x5b3a29, x, 0.38, z, 8));
  scene.add(cyl(0.3, 0.34, 0.5, 0xe4572e, x + 0.85, 0.25, z + 0.3, 10));
  scene.add(cyl(0.3, 0.34, 0.5, 0x12808c, x - 0.85, 0.25, z - 0.2, 10));
}

/* background crowd wanderers */
const crowd = [];
const CROWD_SHIRTS = [0x4e9af1, 0xf18c4e, 0x7bc96f, 0xff8fa3, 0xf7c948, 0x14b8a6, 0xc65d8f, 0x8ecae6];
for (let i = 0; i < 7; i++){
  const type = pick(['student','worker','family','tourist','grandma']);
  const c = makeCharacter(type, { hat:pick(['cap','helmet','hijab','hair','hair','tourist','bun']),
    shirt:pick(CROWD_SHIRTS) });
  c.scale.setScalar(rand(0.86, 1.0));
  c.traverse(o => { if (o.isMesh) o.castShadow = false; });
  if (Math.random() < 0.45){   // shopping bag
    const bag = box(0.34, 0.42, 0.18, pick([0xf7ead7,0xff8fa3,0x8ce8c3]), 0, -0.85, 0.05);
    c.userData.parts.armL.add(bag);
  }
  if (Math.random() < 0.3){    // balloon on a string
    const bal = sph(0.24, pick(bulbCols), 0, 0.55, 0, 10, 8);
    bal.material = glowMat(bal.material.color.getHex(), 0.55); bal.scale.y = 1.18;
    const holder = new THREE.Group(); holder.position.set(0, -0.68, 0.05);
    holder.add(cyl(0.008, 0.008, 0.55, 0xffffff, 0, 0.27, 0, 4));
    holder.add(bal); c.userData.parts.armR.add(holder);
    c.userData.balloon = bal;
  }
  const lane = pick([-6.1, -6.7, 6.1, 6.7]);
  c.position.set(lane, 0, rand(-7, 3.4));
  scene.add(c);
  crowd.push({ mesh:c, lane, dir:Math.random() < 0.5 ? 1 : -1, speed:rand(0.5, 0.95),
    phase:rand(0, 6), pauseT:0, nextPause:rand(4, 14) });
}

/* rain */
const RAIN_N = 900;
const rainPos = new Float32Array(RAIN_N * 3);
for (let i = 0; i < RAIN_N; i++){
  rainPos[i*3] = rand(-16, 16); rainPos[i*3+1] = rand(0, 13); rainPos[i*3+2] = rand(-12, 7);
}
const rainGeo = new THREE.BufferGeometry();
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({
  color:0xa8d8ea, size:0.09, transparent:true, opacity:0.75 }));
rain.visible = false; scene.add(rain);

/* particles: smoke / fireworks / sparkles (pooled points) */
class ParticlePool {
  constructor(n, size, additive = true){
    this.n = n; this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 3);
    this.vel = new Float32Array(n * 3); this.life = new Float32Array(n);
    this.maxLife = new Float32Array(n); this.grav = new Float32Array(n);
    this.baseCol = new Float32Array(n * 3); this.head = 0; this.active = 0;
    for (let i = 0; i < n; i++) this.pos[i*3+1] = -50;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({
      size, vertexColors:true, transparent:true, opacity:0.95, depthWrite:false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
    this.points.frustumCulled = false;
    scene.add(this.points);
  }
  spawn(x, y, z, vx, vy, vz, life, color, grav = 0){
    const i = this.head; this.head = (this.head + 1) % this.n;
    if (this.life[i] <= 0) this.active++;
    this.pos.set([x, y, z], i * 3); this.vel.set([vx, vy, vz], i * 3);
    const c = new THREE.Color(color);
    this.baseCol.set([c.r, c.g, c.b], i * 3);
    this.life[i] = life; this.maxLife[i] = life; this.grav[i] = grav;
  }
  update(dt){
    if (this.active <= 0) return;
    for (let i = 0; i < this.n; i++){
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0){ this.active--; this.pos[i*3+1] = -50; this.col.set([0,0,0], i*3); continue; }
      this.vel[i*3+1] -= this.grav[i] * dt;
      this.pos[i*3] += this.vel[i*3] * dt;
      this.pos[i*3+1] += this.vel[i*3+1] * dt;
      this.pos[i*3+2] += this.vel[i*3+2] * dt;
      const f = Math.min(1, this.life[i] / this.maxLife[i] * 1.6);
      this.col[i*3] = this.baseCol[i*3] * f;
      this.col[i*3+1] = this.baseCol[i*3+1] * f;
      this.col[i*3+2] = this.baseCol[i*3+2] * f;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
}
const sparks = new ParticlePool(700, 0.14, true);
const smoke = new ParticlePool(260, 0.34, false);
smoke.points.material.opacity = 0.32;
function fireworkBurst(){
  const x = rand(-11, 11), y = rand(7.5, 11), z = rand(-19, -13);
  const col = pick(bulbCols);
  sfx.firework();
  for (let i = 0; i < 46; i++){
    const a = rand(0, Math.PI * 2), e = rand(-1, 1), sp = rand(1.6, 3.6);
    const horiz = Math.sqrt(1 - e * e);
    sparks.spawn(x, y, z, Math.cos(a) * horiz * sp, e * sp, Math.sin(a) * horiz * sp * 0.4,
      rand(0.8, 1.5), col, 1.7);
  }
}


/* Collapse ~180 individual bulb/lantern meshes into 3 InstancedMeshes
   (always / extra-lights / kampung trees) so software renderers stay fast.
   Ferris-wheel bulbs keep their meshes because they rotate with the wheel. */
const bulbSets = [];
{
  scene.updateMatrixWorld(true);
  const groups = { always:[], extra:[], kampung:[] };
  for (const b of bulbs){
    let node = b.mesh, set = 'always', skip = false;
    while (node){
      if (node === ferris) { skip = true; break; }
      if (node === extraLights) set = 'extra';
      if (node === kampungGroup) set = 'kampung';
      node = node.parent;
    }
    if (skip){ bulbSets.push({ single:b }); continue; }
    const wp = new THREE.Vector3(); b.mesh.getWorldPosition(wp);
    const ws = new THREE.Vector3(); b.mesh.getWorldScale(ws);
    groups[set].push({ pos:wp, scale:ws, color:b.mesh.material.color.getHex(),
      phase:b.phase, base:b.base, mesh:b.mesh });
  }
  const dummy = new THREE.Object3D();
  for (const [name, list] of Object.entries(groups)){
    if (!list.length) continue;
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 8, 6),
      new THREE.MeshBasicMaterial({ toneMapped:false }), list.length);
    list.forEach((b, i) => {
      dummy.position.copy(b.pos);
      dummy.scale.set(b.scale.x * (b.mesh.geometry.parameters?.radius ? b.mesh.geometry.parameters.radius / 0.1 : 0.85),
        b.scale.y * (b.mesh.geometry.parameters?.radius ? b.mesh.geometry.parameters.radius / 0.1 : 0.85),
        b.scale.z * (b.mesh.geometry.parameters?.radius ? b.mesh.geometry.parameters.radius / 0.1 : 0.85));
      dummy.rotation.set(0,0,0); dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
      im.setColorAt(i, new THREE.Color(b.color));
      if (b.mesh.parent) b.mesh.parent.remove(b.mesh);
    });
    im.instanceMatrix.needsUpdate = true;
    if (name === 'extra') extraLights.add(im);
    else if (name === 'kampung') kampungGroup.add(im);
    else scene.add(im);
    bulbSets.push({ im, list, name });
  }
}
const _bulbCol = new THREE.Color();
function updateBulbs(t){
  const c = _bulbCol;
  for (const set of bulbSets){
    if (set.single){
      const b = set.single;
      b.mesh.material.emissiveIntensity = b.base * (0.78 + 0.3 * Math.sin(t * 2.2 + b.phase));
      continue;
    }
    if (set.name === 'extra' && !extraLights.visible) continue;
    if (set.name === 'kampung' && !kampungGroup.visible) continue;
    set.list.forEach((b, i) => {
      const f = b.base * (0.62 + 0.3 * Math.sin(t * 2.2 + b.phase));
      c.setHex(b.color).multiplyScalar(f);
      set.im.setColorAt(i, c);
    });
    if (set.im.instanceColor) set.im.instanceColor.needsUpdate = true;
  }
}

/* ---------------- game state + logic (same numbers as v1.2) ---------------- */
const G = {
  state:'title',           // title | playing | paused | summary | shop
  night:1, bank:0, upgrades:{}, reputation:0,
  locationId:'kampung', weather:'clear', nextWeather:null, nextLocationId:null,
  timeLeft:180, coins:0, served:0, lost:0, penalty:0, combo:0, bestCombo:0, serveQueued:false,
  customers:[], selected:null, dish:null, spawnTimer:0.6,
  tutorialStep:99, elapsed:0, banked:false, nightStars:0,
  thunderTimer:8, fireworkTimer:2, smokeTimer:0,
  special:null, eventTimer:55, rushT:0, royalBonus:false,
};
const loc = () => LOCATIONS.find(l => l.id === G.locationId) || LOCATIONS[0];
const wth = () => WEATHERS[G.weather] || WEATHERS.clear;
const upg = id => G.upgrades[id] || 0;
const spawnInterval = () => Math.max(2.2, (7.5 - (G.night - 1) * 0.7) * loc().spawnMult * wth().spawnMult * (G.rushT > 0 ? 0.45 : 1));
const patienceMult = () => loc().patienceMult * wth().patienceMult;
const availableIngredients = () => INGREDIENTS.filter(i => !i.unlock || upg(i.unlock) > 0);
const menuIds = () => Object.values(RECIPES).filter(r => !r.unlock || upg(r.unlock) > 0).map(r => r.id);
function effPrice(recipe){
  let m = (1 + 0.10 * upg('pricing')) * loc().priceMult;
  if (G.special === recipe.id) m *= 1.3;   // tonight's Menu Andalan
  if (G.weather === 'rain' && recipe.warm) m *= 1.5;
  if (G.weather === 'festive') m *= 1.1;
  return Math.round(recipe.price * m);
}
const tipMult = () => (1 + 0.25 * upg('tips')) * (1 + Math.min(0.30, G.reputation * 0.02)) * wth().tipMult;
const perfectZone = () => [70 - 3 * upg('grill'), 85 + 2 * upg('grill')];
const comboMult = () => Math.min(3, 1 + G.combo * 0.1);
const nightTarget = () => Math.round((260 + (G.night - 1) * 90) * loc().targetMult);
const currentRecipe = () => (G.selected && G.selected.order.length) ? RECIPES[G.selected.order[0]] : null;
const SLOT_X = i => -4.2 + i * 2.8;
const QUEUE_Z = 0.55;

/* ---------------- DOM UI ---------------- */
const ui = {
  hudNight:$('hudNight'), hudCoins:$('hudCoins'), hudCombo:$('hudCombo'), hudServed:$('hudServed'),
  hudTime:$('hudTime'), timerFill:$('timerFill'), placePill:$('placePill'), banner:$('banner'),
  tutorial:$('tutorial'), stationTitle:$('stationTitle'), ingredients:$('ingredients'),
  dishText:$('dishText'), dishSteps:$('dishSteps'), grillBar:$('grillBar'),
  serveBtn:$('serveBtn'), trashBtn:$('trashBtn'), bubbles:$('bubbles'), popups:$('popups'),
  overlayRoot:$('overlayRoot'),
};
let ingBtns = {};
function buildIngredients(){
  ui.ingredients.innerHTML = ''; ingBtns = {};
  availableIngredients().forEach((ing, i) => {
    const b = document.createElement('button');
    b.className = 'ing'; b.dataset.id = ing.id;
    b.innerHTML = `<span class="ic">${ing.icon}</span><span class="nm">${ing.name}</span>` +
      `<span class="ky">${i < 9 ? i + 1 : (i === 9 ? '0' : '-')}</span>`;
    b.addEventListener('pointerdown', e => { e.preventDefault(); sfx.ensure(); clickIngredient(ing.id); });
    ui.ingredients.appendChild(b);
    ingBtns[ing.id] = b;
  });
}
function buildGrillZones(){
  const [plo, phi] = perfectZone();
  // Simple bar: one neutral track, muted "good" shoulders, one gold PERFECT zone.
  const zones = [[55,plo,'#8a84ad'],[plo,phi,'#f7c948'],[phi,95,'#8a84ad']];
  ui.grillBar.innerHTML = zones.map(([a,b,c]) =>
    `<div class="zone" style="left:${a}%;width:${b-a}%;background:${c}"></div>`).join('') +
    '<div id="needle" style="left:0%"></div>';
}
ui.grillBar.addEventListener('pointerdown', e => { e.preventDefault(); sfx.ensure(); stopGrill(); });
/* Serve/trash fire on pointerdown, exactly like the ingredient buttons.
   The old 'click' handler felt stuck on touch: a tap that slid a few px,
   or a second tap while the button was repainting, never produced a click.
   pointerdown + preventDefault fires on first contact, mouse and touch. */
function pressFeedback(btn){
  btn.classList.remove('btnShake'); void btn.offsetWidth;
}
ui.serveBtn.addEventListener('pointerdown', e => {
  e.preventDefault(); sfx.ensure(); pressServe();
});
ui.trashBtn.addEventListener('pointerdown', e => {
  e.preventDefault(); sfx.ensure(); trash();
});
function pressServe(){
  if (G.state !== 'playing') return;
  if (!G.dish){
    pressFeedback(ui.serveBtn); ui.serveBtn.classList.add('btnShake');
    flashStation(G.selected ? 'Cook the dish first — click the glowing ingredients!'
                             : 'Pick a customer first!');
    sfx.bad(); return;
  }
  if (G.dish.phase === 'build'){
    pressFeedback(ui.serveBtn); ui.serveBtn.classList.add('btnShake');
    flashStation('Dish not finished yet — follow the recipe steps!');
    sfx.bad(); return;
  }
  if (G.dish.phase === 'grill'){
    // One press = stop the bar NOW (needle freezes at the value on screen,
    // synchronously in this pointerdown handler, before the next frame can
    // move it) and serve in the same tick. No queue, no timer delay.
    G.serveQueued = false;
    stopGrill();
    serve();
    return;
  }
  serve();
}
$('pauseBtn').addEventListener('click', () => { sfx.ensure(); togglePause(); });
$('muteBtn').addEventListener('click', e => {
  sfx.ensure(); sfx.setMuted(!sfx.muted);
  e.currentTarget.textContent = sfx.muted ? '🔇' : '🔊';
  e.currentTarget.title = sfx.muted ? 'Unmute sound' : 'Mute sound';
});

const _hudCache = {};
function refreshHUD(){
  const set = (k, el, v) => { if (_hudCache[k] !== v){ _hudCache[k] = v; el.textContent = v; } };
  set('night', ui.hudNight, `Night ${G.night}  ★${G.reputation}`);
  set('coins', ui.hudCoins, `🪙 ${G.coins} / ${nightTarget()}`);
  set('combo', ui.hudCombo, G.combo >= 2 ? `🔥 Combo ×${comboMult().toFixed(1)} (${G.combo})` : '');
  set('served', ui.hudServed, `Served ${G.served} · Lost ${G.lost}`);
  const s = Math.max(0, Math.ceil(G.timeLeft));
  set('time', ui.hudTime, Math.floor(s/60) + ':' + String(s%60).padStart(2,'0'));
  const frac = clamp(G.timeLeft / 180, 0, 1);
  const wPct = Math.round(frac * 200) / 2;
  if (_hudCache.timerW !== wPct){ _hudCache.timerW = wPct; ui.timerFill.style.width = wPct + '%'; }
  const tCol = frac > 0.25 ? '#ffd166' : '#e74c3c';
  if (_hudCache.timerC !== tCol){ _hudCache.timerC = tCol; ui.timerFill.style.background = tCol; }
}
function refreshPlacePill(){
  const effect = G.weather === 'rain' ? 'warm dishes +50% · tips +50%'
    : G.weather === 'festive' ? 'prices +10% · tips +30%' : 'normal crowd';
  const sp = G.special && RECIPES[G.special]
    ? `   ⭐ Menu Andalan: ${RECIPES[G.special].icon} ${RECIPES[G.special].name} +30%` : '';
  ui.placePill.textContent = `📍 ${loc().icon} ${loc().name}   ${wth().icon} ${wth().name} — ${effect}${sp}`;
}
let bannerTimer = null;
function showBanner(){
  ui.banner.querySelector('h2').textContent = `${loc().icon} Night ${G.night} · ${loc().name}`;
  ui.banner.querySelector('p').textContent = `${wth().icon} ${wth().desc}` +
    (G.special ? `  ⭐ Menu Andalan tonight: ${RECIPES[G.special].name} (+30%)!` : '');
  ui.banner.style.opacity = '1';
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { ui.banner.style.opacity = '0'; }, 2700);
}
const TUT_STEPS = [
  '👆 Click a customer to take their order',
  '🧂 Click the glowing ingredient next — follow the recipe order! (keys 1–9 too)',
  '🔥 Press SERVE (or SPACE) to stop the bar in the gold zone!',
  '🍽 SERVE fast! 😠 Angry customers pay no tip — 🤬 walk-aways cost coins!',
];
function updateTutorial(){
  const show = G.tutorialStep < TUT_STEPS.length && G.state === 'playing';
  ui.tutorial.textContent = show ? TUT_STEPS[G.tutorialStep] : '';
  ui.tutorial.classList.toggle('hidden', !show);
}
function flashStation(msg){
  ui.stationTitle.textContent = msg;
  ui.stationTitle.classList.remove('pop'); void ui.stationTitle.offsetWidth;
  ui.stationTitle.classList.add('pop');
}
function refreshStation(){
  const recipe = currentRecipe();
  if (!G.selected || !recipe){
    ui.stationTitle.textContent = 'Waiting for customers… 🌙';
    ui.dishText.textContent = '— no dish —'; ui.dishSteps.textContent = '';
  } else {
    ui.stationTitle.textContent = `${G.selected.type.name} wants: ` +
      G.selected.order.map(r => `${RECIPES[r].icon} ${RECIPES[r].name} (${effPrice(RECIPES[r])}🪙)`).join('  +  ');
    if (!G.dish){
      ui.dishText.textContent = `${recipe.icon} ${recipe.name} — next: ${ING[recipe.steps[0]].name}`;
      ui.dishSteps.textContent = recipe.steps.map(s => ING[s].icon).join(' → ');
    } else if (G.dish.phase === 'build'){
      ui.dishText.textContent = `${recipe.icon} ${recipe.name} — next: ${ING[recipe.steps[G.dish.step]].name}`;
      ui.dishSteps.textContent = recipe.steps.map((s,i) => i < G.dish.step ? '✅' : ING[s].icon).join(' → ');
    } else if (G.dish.phase === 'grill'){
      ui.dishText.textContent = `${recipe.icon} ${recipe.name} — GRILLING!`;
      ui.dishSteps.textContent = 'SERVE stops the bar instantly!';
    } else {
      const label = { perfect:'⭐ PERFECT!', good:'👍 Good', under:'🥶 Undercooked', burnt:'🔥 Burnt!' }[G.dish.quality];
      ui.dishText.textContent = `${recipe.icon} ${recipe.name} — ${label}`;
      ui.dishSteps.textContent = 'Click SERVE or press Enter';
    }
  }
  const want = (recipe && (!G.dish || G.dish.phase === 'build'))
    ? recipe.steps[G.dish ? G.dish.step : 0] : null;
  for (const [id, btn] of Object.entries(ingBtns))
    btn.classList.toggle('want', id === want);
  const serveReady = !!(G.dish && (G.dish.phase === 'done' || G.dish.phase === 'grill'));
  ui.serveBtn.classList.toggle('ready', serveReady);
  ui.serveBtn.classList.remove('queued');
  ui.serveBtn.textContent = (G.dish && G.dish.phase === 'grill') ? '🍽 STOP + SERVE!'
    : serveReady ? '🍽 SERVE! ⏎' : 'SERVE ⏎';
  ui.serveBtn.setAttribute('aria-disabled', serveReady || G.dish ? 'false' : 'true');
  ui.trashBtn.classList.toggle('armed', !!G.dish);
  ui.grillBar.style.visibility = (G.dish && G.dish.phase !== 'build') ? 'visible' : 'hidden';
  ui.grillBar.classList.toggle('frozen', !!(G.dish && G.dish.phase === 'done'));
  updateNeedle();
}
function updateNeedle(){
  const n = document.getElementById('needle');
  if (n && G.dish) n.style.left = clamp(G.dish.needle, 0, 100) + '%';
}
function popup(worldPos, text, color = '#fff', size = 24){
  const el = document.createElement('div');
  el.className = 'popup'; el.textContent = text;
  el.style.color = color; el.style.fontSize = size + 'px';
  ui.popups.appendChild(el);
  popups.push({ el, pos:worldPos.clone(), life:1.25 });
}
const popups = [];
const _proj = new THREE.Vector3();
const _headPos = new THREE.Vector3();
function projectToScreen(pos){
  _proj.copy(pos).project(camera);
  return { x:(_proj.x * 0.5 + 0.5) * window.innerWidth,
           y:(-_proj.y * 0.5 + 0.5) * window.innerHeight, behind:_proj.z > 1 };
}

/* ---------------- customers ---------------- */
function spawnCustomer(forceType){
  if (G.customers.length >= 4) return;
  const nightBoost = G.night - 1;
  const pool = [];
  for (const [key, t] of Object.entries(CUSTOMER_TYPES)){
    if (key === 'critic' && G.night < 2) continue;
    let w = t.weight + (loc().mix[key] || 0);
    if (key === 'critic') w += nightBoost * 2 + Math.min(8, Math.floor(G.reputation / 2));
    if (key === 'family') w += Math.min(10, G.reputation);
    w = Math.max(2, w);
    for (let i = 0; i < w; i++) pool.push(key);
  }
  const typeKey = (forceType && CUSTOMER_TYPES[forceType]) ? forceType : pick(pool), t = CUSTOMER_TYPES[typeKey];
  let nItems = t.items[0] + Math.floor(Math.random() * (t.items[1] - t.items[0] + 1));
  if (typeKey === 'family' && G.night >= 4 && Math.random() < 0.3) nItems = 3;
  const menuPool = [];
  for (const id of menuIds()){
    let w = G.weather === 'rain' ? (RECIPES[id].warm ? 26 : 4) : 10;
    if (G.special === id) w += 14;
    for (let i = 0; i < w; i++) menuPool.push(id);
  }
  const order = Array.from({ length:nItems }, () => pick(menuPool));
  const patience = Math.max(20, (t.patience - nightBoost * 3) * rand(0.9, 1.1) *
    (1 + 0.15 * upg('lights')) * patienceMult());

  const mesh = makeCharacter(typeKey);
  mesh.position.set(-9.8, 0, QUEUE_Z);
  scene.add(mesh);
  // selection ring
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.52, 0.66, 26), glowMat(0xffd166, 1.5));
  ring.rotation.x = -Math.PI/2; ring.position.y = 0.04; ring.visible = false;
  mesh.add(ring);
  let umbrella = null;
  if (G.weather === 'rain'){
    umbrella = new THREE.Group();
    const ucol = pick([0xe74c3c, 0x4e9af1, 0xf7c948, 0x7bc96f]);
    const top = cone(0.78, 0.34, ucol, 0, 0, 0, 11); umbrella.add(top);
    umbrella.add(cyl(0.025, 0.025, 0.95, 0x2b2118, 0, -0.55, 0, 6));
    umbrella.position.set(0.18, 2.78, 0); umbrella.rotation.z = 0.12;
    mesh.add(umbrella);
  }
  const bubble = document.createElement('div');
  bubble.className = 'bubble' + (typeKey === 'critic' ? ' critic' : '');
  ui.bubbles.appendChild(bubble);
  const cust = { typeKey, type:t, mesh, ring, umbrella, bubble, order:[...order],
    patience, maxPatience:patience, slot:G.customers.length, leaving:false,
    targetX:SLOT_X(G.customers.length), phase:rand(0, 6.28), walk:1, happyT:0,
    mood:'happy', moodT:0 };
  bubble.addEventListener('pointerdown', e => { e.preventDefault(); sfx.ensure(); selectCustomer(cust); });
  mesh.traverse(o => { o.userData.cust = cust; });
  G.customers.push(cust);
  refreshBubble(cust);
  sfx.pop(cust.targetX);
  if (!G.selected) selectCustomer(cust);
  refreshSelection();
}
function refreshBubble(cust){
  cust.bubble.innerHTML =
    `<div class="mood">${MOOD_EMOJI[cust.mood] || '😊'}</div>` +
    `<div class="icons">${cust.order.map(r => RECIPES[r].icon).join(' ')}</div>` +
    `<div class="names">${({student:'🎒',worker:'👷',family:'👨‍👩‍👧',critic:'🧐',tourist:'📸',grandma:'👵'})[cust.typeKey] || ''} ${cust.order.map(r => RECIPES[r].name).join(' + ')}</div>` +
    `<div class="pat"><div></div></div>`;
  cust.patFill = cust.bubble.querySelector('.pat>div');
  cust.moodEl = cust.bubble.querySelector('.mood');
}
const MOOD_EMOJI = { happy:'😊', waiting:'😐', annoyed:'😠', furious:'🤬' };
function moodOf(cust){
  const f = clamp(cust.patience / cust.maxPatience, 0, 1);
  return f > 0.55 ? 'happy' : f > 0.38 ? 'waiting' : f > 0.18 ? 'annoyed' : 'furious';
}
function applyMood(cust){
  const m = moodOf(cust);
  if (m === cust.mood) return;
  cust.mood = m;
  if (cust.moodEl) cust.moodEl.textContent = MOOD_EMOJI[m];
  cust.bubble.classList.toggle('annoyed', m === 'annoyed');
  cust.bubble.classList.toggle('furious', m === 'furious');
  const parts = cust.mesh.userData.parts;
  if (parts){
    const angry = m === 'annoyed' || m === 'furious';
    if (parts.smile){
      parts.smile.rotation.z = angry ? 0 : Math.PI;      // smile flips to frown
      parts.smile.position.y = angry ? 1.82 : 1.88;
    }
    if (parts.brows) parts.brows.forEach((b, i) => {
      b.visible = angry;
      b.rotation.z = (i === 0 ? -1 : 1) * (m === 'furious' ? 0.55 : 0.35);
    });
  }
  if (m === 'annoyed' || m === 'furious'){
    const p = cust.mesh.position.clone(); p.y = 3.05;
    popup(p, m === 'furious' ? '💢 Hurry up!!' : '😠 …waiting', '#ffb703', 21);
    sfx.angry(cust.mesh.position.x, m === 'furious', true);
  }
}
function relayoutQueue(){
  G.customers.forEach((c, i) => { c.slot = i; c.targetX = SLOT_X(i); });
}
function selectCustomer(cust){
  if (G.state !== 'playing' || cust.leaving) return;
  if (G.dish && G.selected && G.selected !== cust){
    flashStation('Finish or trash the current dish first!');
    return;
  }
  G.selected = cust;
  sfx.click(cust.mesh.position.x);
  if (G.tutorialStep === 0){ G.tutorialStep = 1; updateTutorial(); }
  refreshSelection(); refreshStation();
}
function refreshSelection(){
  for (const c of G.customers){
    const sel = c === G.selected;
    c.ring.visible = sel;
    c.bubble.classList.toggle('sel', sel);
    c.mesh.scale.setScalar(sel ? 1.06 : 1.0);
  }
}
function removeCustomer(cust, happy){
  cust.leaving = true;
  cust.leaveDir = happy ? 1 : -1;
  cust.targetX = happy ? 9.4 : -9.4;
  G.customers = G.customers.filter(c => c !== cust);
  if (G.selected === cust){
    G.selected = G.customers[0] || null;
    G.dish = null;
  }
  cust.bubble.style.transition = 'opacity .35s';
  cust.bubble.style.opacity = '0';
  setTimeout(() => cust.bubble.remove(), 380);
  leaving.push(cust);
  relayoutQueue(); refreshSelection(); refreshStation();
}
const leaving = [];

/* ---------------- cooking ---------------- */
function clickIngredient(id){
  if (G.state !== 'playing') return;
  if (!G.selected){ flashStation('No customer selected!'); return; }
  const recipe = currentRecipe();
  if (!recipe) return;
  if (!G.dish){ G.dish = { recipe:recipe.id, step:0, phase:'build', quality:null, needle:0 }; G.serveQueued = false; }
  if (G.dish.phase !== 'build'){ flashStation('Dish is on the grill — press SERVE to stop + serve!'); return; }
  const expected = recipe.steps[G.dish.step];
  const btn = ingBtns[id];
  if (btn){ btn.style.transform = 'scale(1.14)'; setTimeout(() => btn.style.transform = '', 90); }
  let flash = null;
  if (id === expected){
    G.dish.step++; sfx.good(0, G.dish.step);
    // toss the ingredient into the grill pan
    const ing = ING[id];
    for (let i = 0; i < 7; i++)
      sparks.spawn(grill.position.x + rand(-0.3,0.3), 2.35, grill.position.z + rand(-0.2,0.2),
        rand(-0.5,0.5), rand(0.8,1.6), rand(-0.3,0.3), rand(0.35,0.6), ing.color, 3.2);
    cook.userData.parts.armR.rotation.x = -1.9;
    if (G.dish.step >= recipe.steps.length){
      G.dish.phase = 'grill'; G.dish.needle = 0;
      if (G.tutorialStep < 2){ G.tutorialStep = 2; updateTutorial(); }
      flash = recipe.id === 'esteh' ? 'Stir it! Press SERVE in the gold zone!' : 'On the grill! Press SERVE in the gold zone!';
      smokeBurst();
    }
  } else {
    sfx.bad(); G.combo = 0; shake = 0.35;
    flash = `Wrong ingredient! ${recipe.name} needs ${ING[expected].name} next.`;
  }
  refreshStation(); refreshHUD();
  if (flash) flashStation(flash);
}
function stopGrill(){
  if (!G.dish || G.dish.phase !== 'grill') return;
  // Freeze first, synchronously: phase flips before the next animation
  // frame, so the needle can never move past the press, and the DOM needle
  // is pinned to the exact on-screen value in this same handler.
  const n = clamp(G.dish.needle, 0, 100), [plo, phi] = perfectZone();
  G.dish.needle = n;
  G.dish.quality = n < 55 ? 'under' : n < plo ? 'good' : n <= phi ? 'perfect' : n <= 95 ? 'good' : 'burnt';
  G.dish.phase = 'done';
  updateNeedle();
  if (G.dish.quality === 'perfect'){
    sfx.perfect(0);
    for (let i = 0; i < 26; i++)
      sparks.spawn(grill.position.x + rand(-0.7,0.7), 2.3 + rand(0,0.4), grill.position.z,
        rand(-1,1), rand(1,2.4), rand(-0.4,0.4), rand(0.5,0.95), 0xffd166, 2.4);
  } else if (G.dish.quality === 'good') sfx.good(0, 2);
  else { sfx.bad(); smokeBurst(0x555560); }
  if (G.tutorialStep === 2){ G.tutorialStep = 3; updateTutorial(); }
  G.serveQueued = false;
  refreshStation();   // shows the frozen needle + quality result immediately
}
let _servingDish = null;
function serve(){
  if (G.state !== 'playing' || !G.selected || !G.dish || G.dish.phase !== 'done') return;
  if (_servingDish === G.dish) return;   // double-tap / Enter spam guard
  const cust = G.selected, recipe = RECIPES[G.dish.recipe], q = G.dish.quality;
  if (cust.typeKey === 'critic' && (q === 'burnt' || q === 'under')){
    flashStation('😱 The critic refuses a badly cooked dish! Tap 🗑 Trash and retry.');
    const p = cust.mesh.position.clone(); p.y = 3.15;
    popup(p, '😱 No! Trash it!', '#ff8fa3', 25);
    pressFeedback(ui.serveBtn); ui.serveBtn.classList.add('btnShake');
    sfx.bad(); return;
  }
  _servingDish = G.dish;
  let pay = effPrice(recipe), tip = 0;
  if (q === 'perfect'){ tip = Math.round(cust.type.tip * tipMult()); G.combo++; }
  else if (q === 'good'){ tip = Math.round(cust.type.tip * tipMult() / 2); }
  else { pay = Math.round(pay / 2); G.combo = 0; }
  // Slow service angers people: late dishes earn a reduced / zero tip.
  const patFrac = clamp(cust.patience / cust.maxPatience, 0, 1);
  let lateNote = '';
  if (patFrac <= 0.18 && tip > 0){ tip = 0; lateNote = ' 😠 no tip — too slow!'; }
  else if (patFrac <= 0.38 && tip > 0){ tip = Math.round(tip / 2); lateNote = ' 😐 tip halved — slow'; }
  G.bestCombo = Math.max(G.bestCombo, G.combo);
  let total = Math.round((pay + tip) * comboMult());
  let bonusNote = '';
  if (q === 'perfect' && G.royalBonus){
    G.royalBonus = false; total += 50; bonusNote = ' 👑+50';
  }
  if (q === 'perfect' && G.combo > 0 && G.combo % 5 === 0){
    total += 25; bonusNote += ' 🔥 streak +25';
    for (let i = 0; i < 30; i++)
      sparks.spawn(grill.position.x + rand(-0.8,0.8), 2.6, grill.position.z,
        rand(-1.4,1.4), rand(1.6,3.2), rand(-0.4,0.4), rand(0.6,1.1), pick(bulbCols), 2.6);
  }
  G.coins += total;
  sfx.serveDing(cust.mesh.position.x, q === 'perfect');
  const p = cust.mesh.position.clone(); p.y = 3.1;
  popup(p, `+${total} 🪙` + (q === 'perfect' ? ' PERFECT!' : '') + bonusNote + lateNote,
    q === 'perfect' ? '#ffd166' : '#ffffff', q === 'perfect' ? 30 : 24);
  for (let i = 0; i < 12; i++)
    sparks.spawn(cust.mesh.position.x + rand(-0.4,0.4), 2.2, QUEUE_Z,
      rand(-0.9,0.9), rand(1.6,3), rand(-0.3,0.3), rand(0.55,0.95), 0xf7c948, 4.2);
  cust.order.shift();
  G.dish = null; G.serveQueued = false; _servingDish = null;
  if (G.tutorialStep === 3){ G.tutorialStep = 99; updateTutorial(); }
  if (cust.order.length === 0){
    G.served++;
    cust.happyT = patFrac > 0.18 ? 0.55 : 0;
    const hp = cust.mesh.position.clone(); hp.y = 2.9;
    popup(hp, patFrac > 0.38 ? '💖💖💖' : patFrac > 0.18 ? '😐 finally…' : '😠 about time!',
      patFrac > 0.38 ? '#ff8fa3' : '#ffb703', 22);
    removeCustomer(cust, true);
  } else {
    refreshBubble(cust);
  }
  refreshStation(); refreshHUD();
}
function trash(){
  if (!G.dish){ flashStation('Nothing to trash yet.'); return; }
  G.dish = null; G.combo = 0; G.serveQueued = false; _servingDish = null;
  sfx.bad();
  refreshStation(); refreshHUD();
  flashStation('Dish trashed. Combo reset.');
}
function smokeBurst(color = 0xcfc4e8){
  for (let i = 0; i < 12; i++)
    smoke.spawn(grill.position.x + rand(-0.55,0.55), 2.25, grill.position.z + rand(-0.2,0.2),
      rand(-0.25,0.25), rand(0.9,1.6), rand(-0.15,0.15), rand(0.9,1.7), color, -0.25);
}
let shake = 0;

/* ---------------- random mid-night events (anti-boredom) ---------------- */
function showEventBanner(title, desc){
  ui.banner.querySelector('h2').textContent = title;
  ui.banner.querySelector('p').textContent = desc;
  ui.banner.style.opacity = '1';
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { ui.banner.style.opacity = '0'; }, 3200);
}
function rollEvent(){
  const kinds = ['parade', 'royal', 'breeze', 'star'];
  const kind = pick(kinds);
  if (kind === 'parade'){
    G.rushT = 25;
    showEventBanner('🎺 Parade lewat!', 'A parade passes the market — big crowd for 25 seconds!');
    sfx.perfect();
  } else if (kind === 'royal'){
    G.royalBonus = true;
    showEventBanner('👑 Pelanggan royal!', 'A generous guest is watching — next PERFECT dish earns +50 bonus coins!');
    sfx.coin();
  } else if (kind === 'breeze'){
    for (const c of G.customers) c.patience = Math.min(c.maxPatience, c.patience + 8);
    showEventBanner('🍃 Angin segar!', 'A cool breeze calms the queue — everyone gains +8s patience.');
    sfx.good();
  } else {
    const guest = Math.random() < 0.5 ? 'critic' : 'tourist';
    if (G.customers.length < 4) spawnCustomer(guest);
    showEventBanner('⭐ Bintang tamu!', guest === 'critic'
      ? 'A famous food critic just joined the queue — impress them!'
      : 'A tourist with a camera joined the queue — big tips!');
    sfx.pop();
  }
}

/* ---------------- flow / overlays ---------------- */
function setOverlay(html){
  ui.overlayRoot.innerHTML = html ? `<div class="overlay">${html}</div>` : '';
  return ui.overlayRoot.firstElementChild;
}
function showTitle(){
  G.state = 'title';
  const o = setOverlay(`
    <div class="overlay" id="titleOverlay"><div class="panel">
      <div style="font-size:64px">🏮</div>
      <h1>PASAR MALAM RUSH</h1>
      <p>Run the busiest satay stall at the Indonesian night market — now in 3D!</p>
      <p style="color:#ffe8a3">🍢 Click ingredients in recipe order · 🔥 stop the grill in the gold zone · 🍽 serve fast — 😠 angry customers pay no tip, 🤬 walk-aways cost coins!</p>
      <p style="color:#d8ccff">Mouse + keyboard · Keys 1–9 ingredients · Space grill · Enter serve · P pause</p>
      <p style="color:#8ce8c3">🛒 Between nights: spend coins on upgrades, new menu items &amp; reputation stars!</p>
      <p style="color:#8ecae6">📍 Earn ★ to unlock Alun-Alun Kota &amp; the harbour dock · 🌧️ mind the weather forecast!</p>
      <p style="color:#ff8fa3">⭐ Nightly Menu Andalan (+30%) · 🎺 random events: parades, royal guests &amp; star visitors!</p>
      <p style="color:#8ce8c3">🔊 Sound on recommended — calm Sundanese suling over soft gamelan, crowd &amp; grill sizzle (headphones best) · 🔊 button mutes</p>
      <div class="rowBtns"><button class="bigBtn" id="startBtn">▶&nbsp; OPEN THE STALL</button></div>
    </div></div>`);
  o.querySelector('#startBtn').addEventListener('click', () => {
    sfx.ensure(); sfx.perfect(); startRun();
  });
}
function startRun(){
  G.night = 1; G.bank = 0; G.upgrades = {}; G.reputation = 0;
  G.locationId = 'kampung'; G.weather = 'clear';
  startNight();
}
function applyScenery(){
  const L = loc();
  scene.background.setHex(L.sky);
  scene.fog.color.setHex(L.fog);
  groundMat.color.setHex(L.ground);
  plazaMat.color.setHex(L.plaza);
  kampungGroup.visible = G.locationId === 'kampung';
  alunGroup.visible = G.locationId === 'alun';
  dermagaGroup.visible = G.locationId === 'dermaga';
  ferris.visible = G.locationId !== 'dermaga';
  const canopy = G.reputation >= GOLDEN_REP ? [0xf7c948, 0xfff3c4] : L.canopy;
  setCanopy(playerStall, canopy);
  extraLights.visible = upg('lights') > 0 || G.weather === 'festive';
  rain.visible = G.weather === 'rain';
  puddles.visible = G.weather === 'rain';
  if (G.weather === 'rain'){
    groundMat.color.setHex(L.ground).multiplyScalar(0.72);
    plazaMat.color.setHex(L.plaza).multiplyScalar(0.78);
  }
  if (G.weather === 'rain') sfx.startRain(); else sfx.stopRain();
}
function clearCustomers(){
  for (const c of [...G.customers, ...leaving]){
    scene.remove(c.mesh); c.bubble.remove();
  }
  for (const p of popups) p.el.remove();
  popups.length = 0;
  G.customers = []; leaving.length = 0; G.selected = null; G.dish = null;
}
function startNight(){
  clearCustomers();
  G.state = 'playing';
  G.timeLeft = 180; G.coins = 0; G.served = 0; G.lost = 0; G.penalty = 0; G.serveQueued = false;
  G.combo = 0; G.bestCombo = 0; G.spawnTimer = 0.6; G.elapsed = 0;
  G.banked = false; G.nightStars = 0;
  G.nextWeather = null; G.nextLocationId = null;
  G.special = pick(menuIds());
  G.eventTimer = G.night === 1 ? 78 : rand(42, 60);
  G.rushT = 0; G.royalBonus = false;
  G.tutorialStep = G.night === 1 ? 0 : 99;
  G.thunderTimer = rand(7, 14); G.fireworkTimer = 1.6;
  setOverlay('');
  applyScenery();
  buildIngredients(); buildGrillZones();
  refreshPlacePill(); refreshHUD(); refreshStation(); updateTutorial();
  showBanner();
}
function togglePause(){
  if (G.state === 'playing'){
    G.state = 'paused'; updateTutorial();
    const o = setOverlay(`<div class="panel">
      <h1 style="font-size:44px">⏸ Paused</h1>
      <p>P / Esc to resume · R on summary to restart night</p>
      <div class="rowBtns">
        <button class="green" id="resumeBtn">▶ Resume</button>
        <button class="orange" id="restartBtn">↻ Restart night</button>
      </div></div>`);
    o.querySelector('#resumeBtn').addEventListener('click', togglePause);
    o.querySelector('#restartBtn').addEventListener('click', () => startNight());
  } else if (G.state === 'paused'){
    G.state = 'playing'; setOverlay(''); updateTutorial();
  }
}
function bankNight(){
  if (G.banked) return;
  G.banked = true;
  G.bank += G.coins;
  G.reputation += G.nightStars;
}
function replayNight(){ startNight(); }   // discards tonight's coins/stars
function endNight(){
  if (G.state === 'summary' || G.state === 'shop') return;
  G.state = 'summary'; updateTutorial();
  const target = nightTarget();
  let stars = G.coins >= target * 1.5 ? 3 : G.coins >= target ? 2 : G.coins >= target * 0.55 ? 1 : 0;
  const starPenalty = G.lost >= 3 && stars > 0 ? 1 : 0;   // angry crowd hurts reputation
  stars -= starPenalty;
  G.nightStars = stars;
  const repAfter = G.reputation + stars;
  if (!G.nextWeather) G.nextWeather = rollWeather(G.weather);
  const newly = LOCATIONS.filter(l => G.reputation < l.reqRep && repAfter >= l.reqRep);
  if (!G.nextLocationId) G.nextLocationId = newly.length ? newly[newly.length - 1].id : G.locationId;
  const fc = WEATHERS[G.nextWeather];
  const unlockLine = newly.length
    ? `🎉 New location unlocked: ${newly.map(l => l.icon + ' ' + l.name).join(', ')}! Pick it in the shop.`
    : (repAfter >= GOLDEN_REP && G.reputation < GOLDEN_REP
        ? '👑 GOLDEN CART! Your stall now shines gold — you run the pasar malam!'
        : `📍 ${loc().icon} ${loc().name} · ${wth().icon} ${wth().name}`);
  const o = setOverlay(`<div class="panel" style="min-width:min(780px,94vw)">
    <h1 style="font-size:38px">🌙 Night ${G.night} complete!</h1>
    <div style="font-size:42px">${'⭐'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
    <p style="font-size:24px;font-weight:bold">🪙 Coins earned: ${G.coins} &nbsp;(target ${target})</p>
    <p style="font-size:21px">😊 Served: ${G.served} &nbsp;&nbsp; 😤 Walked away angry: ${G.lost} &nbsp;&nbsp; 🔥 Best combo: ${G.bestCombo}</p>
    ${G.penalty ? `<p style="font-size:19px;color:#ff8fa3">🤬 Anger penalties: −${G.penalty} 🪙${starPenalty ? ' · −1 ⭐ reputation (3+ angry walk-aways)' : ''}</p>` : ''}
    <p style="font-size:20px;color:#ffe8a3">⭐ Reputation: ★${G.reputation} → ★${repAfter} (+${Math.min(30, repAfter * 2)}% tips)</p>
    <p style="font-size:22px;color:#8ce8c3;font-weight:bold">🏦 Bank: ${G.bank} + ${G.coins} tonight = ${G.bank + G.coins} coins to spend</p>
    <p style="font-size:19px;${newly.length ? 'color:#8ce8c3;font-weight:bold' : 'color:#d8ccff'}">${unlockLine}</p>
    <p style="font-size:17px;color:#8ecae6">🔮 Tomorrow's forecast: ${fc.icon} ${fc.name} — ${fc.desc}</p>
    <p style="font-size:15px;color:#b8a8e8">Enter: upgrade shop · N: next night · R: replay (discards tonight's coins)</p>
    <div class="rowBtns">
      <button class="green" id="shopBtn">🛒 Upgrade Shop ⏎</button>
      <button class="orange" id="nextBtn">▶ Night ${G.night + 1}</button>
      <button class="purple" id="replayBtn">↻ Replay night</button>
    </div></div>`);
  o.querySelector('#shopBtn').addEventListener('click', openShop);
  o.querySelector('#nextBtn').addEventListener('click', nextNight);
  o.querySelector('#replayBtn').addEventListener('click', replayNight);
  if (stars >= 2){ sfx.perfect(); for (let i = 0; i < 3; i++) setTimeout(fireworkBurst, i * 260); }
  else sfx.good();
}
function openShop(){ bankNight(); G.state = 'shop'; buildShop(''); }
function buildShop(msg){
  if (!G.nextWeather) G.nextWeather = rollWeather(G.weather);
  if (!G.nextLocationId) G.nextLocationId = G.locationId;
  const fc = WEATHERS[G.nextWeather];
  const chosenLoc = LOCATIONS.find(l => l.id === G.nextLocationId) || LOCATIONS[0];
  const cards = UPGRADES.map((u, i) => {
    const lvl = upg(u.id), maxed = lvl >= u.max;
    const cost = maxed ? null : u.costs[lvl];
    const afford = !maxed && G.bank >= cost;
    const pips = '●'.repeat(lvl) + '○'.repeat(u.max - lvl);
    const status = maxed ? (u.max === 1 ? '✅ OWNED' : '✅ MAX ' + pips) : `🪙 ${cost} coins &nbsp; ${pips}`;
    return `<button class="card ${maxed ? 'maxed' : afford ? 'afford' : ''}" data-upg="${u.id}">
      <span class="k">[${i + 1}]</span><div class="t">${u.icon} ${u.name}</div>
      <div class="d">${u.desc}</div>
      <div class="s ${maxed ? 'ok' : afford ? '' : 'no'}">${status}</div></button>`;
  }).join('');
  const locCards = LOCATIONS.map((l, i) => {
    const unlocked = G.reputation >= l.reqRep;
    const chosen = G.nextLocationId === l.id;
    return `<button class="card ${chosen ? 'chosen' : ''} ${unlocked ? '' : 'locked'}" data-loc="${l.id}">
      <span class="k">[${'QWE'[i]}]</span>
      <div class="t">${l.icon} ${l.name}${chosen ? ' ✓' : unlocked ? '' : ' 🔒'}</div>
      <div class="d">${unlocked ? l.blurb : `Earn ★${l.reqRep} reputation to unlock`}</div>
      <div class="s" style="font-size:13px;${chosen ? '' : 'color:#b8a8e8'}">${unlocked ? l.effects : `needs ★${l.reqRep} (you have ★${G.reputation})`}</div></button>`;
  }).join('');
  const o = setOverlay(`<div class="panel" style="width:min(1100px,96vw)">
    <h1 style="font-size:36px">🛒 Upgrade Shop</h1>
    <p style="font-size:20px;color:#8ce8c3;font-weight:bold;margin:4px 0">🏦 Bank: ${G.bank} coins &nbsp;&nbsp; ⭐ Reputation ★${G.reputation} (+${Math.min(30, G.reputation * 2)}% tips)</p>
    <p style="font-size:16px;color:#8ecae6;margin:2px 0">🔮 Night ${G.night + 1} forecast: ${fc.icon} ${fc.name} — ${fc.desc}</p>
    <div class="shopGrid">${cards}</div>
    <p style="font-size:18px;color:#ffd166;font-weight:bold;margin:6px 0">📍 Choose location for Night ${G.night + 1} (keys Q / W / E) — reputation ★${G.reputation}${G.reputation >= GOLDEN_REP ? ' &nbsp;👑 Golden Cart!' : ''}</p>
    <div class="locGrid">${locCards}</div>
    <p style="font-size:16px;color:#ffe8a3;font-weight:bold;margin:6px 0">${msg || 'Click a card or press 1–8 to buy. Upgrades are permanent!'}</p>
    <div class="rowBtns"><button class="green" id="startNextBtn" style="min-width:min(560px,90%)">▶ Start Night ${G.night + 1} at ${chosenLoc.icon} ${chosenLoc.name} (Enter)</button></div>
  </div>`);
  o.querySelectorAll('[data-upg]').forEach(b =>
    b.addEventListener('click', () => { sfx.ensure(); buyUpgrade(b.dataset.upg); }));
  o.querySelectorAll('[data-loc]').forEach(b =>
    b.addEventListener('click', () => { sfx.ensure(); selectLocation(b.dataset.loc); }));
  o.querySelector('#startNextBtn').addEventListener('click', nextNight);
}
function buyUpgrade(id){
  if (G.state !== 'shop') return;
  const u = UPGRADES.find(x => x.id === id), lvl = upg(id);
  if (lvl >= u.max){ sfx.bad(); buildShop(`${u.icon} ${u.name} is already maxed out!`); return; }
  const cost = u.costs[lvl];
  if (G.bank < cost){
    sfx.bad();
    buildShop(`Not enough coins for ${u.name} — need ${cost}, bank has ${G.bank}.`);
    return;
  }
  G.bank -= cost; G.upgrades[id] = lvl + 1;
  sfx.coin(); sfx.perfect();
  applyScenery();
  buildShop(`✅ Bought ${u.icon} ${u.name}${u.max > 1 ? ' Lv ' + (lvl + 1) : ''}! Bank: ${G.bank} coins.`);
}
function selectLocation(id){
  if (G.state !== 'shop') return;
  const l = LOCATIONS.find(x => x.id === id);
  if (!l) return;
  if (G.reputation < l.reqRep){
    sfx.bad();
    buildShop(`🔒 ${l.icon} ${l.name} needs ★${l.reqRep} reputation — you have ★${G.reputation}. Earn more stars!`);
    return;
  }
  G.nextLocationId = id; sfx.click();
  buildShop(`📍 Tomorrow: ${l.icon} ${l.name} — ${l.effects}.`);
}
function nextNight(){
  bankNight();
  G.night += 1;
  G.locationId = G.nextLocationId || G.locationId;
  G.weather = G.nextWeather || rollWeather(G.weather);
  startNight();
}

/* ---------------- input ---------------- */
window.addEventListener('keydown', e => {
  sfx.ensure();
  if (G.state === 'title'){
    if (e.code === 'Enter' || e.code === 'Space'){ e.preventDefault(); sfx.perfect(); startRun(); }
    return;
  }
  if (G.state === 'summary'){
    if (e.code === 'Enter') openShop();
    else if (e.code === 'KeyN') nextNight();
    else if (e.code === 'KeyR') replayNight();
    return;
  }
  if (G.state === 'shop'){
    if (e.code === 'Enter' || e.code === 'Space'){ e.preventDefault(); nextNight(); }
    else if (/^Digit[1-8]$/.test(e.code)) buyUpgrade(UPGRADES[Number(e.code.slice(5)) - 1].id);
    else if (e.code === 'KeyQ') selectLocation(LOCATIONS[0].id);
    else if (e.code === 'KeyW') selectLocation(LOCATIONS[1].id);
    else if (e.code === 'KeyE') selectLocation(LOCATIONS[2].id);
    return;
  }
  if (e.code === 'KeyP' || e.code === 'Escape'){ togglePause(); return; }
  if (G.state !== 'playing') return;
  if (e.repeat) return;
  if (e.code === 'Space'){ e.preventDefault(); stopGrill(); }
  else if (e.code === 'Enter') pressServe();
  else if (e.code === 'KeyT') trash();
  else if (/^Digit[0-9]$/.test(e.code) || e.code === 'Minus'){
    const idx = e.code === 'Minus' ? 10 : (e.code === 'Digit0' ? 9 : Number(e.code.slice(5)) - 1);
    const ing = availableIngredients()[idx];
    if (ing) clickIngredient(ing.id);
  } else if (e.code === 'Tab'){
    e.preventDefault();
    if (G.customers.length && !G.dish){
      const i = G.customers.indexOf(G.selected);
      selectCustomer(G.customers[(i + 1) % G.customers.length]);
    }
  }
});
const raycaster = new THREE.Raycaster();
renderer.domElement.addEventListener('pointerdown', e => {
  sfx.ensure();
  if (G.state !== 'playing') return;
  const ndc = new THREE.Vector2(
    (e.clientX / window.innerWidth) * 2 - 1,
    -(e.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const meshes = G.customers.map(c => c.mesh);
  const hits = raycaster.intersectObjects(meshes, true);
  if (hits.length && hits[0].object.userData.cust) selectCustomer(hits[0].object.userData.cust);
});

/* ---------------- resize ---------------- */
function resize(){
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  // keep the whole market in frame on narrow/tall windows
  camera.fov = camera.aspect < 1.45 ? 52 : camera.aspect < 1.7 ? 46 : 42;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && G.state === 'playing') togglePause();
});
resize();

/* ---------------- animation ---------------- */
function animateCharacter(mesh, t, walking, phase = 0, happy = false){
  const p = mesh.userData.parts;
  if (!p) return;
  const bob = walking ? Math.abs(Math.sin(t * 9 + phase)) * 0.09 : Math.sin(t * 2.1 + phase) * 0.025;
  mesh.position.y = bob + (happy ? Math.abs(Math.sin(t * 11)) * 0.16 : 0);
  if (p.blob) p.blob.position.y = 0.03 - mesh.position.y;
  const swing = walking ? Math.sin(t * 9 + phase) * 0.62 : Math.sin(t * 2.1 + phase) * 0.07;
  p.armL.rotation.x = swing;
  if (mesh !== cook) p.armR.rotation.x = -swing;
  p.legL.rotation.x = walking ? -swing * 0.85 : 0;
  p.legR.rotation.x = walking ? swing * 0.85 : 0;
  if (mesh.userData.kid) mesh.userData.kid.position.y = walking ? Math.abs(Math.sin(t * 11 + phase)) * 0.07 : 0;
}
let lastT = performance.now();
let fpsFrames = 0, fpsTime = 0, bulbTimer = 0, steamTimer = 0, qualityTier = LOW_Q ? 2 : 0;
function applyQuality(tier){
  qualityTier = clamp(tier, 0, 3);
  renderer.setPixelRatio([PR_CAP, 1.25, 0.85, 0.6][qualityTier]);
  const shadows = qualityTier < 2 && !LOW_Q;
  if (renderer.shadowMap.enabled !== shadows){
    renderer.shadowMap.enabled = shadows;
    scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
  }
  rainGeo.setDrawRange(0, qualityTier >= 3 ? 420 : RAIN_N);
  resize();
}
function frame(now){
  requestAnimationFrame(frame);
  fpsFrames++; fpsTime += Math.min((now - lastT) / 1000, 0.5);
  if (fpsTime >= 2.5){
    const avg = fpsFrames / fpsTime;
    if (avg < 26 && qualityTier < 3) applyQuality(qualityTier + 1);
    else if (avg > 56 && qualityTier > (LOW_Q ? 2 : 0)) applyQuality(qualityTier - 1);
    fpsFrames = 0; fpsTime = 0;
  }
  const dt = Math.min((now - lastT) / 1000, 0.1);
  lastT = now;
  const t = now / 1000;

  /* ambient animation always runs (title screen shows the living market) */
  bulbTimer -= dt;
  if (bulbTimer <= 0){ bulbTimer = 0.085; updateBulbs(t); }
  if (starMat) starMat.opacity = 0.72 + Math.sin(t * 1.7) * 0.22;
  ferris.rotation.z = t * 0.07;
  ferris.children.forEach(c => { if (c.userData.isCabin) c.rotation.z = -ferris.rotation.z; });
  stallGlow.intensity = 52 + Math.sin(t * 7.3) * 5 + Math.sin(t * 13.7) * 3;
  const grilling = G.dish && G.dish.phase === 'grill' && G.state === 'playing';
  flames.forEach((f, i) => {
    f.visible = !!grilling;
    if (grilling) f.scale.set(1, 0.8 + Math.sin(t * 17 + i * 2.1) * 0.45, 1);
  });
  coals.forEach((c, i) => {
    c.material.emissiveIntensity = grilling ? 1.7 + Math.sin(t * 9 + i) * 0.6 : 0.55;
  });
  skewers.rotation.x = grilling ? Math.sin(t * 2.4) * 0.16 : 0;
  // cook idle / grilling arm
  const cp = cook.userData.parts;
  cook.position.y = 0.12 + Math.sin(t * 2.2) * 0.03;
  cp.armL.rotation.x = Math.sin(t * 2.2) * 0.12;
  cp.armR.rotation.x += ((grilling ? -1.15 + Math.sin(t * 6.5) * 0.35 : -0.25) - cp.armR.rotation.x) * Math.min(1, dt * 7);
  cp.head.rotation.y = G.selected ? clamp((G.selected.mesh.position.x) * 0.06, -0.4, 0.4) : Math.sin(t * 0.7) * 0.18;
  fan.rotation.x = grilling ? Math.sin(t * 10) * 0.55 : Math.sin(t * 2.2) * 0.15;
  steamTimer -= dt;
  if (steamTimer <= 0 && G.state !== 'paused'){
    steamTimer = 0.22;
    for (const px of steamPots)
      smoke.spawn(px + rand(-0.14, 0.14), 2.12, -2.15, rand(-0.05, 0.05),
        rand(0.4, 0.65), rand(-0.04, 0.04), rand(1.1, 1.9), 0xe8e2f5, -0.18);
  }
  // crowd
  if (G.state !== 'paused'){
    for (const c of crowd){
      if (c.pauseT > 0){
        c.pauseT -= dt;
        c.mesh.rotation.y += ((c.lane < 0 ? -0.9 : 0.9) - c.mesh.rotation.y) * Math.min(1, dt * 4);
        animateCharacter(c.mesh, t, false, c.phase);
      } else {
        c.mesh.position.z += c.dir * c.speed * dt;
        if (c.mesh.position.z > 5.2) c.dir = -1;
        if (c.mesh.position.z < -9.5) c.dir = 1;
        c.mesh.rotation.y = c.dir > 0 ? 0.25 : Math.PI - 0.25;
        animateCharacter(c.mesh, t, true, c.phase);
        c.nextPause -= dt;
        if (c.nextPause <= 0){ c.pauseT = rand(1.6, 3.6); c.nextPause = rand(6, 16); }
      }
      if (c.mesh.userData.balloon)
        c.mesh.userData.balloon.position.x = Math.sin(t * 1.6 + c.phase) * 0.09;
    }
    // boats + lighthouse
    dermagaGroup.children.forEach(o => {
      if (o.userData.isBoat){ o.position.y = 0.12 + Math.sin(t * 1.1 + o.position.x) * 0.09; o.rotation.z = Math.sin(t * 0.9 + o.position.x) * 0.03; }
    });
    if (dermagaGroup.userData.beamPivot) dermagaGroup.userData.beamPivot.rotation.y = t * 0.45;
    // rain fall
    if (rain.visible){
      const arr = rainGeo.attributes.position.array;
      for (let i = 0; i < RAIN_N; i++){
        arr[i*3+1] -= dt * 11; arr[i*3] -= dt * 1.8;
        if (arr[i*3+1] < 0){ arr[i*3+1] = 13; arr[i*3] = rand(-16, 16); }
      }
      rainGeo.attributes.position.needsUpdate = true;
    }
    sparks.update(dt); smoke.update(dt);
    if (grilling){
      G.smokeTimer -= dt;
      if (G.smokeTimer <= 0){
        G.smokeTimer = 0.09;
        smoke.spawn(grill.position.x + rand(-0.5,0.5), 2.3, grill.position.z,
          rand(-0.12,0.12), rand(0.85,1.3), rand(-0.08,0.08), rand(1,1.8), 0xd8ccff, -0.3);
      }
    }
    if (G.weather === 'festive' && (G.state === 'playing' || G.state === 'title')){
      G.fireworkTimer -= dt;
      if (G.fireworkTimer <= 0){ G.fireworkTimer = rand(1.6, 3.4); fireworkBurst(); }
    }
    if (G.weather === 'rain' && G.state === 'playing'){
      G.thunderTimer -= dt;
      if (G.thunderTimer <= 0){
        G.thunderTimer = rand(9, 17);
        sfx.thunder();
        scene.background.setHex(0x4a5a8e);
        setTimeout(() => scene.background.setHex(loc().sky), 130);
      }
    }
  }
  // camera gentle sway + shake
  shake = Math.max(0, shake - dt * 1.6);
  camera.position.set(
    CAM_BASE.x + Math.sin(t * 0.24) * 0.35 + (shake ? rand(-1,1) * shake * 0.14 : 0),
    CAM_BASE.y + Math.sin(t * 0.31) * 0.14 + (shake ? rand(-1,1) * shake * 0.1 : 0),
    CAM_BASE.z);
  camera.lookAt(0, 1.7, -1.5);

  /* gameplay tick */
  if (G.state === 'playing'){
    G.elapsed += dt;
    G.timeLeft -= dt;
    if (G.timeLeft <= 0){ G.timeLeft = 0; refreshHUD(); endNight(); }
    else {
      G.rushT = Math.max(0, G.rushT - dt);
      G.eventTimer -= dt;
      if (G.eventTimer <= 0 && G.timeLeft > 35){
        G.eventTimer = rand(52, 72);
        rollEvent();
      }
      G.spawnTimer -= dt;
      if (G.spawnTimer <= 0){
        spawnCustomer();
        G.spawnTimer = spawnInterval() * rand(0.75, 1.25);
      }
      for (const cust of [...G.customers]){
        cust.patience -= dt;
        applyMood(cust);
        if (cust.patience <= 0){
          G.lost++; G.combo = 0; sfx.angry(cust.mesh.position.x, true, false);
          // Angry walk-away penalty: they tell the whole market.
          const fine = Math.min(G.coins, 12 + 6 * cust.order.length);
          G.coins -= fine; G.penalty += fine;
          const p = cust.mesh.position.clone(); p.y = 3.1;
          popup(p, `🤬 Too slow! −${fine} 🪙`, '#ff6b6b', 25);
          flashStation(`😤 ${cust.type.name} stormed off angry! −${fine} 🪙 penalty. Serve faster!`);
          shake = Math.max(shake, 0.3);
          removeCustomer(cust, false);
          refreshHUD();
        }
      }
      if (G.dish && G.dish.phase === 'grill'){
        G.dish.needle += dt * (100 / 2.3);
        if (G.dish.needle >= 100){ G.dish.needle = 100; stopGrill(); }
        else updateNeedle();
      }
      refreshHUD();
    }
  }
  /* customer movement + bubbles (also while summary/shop so they walk off) */
  if (G.state !== 'paused'){
    for (const cust of [...G.customers, ...leaving]){
      const dx = cust.targetX - cust.mesh.position.x;
      const walking = Math.abs(dx) > 0.06;
      if (walking){
        const step = clamp(dx, -dt * (cust.leaving ? 4.8 : 3.4), dt * (cust.leaving ? 4.8 : 3.4));
        cust.mesh.position.x += step;
        cust.mesh.rotation.y += ((dx > 0 ? 0.5 : -0.5) - cust.mesh.rotation.y) * Math.min(1, dt * 6);
      } else {
        cust.mesh.rotation.y += (0 - cust.mesh.rotation.y) * Math.min(1, dt * 5);
      }
      cust.happyT = Math.max(0, (cust.happyT || 0) - dt);
      animateCharacter(cust.mesh, t, walking, cust.phase, cust.happyT > 0);
      if (!walking && !cust.leaving && (cust.mood === 'annoyed' || cust.mood === 'furious')){
        const parts = cust.mesh.userData.parts, fury = cust.mood === 'furious';
        if (parts){
          parts.head.rotation.z = Math.sin(t * (fury ? 13 : 8) + cust.phase) * (fury ? 0.14 : 0.07);
          parts.armL.rotation.z = -0.85; parts.armR.rotation.z = 0.85;   // arms akimbo
          parts.armL.rotation.x = -0.5; parts.armR.rotation.x = -0.5;
          parts.legR.rotation.x = Math.abs(Math.sin(t * (fury ? 11 : 7) + cust.phase)) * 0.35; // foot tap
        }
        cust.moodT -= dt;
        if (fury && cust.moodT <= 0){
          cust.moodT = rand(1.6, 2.6);
          const p = cust.mesh.position.clone(); p.y = 3.0;
          popup(p, pick(['💢', '😤', '⏰!!']), '#ff8fa3', 22);
        }
      } else if (cust.mesh.userData.parts){
        const parts = cust.mesh.userData.parts;
        parts.head.rotation.z *= 0.8;
        parts.armL.rotation.z += (-0.16 - parts.armL.rotation.z) * Math.min(1, dt * 6);
        parts.armR.rotation.z += (0.16 - parts.armR.rotation.z) * Math.min(1, dt * 6);
      }
      if (cust.ring.visible){
        const s = 1 + Math.sin(t * 5) * 0.1;
        cust.ring.scale.set(s, s, 1);
      }
      if (!cust.leaving && cust.patFill){
        const frac = clamp(cust.patience / cust.maxPatience, 0, 1);
        const pw = Math.round(frac * 50) * 2;
        if (cust._pw !== pw){ cust._pw = pw; cust.patFill.style.width = pw + '%'; }
        const pCol = frac > 0.55 ? '#2e9e5b' : frac > 0.38 ? '#a8c256' : frac > 0.18 ? '#f39c3c' : '#e74c3c';
        if (cust._pc !== pCol){
          cust._pc = pCol; cust.patFill.style.background = pCol;
          cust.bubble.style.borderColor = '';   // mood classes own the border now
        }
      }
      _headPos.copy(cust.mesh.position); _headPos.y = 2.62;
      const sp = projectToScreen(_headPos);
      const bx = Math.round(clamp(sp.x, 92, window.innerWidth - 92));
      const by = Math.round(sp.y - 8);
      if (cust._bx !== bx){ cust._bx = bx; cust.bubble.style.left = bx + 'px'; }
      if (cust._by !== by){ cust._by = by; cust.bubble.style.top = by + 'px'; }
      const disp = sp.behind ? 'none' : '';
      if (cust._bd !== disp){ cust._bd = disp; cust.bubble.style.display = disp; }
    }
    for (let i = leaving.length - 1; i >= 0; i--){
      const cust = leaving[i];
      if (Math.abs(cust.mesh.position.x) > 9.1){
        scene.remove(cust.mesh);
        leaving.splice(i, 1);
      }
    }
    for (let i = popups.length - 1; i >= 0; i--){
      const p = popups[i];
      p.life -= dt; p.pos.y += dt * 1.15;
      const sp = projectToScreen(p.pos);
      p.el.style.left = sp.x + 'px'; p.el.style.top = sp.y + 'px';
      p.el.style.opacity = clamp(p.life / 0.55, 0, 1);
      if (p.life <= 0){ p.el.remove(); popups.splice(i, 1); }
    }
  }
  sfx.setScene({ state:G.state, weather:G.weather, crowd:G.customers.length, combo:G.combo });
  sfx.setGrill(G.state === 'playing' && !!G.dish && G.dish.phase === 'grill',
               G.dish ? G.dish.needle : 0);
  renderer.render(scene, camera);
}

/* ---------------- init ---------------- */
applyScenery();
buildIngredients(); buildGrillZones();
refreshPlacePill(); refreshHUD(); refreshStation();
showTitle();
// a few ambient customers on the title screen so the market feels alive
G.state = 'title';
requestAnimationFrame(frame);
window.PMR = { G, renderer, scene, LOW_Q, sfx, startRun, startNight, spawnCustomer, clickIngredient, stopGrill, serve, pressServe, applyMood, moodOf, rollEvent, effPrice,
  endNight, openShop, buyUpgrade, selectLocation, nextNight, RECIPES, UPGRADES, LOCATIONS };
