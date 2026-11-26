import { createContext, useContext, useState, type ReactNode } from "react";
import { localCalendarDay } from "@fuel/shared";

import { useAuth } from "./auth";

const Context = createContext<{ day: string; setDay: (day: string) => void } | null>(null);

export function DiaryDayProvider({ children }: { children: ReactNode }) {
  const account = useAuth().session?.user.id;
  const [selection, setSelection] = useState<{ account?: string; day: string } | null>(null);
  const day = selection && selection.account === account ? selection.day : localCalendarDay();
  const setDay = (value: string) => setSelection({ account, day: value });
  return <Context.Provider value={{ day, setDay }}>{children}</Context.Provider>;
}

export function useDiaryDay() {
  const value = useContext(Context);
  if (!value) throw new Error("DiaryDayProvider is missing");
  return value;
}
