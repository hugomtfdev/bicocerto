"use client";
import { useEffect, useRef } from "react";

// Foco apenas quando surge uma mensagem nova, sem capturar foco a cada render.
export default function FormError({ id, message }: { id: string; message?: string | null }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (message) ref.current?.focus(); }, [message]);
  if (!message) return null;
  return <p ref={ref} id={id} role="alert" tabIndex={-1} className="my-4 rounded-xl bg-red-50 p-4 font-semibold text-red-800">{message}</p>;
}
