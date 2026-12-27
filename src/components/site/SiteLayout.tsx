// SITE-001 — layout do site de apresentação (/site e /site/app): claro, independente do tema escuro do sistema.
// Textos: docs/site/COPY.md (fonte da copy; altere lá e aqui juntos).
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, Loader2, Menu, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { MARCA } from "@/lib/marca";

// SITE-004 — de qual anúncio veio a visita: guarda na sessão do navegador os parâmetros UTM, a plataforma do clique
// (gclid = Google, fbclid = Meta...), a página de chegada e o site de onde veio. Vale o primeiro anúncio da visita:
// se a pessoa navega para outra página do site, a origem não se perde. Não guarda o id do clique, só a plataforma.
const CHAVE_ANUNCIO = "oc_origem_anuncio";
const CLIQUES: Array<[string, string]> = [["gclid", "google"], ["gbraid", "google"], ["wbraid", "google"], ["fbclid", "meta"], ["msclkid", "microsoft"], ["ttclid", "tiktok"]];
function guardarOrigemAnuncio() {
  try {
    if (sessionStorage.getItem(CHAVE_ANUNCIO)) return;
    const q = new URLSearchParams(window.location.search); const o: Record<string, string> = {};
    for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"]) { const v = q.get(k); if (v) o[k] = v.slice(0, 150); }
    const c = CLIQUES.find(([k]) => q.has(k)); if (c) o["clique"] = c[1];
    o["pagina"] = window.location.pathname.slice(0, 200);
    if (document.referrer) { try { const h = new URL(document.referrer).hostname; if (h && h !== window.location.hostname) o["veio_de"] = h.slice(0, 120); } catch { /* referrer inválido */ } }
    sessionStorage.setItem(CHAVE_ANUNCIO, JSON.stringify(o));
  } catch { /* navegador sem sessionStorage: segue sem a origem */ }
}
function lerOrigemAnuncio(): Record<string, string> | null {
  try { const v = sessionStorage.getItem(CHAVE_ANUNCIO); return v ? (JSON.parse(v) as Record<string, string>) : null; } catch { return null; }
}

export function SiteLayout({ children }: { children: ReactNode }) {
  const [aberto, setAberto] = useState(false);
  useEffect(() => { guardarOrigemAnuncio(); }, []);
  const links: Array<[string, string]> = [["/site#funcionalidades", "Funcionalidades"], ["/site#como-funciona", "Como funciona"], ["/site/precificacao", "Preço certo"], ["/site/app", "O app"], ["/site/planos", "Planos"], ["/site#contato", "Contato"]];
  return (
    <div className="min-h-screen bg-white text-slate-900 antialiased" style={{ colorScheme: "light" }}>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Link to="/site" className="flex items-center" aria-label={`${MARCA.NOME} — início`}><img src="/site/logo.png" alt={MARCA.NOME} className="h-10 w-auto" /></Link>
          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
            {links.map(([h, t]) => <a key={h} href={h} className="hover:text-slate-900">{t}</a>)}
            <Link to="/login" className="rounded-lg border border-slate-300 px-3 py-1.5 text-slate-800 hover:bg-slate-50">Entrar no sistema</Link>
            <a href="/site#contato" className="rounded-lg bg-blue-600 px-3 py-1.5 text-white hover:bg-blue-700">Agendar demonstração</a>
          </nav>
          <button type="button" className="md:hidden" onClick={() => setAberto((x) => !x)} aria-label="Abrir menu">{aberto ? <X className="size-6" /> : <Menu className="size-6" />}</button>
        </div>
        {aberto && (
          <nav className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
            {links.map(([h, t]) => <a key={h} href={h} onClick={() => setAberto(false)} className="block py-2 text-slate-700">{t}</a>)}
            <Link to="/login" className="mt-2 block rounded-lg border border-slate-300 px-3 py-2 text-center">Entrar no sistema</Link>
          </nav>
        )}
      </header>
      <main>{children}</main>
      <footer className="border-t border-slate-200 bg-slate-50">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 text-sm text-slate-600 sm:grid-cols-3">
          <div><img src="/site/logo.png" alt={MARCA.NOME} className="h-9 w-auto" /><p className="mt-2">Sistema de gestão para oficinas de carros, vans, utilitários e caminhões.</p></div>
          <div className="space-y-1"><p className="font-semibold text-slate-800">Conheça</p><a href="/site#funcionalidades" className="block hover:text-slate-900">Funcionalidades</a><a href="/site/app" className="block hover:text-slate-900">O app</a><a href="/site/precificacao" className="block hover:text-slate-900">Preço certo pelo custo</a><a href="/site/marketing" className="block hover:text-slate-900">Marketing e WhatsApp</a><a href="/site/os-rapida" className="block hover:text-slate-900">OS rápida pela placa</a><a href="/site/financeiro" className="block hover:text-slate-900">Financeiro e DRE</a><a href="/site/estoque" className="block hover:text-slate-900">Estoque parado</a><a href="/site/diesel-frotas" className="block hover:text-slate-900">Diesel, vans e frotas</a><a href="/site/balcao" className="block hover:text-slate-900">Venda balcão e NFC-e</a><a href="/site/planos" className="block hover:text-slate-900">Planos e preços</a><a href="/site#perguntas" className="block hover:text-slate-900">Perguntas frequentes</a></div>
          <div className="space-y-1"><p className="font-semibold text-slate-800">Já é cliente?</p><Link to="/login" className="block hover:text-slate-900">Entrar no sistema</Link></div>
        </div>
        <p className="pb-6 text-center text-xs text-slate-500">© {new Date().getFullYear()} {MARCA.NOME}</p>
      </footer>
    </div>
  );
}

/** formulário de contato: grava pela função site_lead_registrar (visitante só envia; quem lê é o administrador da plataforma) */
export function FormContato({ origem, plano }: { origem: string; plano?: string | undefined }) {
  const [f, setF] = useState({ nome: "", oficina: "", telefone: "", email: "", cidade: "", mensagem: "", site: "" });
  const [estado, setEstado] = useState<"livre" | "enviando" | "ok">("livre");
  const [erro, setErro] = useState<string | null>(null);
  const campo = (k: keyof typeof f, rotulo: string, extra?: Record<string, string>) => (
    <label className="block text-sm">
      <span className="font-medium text-slate-700">{rotulo}</span>
      <input value={f[k]} onChange={(e) => setF((x) => ({ ...x, [k]: e.target.value }))} data-testid={`site-${k}`}
        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" {...extra} />
    </label>
  );
  const enviar = async (e: React.FormEvent) => {
    e.preventDefault(); setErro(null);
    if (f.nome.trim().length < 2) { setErro("Informe seu nome."); return; }
    if (!f.telefone.trim() && !f.email.trim()) { setErro("Informe um telefone ou e-mail para a gente falar com você."); return; }
    setEstado("enviando");
    const chamar = (a: Record<string, unknown>) => (supabase.rpc as unknown as (fn: string, a: Record<string, unknown>) => Promise<{ error: { message: string; code?: string } | null }>)("site_lead_registrar", a);
    const base = { p_nome: f.nome, p_oficina: f.oficina, p_telefone: f.telefone, p_email: f.email, p_cidade: f.cidade, p_mensagem: f.mensagem, p_origem: origem, p_site: f.site };
    let { error } = await chamar({ ...base, p_utm: lerOrigemAnuncio() });
    // banco ainda sem a origem do anúncio (migration 109): envia o contato sem ela, para nunca perder um contato
    if (error && (error.code === "PGRST202" || error.message.includes("p_utm"))) ({ error } = await chamar(base));
    if (error) { setEstado("livre"); setErro(error.message.includes("inválid") || error.message.startsWith("Informe") ? error.message : "Não foi possível enviar agora. Confira os dados e tente de novo."); return; }
    setEstado("ok");
  };
  if (estado === "ok") return (
    <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-900" data-testid="site-enviado">
      <CheckCircle2 className="mt-0.5 size-5 shrink-0" /><div><p className="font-semibold">Recebemos seu contato.</p><p className="text-sm">Em breve falamos com você para marcar a demonstração.</p></div>
    </div>
  );
  return (
    <form onSubmit={(e) => void enviar(e)} className="space-y-3" data-testid="site-form">
      <div className="grid gap-3 sm:grid-cols-2">{campo("nome", "Seu nome *", { autoComplete: "name" })}{campo("oficina", "Nome da oficina")}</div>
      <div className="grid gap-3 sm:grid-cols-2">{campo("telefone", "WhatsApp / telefone", { inputMode: "tel", autoComplete: "tel", placeholder: "(11) 99999-9999" })}{campo("email", "E-mail", { type: "email", autoComplete: "email" })}</div>
      {campo("cidade", "Cidade / UF")}
      <label className="block text-sm"><span className="font-medium text-slate-700">O que você quer resolver na oficina? (opcional)</span>
        <textarea value={f.mensagem} onChange={(e) => setF((x) => ({ ...x, mensagem: e.target.value }))} rows={3} maxLength={1000}
          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" /></label>
      {/* campo escondido contra robôs */}
      <input tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.site} onChange={(e) => setF((x) => ({ ...x, site: e.target.value }))} className="absolute -left-[9999px] h-0 w-0 opacity-0" name="site" />
      {erro && <p className="text-sm text-red-600" data-testid="site-erro">{erro}</p>}
      <button type="submit" disabled={estado === "enviando"} data-testid="site-enviar" className="inline-flex w-full items-center justify-center rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60 sm:w-auto">
        {estado === "enviando" && <Loader2 className="mr-2 size-4 animate-spin" />} {plano ? `Quero o plano ${plano}` : "Quero uma demonstração"}
      </button>
      <p className="text-xs text-slate-500">Usamos seus dados só para falar com você sobre o {MARCA.NOME}.</p>
    </form>
  );
}
