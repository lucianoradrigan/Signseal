import { Link, useNavigate } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { CameraCheck } from "@/components/CameraCheck";
import { Seal } from "@/components/Seal";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { isPhoneLike } from "@/lib/device";
import { cn } from "@/lib/utils";
import { useSettings, type Hand } from "@/store/settings";

/** Primera vez: mano dominante (lateralidad declarada), prueba de cámara y privacidad. Se recuerda en el dispositivo. */
export default function Welcome() {
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const hand = useSettings((s) => s.dominantHand);
  const setHand = useSettings((s) => s.setHand);
  const setOnboarded = useSettings((s) => s.setOnboarded);
  const phone = useMemo(isPhoneLike, []);
  const nav = useNavigate();
  const finish = () => { setOnboarded(true); void nav({ to: "/" }); };
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-2">
        <p className="text-label tabular-nums text-muted" aria-live="polite">Step {step + 1} of 3</p>
        <div aria-hidden className="grid grid-cols-3 gap-2">{[0, 1, 2].map((i) => <span key={i} className={cn("h-1.5 rounded-full", i <= step ? "bg-brand-700" : "bg-brand-100")} />)}</div>
      </div>
      {step === 0 && (
        <section className="animate-panel space-y-6" aria-labelledby="w-hand">
          <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
            <Seal pose="wave" className="sm:h-32 sm:w-32" />
            <div className="space-y-1">
              <h1 id="w-hand" className="text-title">Which hand do you sign with?</h1>
              <p className="text-muted">Your dominant hand does the fingerspelling and leads in one-handed signs. The signer and the practice follow your choice.</p>
            </div>
          </div>
          <fieldset className="grid grid-cols-2 gap-3">
            <legend className="sr-only">Dominant hand</legend>
            {(["right", "left"] as Hand[]).map((h) => (
              <label key={h} className="flex min-h-16 cursor-pointer items-center gap-3 rounded-xl px-4 font-medium ring-1 ring-field has-[:checked]:bg-active-bg has-[:checked]:ring-2 has-[:checked]:ring-active-line">
                <input type="radio" name="hand" value={h} checked={hand === h} onChange={() => setHand(h)} className="h-5 w-5 accent-brand-700" />
                {h === "right" ? "Right hand" : "Left hand"}
              </label>
            ))}
          </fieldset>
          <Button size="lg" onClick={() => setStep(1)} data-testid="welcome-next">Continue</Button>
        </section>
      )}
      {step === 1 && (
        <section className="animate-panel space-y-4" aria-labelledby="w-cam">
          <h1 id="w-cam" className="text-title">Camera check</h1>
          <p className="text-muted">{phone
            ? "Hold the phone steady and show your hand inside the box. On phones you can practice letters and look up signs."
            : "Sit about an arm's length away so your face, shoulders and both hands fit inside the outline. Good light in front of you helps."}</p>
          <CameraCheck task={phone ? "hand" : "holistic"} />
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => setStep(2)} data-testid="welcome-next">Looks good</Button>
            <Button variant="outline" onClick={() => setStep(2)}>Skip for now</Button>
          </div>
        </section>
      )}
      {step === 2 && (
        <section className="animate-panel space-y-4" aria-labelledby="w-priv">
          <h1 id="w-priv" className="text-title">Your privacy</h1>
          <Card className="flex gap-4">
            <ShieldCheck aria-hidden className="h-8 w-8 shrink-0 text-moss-700" />
            <p className="text-lg">Nothing leaves this device: the camera is processed in your browser, and no video or hand points are uploaded.</p>
          </Card>
          <p className="text-muted">SignSeal is a learning tool, not an interpreter. You can change these choices any time in <Link to="/settings" className="underline">Settings</Link>.</p>
          <Button onClick={finish} data-testid="welcome-done">Start using SignSeal</Button>
        </section>
      )}
    </div>
  );
}
