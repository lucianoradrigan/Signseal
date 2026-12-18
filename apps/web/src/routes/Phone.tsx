import { useHealth } from "@/lib/health";
import { Card, Notice } from "@/components/ui/card";

/** Instrucciones para instalar la CA local de Caddy en el celular (necesaria para https en la red local). */
export default function Phone() {
  const { data } = useHealth();
  const base = data?.lan_url ?? location.origin;
  const http = base.replace(/^https:/, "http:");
  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-3xl font-semibold">Use SignSeal on your phone</h1>
      <Notice>
        The camera only works on secure (https) pages. SignSeal makes its own local certificate, so your phone has to trust it
        once. It is only valid for this computer on your Wi-Fi; nothing is published on the internet.
      </Notice>
      <Card className="space-y-3">
        <h2 className="text-xl font-semibold">1. Download the certificate</h2>
        <p>On the phone, open <a className="font-mono underline" href={`${http}/signseal-ca.crt`}>{http}/signseal-ca.crt</a> (plain http, same Wi-Fi).</p>
      </Card>
      <Card className="space-y-3">
        <h2 className="text-xl font-semibold">2a. Android</h2>
        <ol className="list-decimal space-y-1 pl-6">
          <li>Settings → Security &amp; privacy → More security settings → Encryption &amp; credentials → Install a certificate → CA certificate.</li>
          <li>Pick <span className="font-mono">signseal-local-ca.crt</span> from Downloads and confirm.</li>
          <li>Open <span className="font-mono">{base}</span> in Chrome.</li>
        </ol>
        <p className="text-sm text-muted">Menu names vary by brand; search Settings for "CA certificate".</p>
      </Card>
      <Card className="space-y-3">
        <h2 className="text-xl font-semibold">2b. iPhone / iPad</h2>
        <ol className="list-decimal space-y-1 pl-6">
          <li>Open the link in Safari and allow the profile download.</li>
          <li>Settings → General → VPN &amp; Device Management → install the "Caddy Local Authority" profile.</li>
          <li>Settings → General → About → Certificate Trust Settings → turn on full trust for it.</li>
          <li>Open <span className="font-mono">{base}</span> in Safari.</li>
        </ol>
      </Card>
      <Card className="space-y-2">
        <h2 className="text-xl font-semibold">Remove it later</h2>
        <p>Delete the certificate (Android: Encryption &amp; credentials → User credentials; iOS: VPN &amp; Device Management) when you stop testing.</p>
      </Card>
    </div>
  );
}
