// Moduł dźwięku Przepytywanki (AudioWorklet): próbki mikrofonu jako PCM 16 bit co 100 ms, z szumem ±1 w miejscu cyfrowej ciszy
// (Soniox milknie na samych zerach) i szczytem głośności porcji. Osobny plik, bo Safari na iPhonie nie ładuje modułu z adresu blob:.
class PzPcm extends AudioWorkletProcessor {
  constructor() { super(); this.n = Math.round(sampleRate / 10); this.buf = new Int16Array(this.n); this.i = 0; this.szczyt = 0; }
  process(wej) {
    const k = wej[0] && wej[0][0];
    if (!k) return true;
    for (let j = 0; j < k.length; j++) {
      let s = Math.max(-1, Math.min(1, k[j])) * 32767;
      s = s < 0 ? Math.ceil(s - 0.5) : Math.floor(s + 0.5);
      if (s === 0) s = Math.floor(Math.random() * 3) - 1;
      const a = s < 0 ? -s : s; if (a > this.szczyt) this.szczyt = a;
      this.buf[this.i++] = s;
      if (this.i === this.n) { this.port.postMessage({ pcm: this.buf.buffer, szczyt: this.szczyt }, [this.buf.buffer]); this.buf = new Int16Array(this.n); this.i = 0; this.szczyt = 0; }
    }
    return true;
  }
}
registerProcessor('pz-pcm', PzPcm);
