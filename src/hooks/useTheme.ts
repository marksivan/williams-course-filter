import { useEffect, useState } from "react";
import { applyTheme, preferredTheme, type ThemeMode } from "../lib/theme";

export function useTheme() {
  const [theme, setTheme] = useState<ThemeMode>(() => preferredTheme());

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  function toggleTheme() {
    setTheme((current) => (current === "dark" ? "light" : "dark"));
  }

  return { theme, toggleTheme };
}
