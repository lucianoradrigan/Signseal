/**
 * /dev/avatar (I6, solo en desarrollo): banco de pruebas del avatar ASL. Presets, 52 blendshapes, formas de mano por
 * lado, idle, cámara frente / ¾ y lista de lo que le falta al modelo cargado. ?model=/ruta.glb carga otro GLB local.
 */
import { useMemo, useState } from "react";
import * as THREE from "three";
import { AslAvatar } from "@/avatar/AslAvatar";
import type { AvatarController } from "@/avatar/controller";
import { ARKIT_52, ARKIT_P0, HAND_SHAPES, PRESETS } from "@/avatar/spec";
import { Button } from "@/components/ui/button";

export default function DevAvatar() {
  const modelUrl = useMemo(() => new URLSearchParams(location.search).get("model") ?? undefined, []);
  const [ctl, setCtl] = useState<AvatarController | null>(null);
  const [yaw, setYaw] = useState(0);
  const [idle, setIdle] = useState(true);
  const [vals, setVals] = useState<Record<string, number>>({});
  const [preset, setPreset] = useState("nmm_yes_no_question");
  const [hold, setHold] = useState(true);
  const [space, setSpace] = useState(false);
  /** manos frente al pecho, palmas hacia la cámara (IK + muñeca): para ver las formas de mano */
  const signingSpace = (on: boolean) => {
    setSpace(on);
    if (!ctl) return;
    const b = ctl.model.bones, P = (n: string) => b.get(n)?.getWorldPosition(new THREE.Vector3());
    const l = P("leftUpperArm"), r = P("rightUpperArm"), hips = P("hips");
    if (!l || !r || !hips) return;
    const sw = l.distanceTo(r), q = ctl.model.root.getWorldQuaternion(new THREE.Quaternion());
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(q), side = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
    for (const [s, sx] of [["left", 1], ["right", -1]] as const) {
      const sh = s === "left" ? l : r;
      const T = on ? sh.clone().addScaledVector(side, -sx * sw * 0.05).addScaledVector(new THREE.Vector3(0, 1, 0), -sw * 0.25).addScaledVector(fwd, sw * 1.2) : null;
      ctl.setArmTarget(s, T, { palmNormal: fwd, ms: 400 });
    }
  };
  const set = (k: string, v: number) => { setVals((o) => ({ ...o, [k]: v })); ctl?.setBlendshape(k, v, { ms: 60 }); };
  return (
    <main className="mx-auto max-w-6xl space-y-4 p-4" data-testid="dev-avatar">
      <h1 className="text-2xl font-bold">Avatar test bench</h1>
      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-3">
          <AslAvatar modelUrl={modelUrl} yawDeg={yaw} onController={(c) => { setCtl(c); c?.setIdle(idle); }} />
          <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label="Camera and idle">
            <Button variant={yaw === 0 ? "primary" : "ghost"} onClick={() => setYaw(0)} data-testid="cam-front">Front</Button>
            <Button variant={yaw === 35 ? "primary" : "ghost"} onClick={() => setYaw(35)} data-testid="cam-34">¾</Button>
            <Button variant={space ? "primary" : "ghost"} onClick={() => signingSpace(!space)} data-testid="signing-space">Signing space</Button>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={idle} onChange={(e) => { setIdle(e.target.checked); ctl?.setIdle(e.target.checked); }} data-testid="idle" />Idle</label>
          </div>
          <section className="space-y-2 rounded-xl bg-surface p-3" aria-label="Presets">
            <div className="flex flex-wrap items-center gap-2">
              <select value={preset} onChange={(e) => setPreset(e.target.value)} className="min-h-10 rounded-lg px-2" data-testid="preset-select" aria-label="Preset">
                {Object.keys(PRESETS).map((k) => <option key={k} value={k}>{k}{PRESETS[k].meaning ? ` — ${PRESETS[k].meaning}` : ""}</option>)}
              </select>
              <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={hold} onChange={(e) => setHold(e.target.checked)} />Release after 1.5 s</label>
              <Button onClick={() => ctl?.applyPreset(preset, { ms: 180, holdMs: hold ? 1500 : undefined })} data-testid="preset-apply">Apply</Button>
              <Button variant="ghost" onClick={() => ctl?.clearPreset({ ms: 180 })}>Neutral</Button>
            </div>
            {(["left", "right"] as const).map((side) => (
              <div key={side} className="flex items-center gap-2 text-sm">
                <span className="w-24 capitalize">{side} hand</span>
                <select defaultValue="" onChange={(e) => ctl?.setHandShape(side, e.target.value || null, { ms: 250 })} className="min-h-10 rounded-lg px-2" data-testid={`hand-${side}`} aria-label={`${side} hand shape`}>
                  <option value="">(sign pose)</option>
                  {Object.keys(HAND_SHAPES).map((k) => <option key={k} value={k}>{k}</option>)}
                </select>
              </div>
            ))}
          </section>
          {ctl && (
            <section className="rounded-xl bg-surface p-3 text-sm" aria-label="Missing in this model" data-testid="missing">
              <p><strong>Missing bones ({ctl.missingBones.length}):</strong> {ctl.missingBones.join(", ") || "none"}</p>
              <p><strong>Missing blendshapes ({ctl.missingBlendshapes.length}/52):</strong> {ctl.missingBlendshapes.join(", ") || "none"}</p>
              <p><strong>Missing P0 for ASL:</strong> {ARKIT_P0.filter((n) => ctl.missingBlendshapes.includes(n)).join(", ") || "none"}</p>
            </section>
          )}
        </div>
        <section className="max-h-[80vh] space-y-1 overflow-y-auto rounded-xl bg-surface p-3" aria-label="Blendshapes">
          <div className="flex items-center justify-between"><h2 className="font-semibold">Blendshapes (ARKit 52)</h2>
            <Button variant="ghost" size="md" onClick={() => { setVals({}); ARKIT_52.forEach((k) => ctl?.setBlendshape(k, 0, { ms: 120 })); }}>Reset</Button></div>
          {ARKIT_52.map((k) => {
            const miss = !!ctl?.missingBlendshapes.includes(k);
            return (
              <label key={k} className={`grid grid-cols-[1fr_7rem] items-center gap-2 text-xs ${miss ? "text-muted line-through" : ""}`}>
                <span>{k}{ARKIT_P0.includes(k) ? " ·P0" : ""}</span>
                <input type="range" min={0} max={1} step={0.01} value={vals[k] ?? 0} disabled={miss || !ctl} onChange={(e) => set(k, Number(e.target.value))} aria-label={k} />
              </label>
            );
          })}
        </section>
      </div>
    </main>
  );
}
