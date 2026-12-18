/**
 * Componente del avatar ASL (I6): un lienzo three.js con la escena del spec, el GLB /models/avatar_asl.glb y el
 * avatarController. Sin muñecos de reemplazo: mientras carga, "Loading signer…"; si falta o falla, tarjeta con Retry.
 */
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { AvatarController } from "./controller";

export interface AslAvatarProps {
  modelUrl?: string;
  /** recibe el controlador cuando el modelo está listo (null al desmontar) */
  onController?: (c: AvatarController | null) => void;
  /** 0 = frente, 35 = ¾ */
  yawDeg?: number;
  className?: string;
  /** callback por frame (dt en s), antes de controller.update */
  onFrame?: (dt: number) => void;
}

export function AslAvatar({ modelUrl, onController, yawDeg = 0, className, onFrame }: AslAvatarProps) {
  const host = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [err, setErr] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [fps, setFps] = useState(0);
  const yaw = useRef(yawDeg);
  const frameCb = useRef(onFrame);
  frameCb.current = onFrame;
  const reframe = useRef<(() => void) | null>(null);
  useEffect(() => { yaw.current = yawDeg; reframe.current?.(); }, [yawDeg]);

  useEffect(() => {
    let disposed = false, cleanup = () => {};
    setState("loading"); setErr("");
    (async () => {
      const THREE = await import("three");
      const { setupRenderer, addAslLights, computeFraming } = await import("./scene");
      const { loadAslModel } = await import("./load");
      const { createAvatarController } = await import("./controller");
      const el = host.current; if (!el || disposed) return;
      const w = el.clientWidth, h = Math.max(320, Math.round(w * 0.75));
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.setSize(w, h);
      setupRenderer(renderer);
      renderer.domElement.setAttribute("aria-hidden", "true");
      el.appendChild(renderer.domElement);
      const scene = new THREE.Scene();
      addAslLights(scene);
      const camera = new THREE.PerspectiveCamera(32, w / h, 0.01, 30);
      cleanup = () => { renderer.dispose(); renderer.domElement.remove(); };
      let model;
      try { model = await loadAslModel(renderer, modelUrl); }
      catch (e) {
        if (disposed) return;
        const msg = e instanceof Error ? e.message : String(e);
        setErr(msg); setState("error"); console.warn("[avatar] model failed to load:", msg);
        return;
      }
      if (disposed) return;
      scene.add(model.root);
      const ctl = createAvatarController(model);
      const frame = () => { const f = computeFraming(model, w / h, yaw.current); camera.fov = f.fov; camera.position.copy(f.position); camera.lookAt(f.target); camera.updateProjectionMatrix(); };
      frame(); reframe.current = frame;
      onController?.(ctl);
      setState("ready");
      let raf = 0, last = performance.now(), n = 0, t0 = last;
      const loop = (now: number) => {
        raf = requestAnimationFrame(loop);
        const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now;
        frameCb.current?.(dt);
        ctl.update(dt);
        renderer.render(scene, camera);
        n++; if (now - t0 > 1000) { setFps(Math.round((n * 1000) / (now - t0))); n = 0; t0 = now; }
      };
      raf = requestAnimationFrame(loop);
      cleanup = () => { cancelAnimationFrame(raf); reframe.current = null; onController?.(null); renderer.dispose(); renderer.domElement.remove(); };
    })();
    return () => { disposed = true; cleanup(); };
  }, [modelUrl, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={className} data-testid="asl-avatar" data-avatar={state} data-fps={fps}>
      <div className="relative">
        <div ref={host} className="w-full overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_50%_35%,#ffffff_0%,#f7f6fb_60%,#eee8fb_100%)] ring-1 ring-line" role="img" aria-label="ASL signer" />
        {state === "loading" && (
          <div className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-muted" role="status">
            <span aria-hidden className="h-4 w-4 animate-spin rounded-full border-2 border-brand-200 border-t-brand-700" />Loading signer…
          </div>
        )}
        {state === "error" && (
          <div className="absolute inset-x-6 top-1/3 mx-auto max-w-sm space-y-3 rounded-2xl bg-white p-5 text-center shadow-lg ring-1 ring-bad-700" role="alert" data-testid="asl-avatar-error">
            <p className="text-lg font-semibold text-ink">The signer couldn't load.</p>
            <p className="break-words text-sm text-muted">{err}</p>
            <Button onClick={() => setAttempt((a) => a + 1)} data-testid="asl-avatar-retry">Retry</Button>
          </div>
        )}
      </div>
    </div>
  );
}
