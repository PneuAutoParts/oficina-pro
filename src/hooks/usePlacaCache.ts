const PREFIX = "placa_cache_";
const TTL = 24 * 60 * 60 * 1000;

export interface PlacaCacheEntry {
  marca?: string | null;
  modelo?: string | null;
  ano?: number | null;
  ano_modelo?: number | null;
  cor?: string | null;
  combustivel?: string | null;
  categoria?: string | null;
  chassi?: string | null;
  renavam?: string | null;
}

export function usePlacaCache() {
  const getCache = (placa: string): PlacaCacheEntry | null => {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(`${PREFIX}${placa}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { at: number; data: PlacaCacheEntry };
      if (Date.now() - parsed.at > TTL) {
        window.localStorage.removeItem(`${PREFIX}${placa}`);
        return null;
      }
      return parsed.data;
    } catch {
      return null;
    }
  };

  const setCache = (placa: string, dados: PlacaCacheEntry) => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(`${PREFIX}${placa}`, JSON.stringify({ at: Date.now(), data: dados }));
    } catch {
      /* storage indisponível */
    }
  };

  const clearCache = () => {
    if (typeof window === "undefined") return;
    Object.keys(window.localStorage)
      .filter((key) => key.startsWith(PREFIX))
      .forEach((key) => window.localStorage.removeItem(key));
  };

  return { getCache, setCache, clearCache };
}
