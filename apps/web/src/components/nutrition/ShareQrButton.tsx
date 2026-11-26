"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

interface SharePayload { deepLink:string; qrDataUrl:string }

export function ShareQrButton({id,kind,label}:{id:string;kind:"recipes"|"foods";label:string}){
  const [payload,setPayload]=useState<SharePayload|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function toggle(){
    if(payload){setPayload(null);return;}
    setBusy(true);setError("");
    try{
      const res=await fetch("/api/v1/"+kind+"/"+encodeURIComponent(id)+"/share");
      const body=await res.json() as {data?:SharePayload;ok:boolean};
      if(!res.ok || !body.ok || !body.data) throw new Error();
      setPayload(body.data);
    }catch{setError("Не удалось получить QR-код. Попробуй ещё раз.");}
    finally{setBusy(false);}
  }
  return <div className="min-w-0 space-y-1">
    <Button type="button" variant="outline" size="sm" aria-label={"QR-код · "+label} aria-expanded={!!payload} disabled={busy} onClick={toggle}>{busy?"Загрузка…":payload?"Скрыть QR":"QR"}</Button>
    {error && <p role="alert" className="text-sm">{error}</p>}
    {payload && <div className="max-w-40 space-y-1">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={payload.qrDataUrl} alt={"QR-код · "+label} width={160} height={160}/>
      <a className="text-sm text-primary underline" href={payload.deepLink}>Открыть в приложении</a>
    </div>}
  </div>;
}
