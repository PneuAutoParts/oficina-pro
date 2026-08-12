import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/context/AuthContext";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "OficinaCalc Pro | Gestão para oficinas diesel leve" },
      {
        name: "description",
        content:
          "SaaS de gestão para oficinas mecânicas de diesel leve: OS, orçamentos, estoque e financeiro.",
      },
      { property: "og:title", content: "OficinaCalc Pro | Gestão para oficinas diesel leve" },
      {
        property: "og:description",
        content:
          "SaaS de gestão para oficinas mecânicas de diesel leve: OS, orçamentos, estoque e financeiro.",
      },
    ],
  }),
  component: IndexRedirect,
});

function IndexRedirect() {
  const { session, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;
    navigate({ to: session ? "/dashboard" : "/login", replace: true });
  }, [loading, session, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
      Carregando OficinaCalc Pro...
    </div>
  );
}
