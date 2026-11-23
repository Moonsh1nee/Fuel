import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import * as SecureStore from "expo-secure-store";
import { api, describeApiError, unwrap, TOKEN_KEY, type ApiEnvelope, type ApiUser } from "@/lib/api";

type Status = "loading" | "signedOut" | "signedIn";

interface AuthContextValue {
  status: Status;
  user: ApiUser | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [user, setUser] = useState<ApiUser | null>(null);

  const loadUser = useCallback(async () => {
    const token = await SecureStore.getItemAsync(TOKEN_KEY);
    if (!token) {
      setUser(null);
      setStatus("signedOut");
      return;
    }
    try {
      const response = await api.get<ApiEnvelope<ApiUser>>("/auth/me");
      setUser(unwrap(response.data));
      setStatus("signedIn");
    } catch {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
      setUser(null);
      setStatus("signedOut");
    }
  }, []);

  useEffect(() => {
    void loadUser();
  }, [loadUser]);

  const signIn = useCallback(async (email: string, password: string) => {
    try {
      const response = await api.post<ApiEnvelope<{ token: string; user: ApiUser }>>("/auth/login", {
        email: email.trim().toLowerCase(),
        password,
      });
      const data = unwrap(response.data);
      await SecureStore.setItemAsync(TOKEN_KEY, data.token);
      setUser(data.user);
      setStatus("signedIn");
    } catch (error) {
      throw new Error(describeApiError(error));
    }
  }, []);

  const signOut = useCallback(async () => {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    setUser(null);
    setStatus("signedOut");
  }, []);

  const value = useMemo(
    () => ({ status, user, signIn, signOut }),
    [status, user, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
