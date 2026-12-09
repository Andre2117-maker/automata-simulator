// src/hooks.ts
import { useEffect, useState } from "react";

/** useState que se lembra do valor entre visitas (localStorage). */
export function usePersistentState<T>(key: string, initial: T | (() => T)) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem("lab-automatos:" + key);
      if (raw !== null) return JSON.parse(raw) as T;
    } catch {
      /* armazenamento indisponível */
    }
    return typeof initial === "function" ? (initial as () => T)() : initial;
  });
  useEffect(() => {
    try {
      localStorage.setItem("lab-automatos:" + key, JSON.stringify(value));
    } catch {
      /* ignora */
    }
  }, [key, value]);
  return [value, setValue] as const;
}

/** Valor atrasado: evita recalcular a cada tecla. */
export function useDebounced<T>(value: T, ms = 250): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}
