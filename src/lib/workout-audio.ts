export class SoundEffect {
  private src: string;
  private audioCtx: AudioContext | null = null;
  private buffer: AudioBuffer | null = null;
  public isLoaded = false;

  constructor(src: string) {
    this.src = src;
  }

  async load(): Promise<void> {
    if (typeof window === "undefined") return;
    try {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.audioCtx = this.audioCtx ?? new AudioCtx();
      const resp = await fetch(this.src);
      if (!resp.ok) return;
      const arr = await resp.arrayBuffer();
      this.buffer = await this.audioCtx.decodeAudioData(arr);
      this.isLoaded = true;
    } catch {
      // Ignore audio decode/network errors so workout continues silently
    }
  }

  play(): void {
    if (!this.audioCtx || !this.buffer) return;
    try {
      if (this.audioCtx.state === "suspended") {
        void this.audioCtx.resume();
      }
      const source = this.audioCtx.createBufferSource();
      source.buffer = this.buffer;
      source.connect(this.audioCtx.destination);
      source.start();
    } catch {
      // ignore playback failures
    }
  }

  dispose(): void {
    try {
      if (this.audioCtx && this.audioCtx.state !== "closed") {
        void this.audioCtx.close();
      }
    } catch {
      // ignore
    }
    this.audioCtx = null;
    this.buffer = null;
    this.isLoaded = false;
  }
}
