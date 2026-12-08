import { useEffect, useRef, useState } from "react";
import { Download, ShieldCheck } from "lucide-react";

export function DeliveryQrCard({
  payload,
  secretCode,
  orderId,
}: {
  payload: string;
  secretCode?: string;
  orderId: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [svgMarkup, setSvgMarkup] = useState("");

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const { BrowserQRCodeSvgWriter } = await import("@zxing/browser");
        const writer = new BrowserQRCodeSvgWriter();
        const svgEl = writer.write(payload, 220, 220);
        svgEl.setAttribute("class", "mx-auto h-44 w-44 rounded-xl bg-white p-2");
        svgEl.setAttribute("role", "img");
        svgEl.setAttribute("aria-label", `Delivery verification QR code for order ${orderId}`);
        if (!active || !containerRef.current) return;
        containerRef.current.innerHTML = "";
        containerRef.current.appendChild(svgEl);
        setSvgMarkup(new XMLSerializer().serializeToString(svgEl));
      } catch {
        // Fallback shows text code if SVG generation fails
      }
    })();
    return () => {
      active = false;
    };
  }, [payload, orderId]);

  function downloadQr() {
    if (!svgMarkup) return;
    const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `dhungro-delivery-qr-${orderId.slice(0, 8)}.svg`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="mt-3 rounded-2xl border border-emerald-300/80 bg-white p-4 text-center text-fg shadow-xs">
      <p className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-emerald-800 uppercase">
        <ShieldCheck className="size-4" />
        Compulsory Delivery Verification QR
      </p>
      <p className="mt-1 text-xs leading-relaxed text-muted">
        Save this QR code. When our rider arrives, let them scan it and sign on-screen to complete
        double verification.
      </p>
      <div ref={containerRef} className="my-3 flex justify-center" />
      {secretCode && (
        <p className="font-mono text-xs font-semibold text-fg">
          Backup Code: <span className="rounded bg-bg px-2 py-0.5">{secretCode}</span>
        </p>
      )}
      {svgMarkup && (
        <button
          type="button"
          onClick={downloadQr}
          className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-border bg-bg px-3.5 py-2 text-xs font-semibold text-fg hover:bg-surface-muted"
        >
          <Download className="size-3.5" />
          Save QR Code
        </button>
      )}
    </div>
  );
}
