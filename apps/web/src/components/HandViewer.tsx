/**
 * Visor del esqueleto de la mano (alfabeto.json: 21 puntos por letra). 2D = vista frontal ortográfica; 3D = perspectiva
 * con arrastre para rotar. Para zurdos se espeja (x → 1 − x). three.js se carga solo en esta ruta.
 */
import { useEffect, useRef } from "react";
import { HAND_BONES } from "@signseal/asl-core";

export function HandViewer({ points, mode, mirrored, label }: { points: number[][]; mode: "2d" | "3d"; mirrored: boolean; label: string }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let disposed = false;
    let cleanup = () => {};
    (async () => {
      const THREE = await import("three");
      const { OrbitControls } = await import("three/examples/jsm/controls/OrbitControls.js");
      if (disposed || !host.current) return;
      const el = host.current;
      const w = el.clientWidth, h = Math.max(280, Math.round(w * 0.8));
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(2, devicePixelRatio));
      renderer.setSize(w, h);
      el.appendChild(renderer.domElement);
      renderer.domElement.setAttribute("aria-hidden", "true");
      const scene = new THREE.Scene();
      const P = points.map(([x, y, z]) => new THREE.Vector3(((mirrored ? 1 - x : x) - 0.5) * 2, -(y - 0.5) * 2, -z * 2));
      const c = P.reduce((a, b) => a.add(b), new THREE.Vector3()).multiplyScalar(1 / P.length);
      P.forEach((p) => p.sub(c));
      const camera = mode === "2d" ? new THREE.OrthographicCamera(-0.8, 0.8, 0.8 * (h / w), -0.8 * (h / w), 0.01, 10)
        : new THREE.PerspectiveCamera(40, w / h, 0.01, 10);
      camera.position.set(0, 0, 2.2);
      const bones = new THREE.BufferGeometry().setFromPoints(HAND_BONES.flatMap(([a, b]) => [P[a], P[b]]));
      scene.add(new THREE.LineSegments(bones, new THREE.LineBasicMaterial({ color: 0x3d1d86, linewidth: 2 })));
      const jg = new THREE.SphereGeometry(0.035, 16, 12);
      const tip = new THREE.MeshBasicMaterial({ color: 0xb45309 }), joint = new THREE.MeshBasicMaterial({ color: 0x1d6a6b });
      P.forEach((p, i) => { const m = new THREE.Mesh(jg, [4, 8, 12, 16, 20].includes(i) ? tip : joint); m.position.copy(p); scene.add(m); });
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableRotate = mode === "3d"; controls.enablePan = false; controls.enableZoom = mode === "3d";
      let raf = 0;
      const loop = () => { controls.update(); renderer.render(scene, camera); raf = requestAnimationFrame(loop); };
      loop();
      cleanup = () => { cancelAnimationFrame(raf); controls.dispose(); renderer.dispose(); jg.dispose(); bones.dispose(); el.removeChild(renderer.domElement); };
    })();
    return () => { disposed = true; cleanup(); };
  }, [points, mode, mirrored]);
  return <div ref={host} role="img" aria-label={label} className="w-full overflow-hidden rounded-2xl bg-white ring-1 ring-black/5" />;
}
