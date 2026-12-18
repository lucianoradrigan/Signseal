import { Link } from "@tanstack/react-router";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { useHealth } from "@/lib/health";
import { Card } from "./ui/card";

/** QR con la URL de la red local (solo si el servidor arrancó con --lan y no estamos ya en el celular por esa URL). */
export function LanQr({ compact = false }: { compact?: boolean }) {
  const { data } = useHealth();
  const [svg, setSvg] = useState("");
  const url = data?.lan_url ?? null;
  useEffect(() => {
    if (url) QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#24124f", light: "#ffffff" } }).then(setSvg);
  }, [url]);
  if (!url || location.origin === url) return null;
  return (
    <Card className="flex flex-col items-start gap-4 sm:flex-row sm:items-center" data-testid="lan-qr">
      <div className="h-36 w-36 shrink-0 rounded-lg bg-white p-1" role="img" aria-label={`QR code for ${url}`} dangerouslySetInnerHTML={{ __html: svg }} />
      <div className="space-y-2">
        <h2 className="text-xl font-semibold">Open on your phone</h2>
        {!compact && <p className="text-muted">Same Wi-Fi only — SignSeal is not on the internet. Letters and Text → Sign work on phones.</p>}
        <p className="font-mono">{url}</p>
        <Link to="/phone" className="inline-flex min-h-12 items-center underline underline-offset-2">First time? Install the local certificate on your phone</Link>
      </div>
    </Card>
  );
}
