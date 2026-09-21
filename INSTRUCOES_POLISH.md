# FE-014 — Polish Mobile: Instruções de Integração

## 1. MobileNav — Navegação inferior para celular

**Arquivo criado:** src/components/onboarding/MobileNav.tsx
**Mover para:** src/components/layout/MobileNav.tsx

**Integrar no AppLayout.tsx:**
Adicionar o componente no final do JSX do AppLayout, antes do fechamento da div raiz:

```tsx
import { MobileNav } from "@/components/layout/MobileNav";

// No return do AppLayout, adicionar ao final:
<MobileNav />
```

**Adicionar padding bottom no content para não sobrepor o nav:**
No elemento main/content do AppLayout, adicionar:
```tsx
className="... pb-20 sm:pb-0"
```

---

## 2. Timer Mobile — Botões maiores

No src/components/os/TimerButton.tsx, os botões já usam `size="sm"`.
Para melhor toque no celular, trocar para `size="default"` nas linhas dos botões
Iniciar / Pausar / Concluir / Retomar.

---

## 3. Tabelas responsivas

Todas as tabelas no financeiro (contas-receber, contas-pagar, caixa) já têm
`overflow-x-auto`. No mobile, adicionar no `<table>` a classe `min-w-[640px]`
para forçar scroll horizontal em vez de quebrar layout.

---

## 4. Kanban scroll mobile

O Kanban em _app.os.index.tsx já tem `overflow-x-auto` e `flex-shrink-0 w-64`.
Adicionar no container externo:
```tsx
className="... -mx-4 px-4 sm:mx-0 sm:px-0"
```
Isso remove o padding lateral no mobile e permite scroll até as bordas.

---

## 5. Safe area insets (iPhone com notch)

No index.css ou no elemento raiz, já existe o padrão de safe-area.
O MobileNav.tsx já usa `paddingBottom: env(safe-area-inset-bottom, 0px)`.

---

## 6. Onboarding — Rota

O arquivo _app.onboarding.tsx precisa ser acessível em /onboarding.
No AppLayout, detectar se config_oficina está vazia e redirecionar:

```tsx
// No useEffect do AppLayout ou em um hook dedicado:
const { data: config } = useQuery({
  queryKey: ["config-existe"],
  queryFn: async () => {
    const { data } = await supabase.from("config_oficina").select("id").limit(1).single();
    return data;
  },
});

// Se não existe config e não está na rota de onboarding:
if (!config && !location.pathname.includes("onboarding")) {
  navigate({ to: "/onboarding" });
}
```
