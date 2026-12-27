/** Aviso de `?m2=candidato` (N10). Solo en desarrollo: no llega a ningún build. */
import { Notice } from "@/components/ui/card";
import type { Candidate } from "@/lib/wordCandidate";

export const CandidateNotice = ({ of: c }: { of: Candidate }) => (
  <Notice tone="coral" data-testid="candidate-notice" data-ok={c.error === undefined}>
    {c.error === undefined
      ? <><strong>Testing a candidate model</strong> ({c.name}, {c.sha.slice(0, 8)}), not the one SignSeal uses. These attempts are not saved. </>
      : <><strong>The candidate model did not load</strong> ({c.error}). You are practicing with the usual model. </>}
    <a className="underline" href="?m2=actual">Use the usual model</a>
  </Notice>
);
