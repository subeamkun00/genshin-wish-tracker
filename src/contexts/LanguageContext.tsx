import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type Language = "th" | "en";
type LanguageContextValue = { language: Language; setLanguage: (language: Language) => void; t: (english: string, thai: string) => string };
const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem("genshin-tracker-language");
    return saved === "en" ? "en" : "th";
  });
  const setLanguage = (next: Language) => {
    setLanguageState(next);
    localStorage.setItem("genshin-tracker-language", next);
    document.documentElement.lang = next;
  };
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  const value = useMemo(() => ({ language, setLanguage, t: (english: string, thai: string) => language === "th" ? thai : english }), [language]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used within LanguageProvider");
  return context;
}
