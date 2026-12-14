/**
 * Synthesised gavel impact: a struck hardwood body (inharmonic modal partials), a short contact transient,
 * a low "weight" thump and a generated hall impulse response. Only starts after a user gesture.
 */
export class ImpactAudio {
  private ctx: AudioContext | null = null;
  private reverb: ConvolverNode | null = null;
  private master: GainNode | null = null;
  enabled = true;

  /** Must be called from a user-gesture handler. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.ratio.value = 3;
      this.master.connect(comp).connect(this.ctx.destination);
      this.reverb = this.ctx.createConvolver();
      this.reverb.buffer = this.impulse(2.4, 2.8);
      const wet = this.ctx.createGain();
      wet.gain.value = 0.32;
      this.reverb.connect(wet).connect(this.master);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  get ready() {
    return !!this.ctx && this.ctx.state === "running";
  }

  private impulse(seconds: number, decay: number) {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        lp = lp * 0.82 + (Math.random() * 2 - 1) * 0.18; // darker tail
        d[i] = lp * Math.pow(1 - t, decay) * (i < ctx.sampleRate * 0.012 ? i / (ctx.sampleRate * 0.012) : 1);
      }
    }
    return buf;
  }

  strike(intensity = 1) {
    if (!this.enabled || !this.ctx || !this.master || this.ctx.state !== "running") return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.005;
    const out = ctx.createGain();
    out.gain.value = intensity;
    out.connect(this.master);
    out.connect(this.reverb!);

    // hardwood modal body (ratios from a struck rosewood block)
    const f0 = 212;
    const modes: [number, number, number][] = [[1, 0.9, 0.24], [1.58, 0.5, 0.16], [2.31, 0.32, 0.1], [3.62, 0.2, 0.06], [5.1, 0.12, 0.035], [7.4, 0.06, 0.02]];
    for (const [r, a, d] of modes) {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(f0 * r * 1.015, t);
      o.frequency.exponentialRampToValueAtTime(f0 * r, t + 0.04);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(a * 0.5, t + 0.0015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d * 2.2);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + d * 2.4 + 0.05);
    }

    // contact transient
    const nLen = Math.floor(ctx.sampleRate * 0.05);
    const nb = ctx.createBuffer(1, nLen, ctx.sampleRate);
    const nd = nb.getChannelData(0);
    for (let i = 0; i < nLen; i++) nd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / nLen, 6);
    const ns = ctx.createBufferSource();
    ns.buffer = nb;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 2400;
    bp.Q.value = 0.9;
    const ng = ctx.createGain();
    ng.gain.value = 0.55;
    ns.connect(bp).connect(ng).connect(out);
    ns.start(t);

    // low weight / chest thump
    const sub = ctx.createOscillator();
    sub.type = "sine";
    sub.frequency.setValueAtTime(118, t);
    sub.frequency.exponentialRampToValueAtTime(44, t + 0.22);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0, t);
    sg.gain.linearRampToValueAtTime(0.85, t + 0.004);
    sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    sub.connect(sg).connect(out);
    sub.start(t);
    sub.stop(t + 0.5);
  }

  dispose() {
    void this.ctx?.close();
    this.ctx = null;
  }
}
