/** Grabación de un ítem T3: landmarks del extractor de la app (mismo código que la práctica), cara a NaN sin consentimiento. */
import { dropFace, handFrameToCommon } from "@signseal/asl-core";
import { type CameraHandle, FramePump, framingHand, framingHolistic, type FramingIssue, Ladder, type VisionRuntime } from "@signseal/vision";
import type { PlanItem } from "./plan";
import type { RecordedItem } from "./session";

const has = (f: Float32Array, a: number, b: number) => { for (let k = a; k < b; k++) if (f[k * 4] === f[k * 4]) return true; return false; };

export class ItemRecorder {
  readonly pump: FramePump;
  private buf: { frames: Float32Array[]; ts: number[]; t0: number } | null = null;
  onFraming: (f: FramingIssue) => void = () => {};
  constructor(readonly rt: VisionRuntime, private cam: CameraHandle, private dominant: "left" | "right", private cara: boolean) {
    this.pump = new FramePump(cam, rt.vision, rt.meter, new Ladder("words"));
    rt.vision.onLandmarks((o) => {
      rt.meter.frame();
      const frame = o.hand ? handFrameToCommon(o.hand, this.dominant) : o.frame!;
      if (!this.cara) dropFace(frame);                      // en el navegador, antes de guardar nada
      this.onFraming(o.hand ? framingHand(o.hand) : framingHolistic(o.frame!));
      const b = this.buf;
      if (!b) return;
      if (b.t0 < 0) b.t0 = o.ts;
      let t = Math.round(o.ts - b.t0);
      if (b.ts.length && t <= b.ts[b.ts.length - 1]) t = b.ts[b.ts.length - 1] + 1;   // estrictamente creciente
      b.frames.push(frame); b.ts.push(t);
    });
  }
  start() { this.pump.start(); }
  stop() { this.pump.stop(); }

  async record(plan: PlanItem, seconds: number, video: boolean, reposo = false): Promise<RecordedItem & { handFrac: number }> {
    let rec: MediaRecorder | null = null;
    const chunks: Blob[] = [];
    if (video && typeof MediaRecorder !== "undefined") {
      const mime = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m));
      rec = new MediaRecorder(this.cam.stream, mime ? { mimeType: mime } : undefined);
      rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      rec.start();
    }
    const tStart = performance.now();
    this.buf = { frames: [], ts: [], t0: -1 };
    await new Promise((r) => setTimeout(r, seconds * 1000));
    const b = this.buf!;
    this.buf = null;
    const tEnd = performance.now();
    if (rec) { const done = new Promise((r) => (rec!.onstop = r)); rec.stop(); await done; }
    const n = b.frames.length;
    const hand = b.frames.filter((f) => has(f, 0, 42)).length;
    const face = b.frames.filter((f) => has(f, 67, 132)).length;
    const dur = n > 1 ? (b.ts[n - 1] - b.ts[0]) / 1000 : seconds;
    return { plan, frames: b.frames, ts: b.ts, t_start_ms: tStart, t_end_ms: tEnd, fps: n > 1 ? (n - 1) / dur : 0,
      tasa_cara: plan.extractor === "holistic" && this.cara && n ? face / n : null,
      video: rec && chunks.length ? new Blob(chunks, { type: "video/webm" }) : null, reposo, handFrac: n ? hand / n : 0 };
  }
  close() { this.stop(); this.rt.close(); }
}

export function beep() {
  try {
    const ac = new AudioContext();
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.value = 880; g.gain.value = 0.08;
    o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.15);
    o.onended = () => void ac.close();
  } catch { /* sin audio */ }
}
