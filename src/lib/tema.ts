// VISUAL-V4 — tema por pessoa (salvo neste aparelho): automático (segue o sistema), claro ou escuro. Padrão: escuro.
import { useEffect, useState } from "react";

export type Tema = "auto" | "claro" | "escuro";
export const CHAVE_TEMA = "oc_tema";
export const TEMAS: Array<{ id: Tema; nome: string }> = [
  { id: "auto", nome: "Automático (como o aparelho)" },
  { id: "claro", nome: "Claro" },
  { id: "escuro", nome: "Escuro" },
];

/** roda no <head> antes da tela aparecer (sem piscar); texto fixo, sem dado de usuário */
export const SCRIPT_TEMA = `(function(){try{var t=localStorage.getItem("${CHAVE_TEMA}")||"escuro";var c=t==="claro"||(t==="auto"&&window.matchMedia("(prefers-color-scheme: light)").matches);var h=document.documentElement;h.classList.toggle("claro",c);h.classList.toggle("dark",!c);}catch(e){}})();`;

function lerTema(): Tema {
  if (typeof window === "undefined") return "escuro";
  const t = window.localStorage.getItem(CHAVE_TEMA);
  return t === "claro" || t === "auto" ? t : "escuro";
}

function aplicar(t: Tema) {
  if (typeof document === "undefined") return;
  const claro = t === "claro" || (t === "auto" && window.matchMedia("(prefers-color-scheme: light)").matches);
  document.documentElement.classList.toggle("claro", claro);
  document.documentElement.classList.toggle("dark", !claro);
}

export function useTema() {
  const [tema, setTemaState] = useState<Tema>("escuro");
  useEffect(() => { setTemaState(lerTema()); }, []);
  useEffect(() => {
    aplicar(tema);
    if (tema !== "auto") return;
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    const mudou = () => aplicar("auto");
    mq.addEventListener("change", mudou);
    return () => mq.removeEventListener("change", mudou);
  }, [tema]);
  const setTema = (t: Tema) => { window.localStorage.setItem(CHAVE_TEMA, t); setTemaState(t); };
  return { tema, setTema };
}
