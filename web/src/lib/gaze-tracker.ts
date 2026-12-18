import type { FaceLandmarker } from "@mediapipe/tasks-vision";
import { fitGaze, gazeFeatures, predictGaze } from "./gaze-math";
import type { Point } from "./types";

/*
 * Pilotage de la caméra pour le suivi du regard (DEC-52), côté navigateur uniquement.
 * Les images de la caméra ne quittent jamais l'appareil : seul le point estimé est gardé.
 * Le moteur (WebAssembly) et le modèle ne se téléchargent qu'après l'accord du participant.
 */

const WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm";
const MODEL = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

/** Caméra disponible ? Elle exige une page sécurisée (HTTPS ou localhost) et un écran assez grand pour viser. */
export function gazeAvailable(): boolean {
  return typeof window !== "undefined" && window.isSecureContext && Boolean(navigator.mediaDevices?.getUserMedia) && window.innerWidth >= 700;
}

export class GazeTracker {
  private constructor(
    private video: HTMLVideoElement,
    private stream: MediaStream,
    private landmarker: FaceLandmarker,
    private model: { wx: number[]; wy: number[] } | null = null,
  ) {}

  static async start(video: HTMLVideoElement): Promise<GazeTracker> {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: 640, height: 480 }, audio: false });
    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;
    await video.play();
    const { FilesetResolver, FaceLandmarker } = await import("@mediapipe/tasks-vision");
    const vision = await FilesetResolver.forVisionTasks(WASM);
    const landmarker = await FaceLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: MODEL, delegate: "GPU" },
      runningMode: "VIDEO",
      numFaces: 1,
    });
    return new GazeTracker(video, stream, landmarker);
  }

  /** Caractéristiques de la dernière image, ou null si aucun visage n'est vu. */
  features(): number[] | null {
    if (this.video.readyState < 2) return null;
    const res = this.landmarker.detectForVideo(this.video, performance.now());
    const lm = res.faceLandmarks?.[0];
    return lm ? gazeFeatures(lm) : null;
  }

  /** Recueille des caractéristiques pendant `ms` millisecondes, en regardant une cible. */
  async collect(ms: number): Promise<number[][]> {
    const out: number[][] = [];
    const end = performance.now() + ms;
    while (performance.now() < end) {
      const f = this.features();
      if (f) out.push(f);
      await new Promise((r) => requestAnimationFrame(() => r(null)));
    }
    return out;
  }

  calibrate(samples: { features: number[][]; target: Point }[]): boolean {
    const feats = samples.flatMap((s) => s.features);
    const targets = samples.flatMap((s) => s.features.map(() => s.target));
    if (feats.length < 20) return false;
    this.model = fitGaze(feats, targets);
    return true;
  }

  /** Point regardé, en proportion de l'écran (0 à 1), ou null. */
  gaze(): Point | null {
    if (!this.model) return null;
    const f = this.features();
    return f ? predictGaze(this.model, f) : null;
  }

  stop(): void {
    for (const t of this.stream.getTracks()) t.stop();
    this.video.srcObject = null;
    this.landmarker.close();
  }
}
