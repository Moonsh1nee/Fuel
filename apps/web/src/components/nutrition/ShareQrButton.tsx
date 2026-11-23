"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

interface SharePayload {
  deepLink: string;
  qrDataUrl: string;
}

/**
 * Shows a QR code that deep-links into the Expo app at fuel://food/:id.
 * Kept inline (no modal) so it works regardless of dialog API differences.
 */
export function ShareQrButton({ foodId }: { foodId: string }) {
  const [payload, setPayload] = useState<SharePayload | null>(null);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    if (payload) {
      setPayload(null);
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(`/api/v1/foods/${foodId}/share`);
      const body = (await response.json()) as { ok: boolean; data?: SharePayload };
      if (body.ok && body.data) setPayload(body.data);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <Button type="button" variant="outline" size="sm" onClick={toggle} disabled={busy}>
        {payload ? "Скрыть QR" : "QR"}
      </Button>
      {payload && (
        <div className="flex flex-col items-center gap-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={payload.qrDataUrl} alt="QR-код продукта" width={160} height={160} />
          <span className="text-[10px] text-muted-foreground">{payload.deepLink}</span>
        </div>
      )}
    </div>
  );
}
