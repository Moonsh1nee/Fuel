import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { createApi, describeApiError, unwrap, TOKEN_KEY, type ApiEnvelope, type ApiUser } from "./api";

import { discardPrivateData, restoreIdentity, revokeIdentity, unauthorized } from "./account-session";

interface Session {
  user: ApiUser;
  client: ReturnType<typeof createApi>;
  controller: AbortController;
  token: string;
}

type AuthState = { status: "loading" | "signedOut" | "unavailable"; session: null } | { status: "signedIn"; session: Session };
type Auth = AuthState & {
  retry: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  message: string | null;
};
const AuthContext = createContext<Auth | null>(null);

// Expo web is a preview. Credentials there live only in memory.
let browserToken: string | null = null;
const storage = {
  read: () => Platform.OS === "web" ? Promise.resolve(browserToken) : SecureStore.getItemAsync(TOKEN_KEY),
  write: async (token: string | null) => {
    if (Platform.OS === "web") browserToken = token;
    else if (token) await SecureStore.setItemAsync(TOKEN_KEY, token);
    else await SecureStore.deleteItemAsync(TOKEN_KEY);
  },
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const cache = useQueryClient();
  const [state, setState] = useState<AuthState>({ status: "loading", session: null });
  const [message, setMessage] = useState<string | null>(null);
  const current = useRef<Session | null>(null);
  const epoch = useRef(0);

  const clear = useCallback(() => {
    discardPrivateData(cache, current.current?.controller);
    current.current = null;
  }, [cache]);

  const end = useCallback(async (session: Session, notice: string | null) => {
    if (current.current !== session) return;
    ++epoch.current;
    clear();
    setState({ status: "loading", session: null });
    setMessage(notice);
    try {
      await storage.write(null);
      setState({ status: "signedOut", session: null });
    } catch {
      setMessage("Не удалось очистить защищённое хранилище. Повторите проверку.");
      setState({ status: "unavailable", session: null });
    }
  }, [clear]);

  const activate = useCallback((token: string, user: ApiUser) => {
    clear();
    const controller = new AbortController();
    const client = createApi(token, controller.signal);
    const session = { user, token, client, controller };
    current.current = session;
    client.interceptors.response.use(undefined, async error => {
      if (unauthorized(error)) await end(session, "Сессия истекла. Войдите снова.");
      throw error;
    });
    setMessage(null);
    setState({ status: "signedIn", session });
  }, [clear, end]);

  const restore = useCallback(async () => {
    const version = ++epoch.current;
    try {
      const result = await restoreIdentity(storage.read, async token => {
        const response = await createApi(token).get<ApiEnvelope<ApiUser>>("/auth/me");
        return unwrap(response.data);
      }, async () => { if (version === epoch.current) await storage.write(null); });
      if (version !== epoch.current) return;
      if (result.kind === "valid") activate(result.token, result.user);
      else {
        setMessage(result.kind === "expired" ? "Сессия истекла. Войдите снова." : null);
        setState({ status: "signedOut", session: null });
      }
    } catch (error) {
      if (version !== epoch.current) return;
      setMessage(describeApiError(error));
      setState({ status: "unavailable", session: null });
    }
  }, [activate]);

  const retry = async () => {
    setState({ status: "loading", session: null });
    await restore();
  };

  const dispose = useCallback(() => { ++epoch.current; clear(); }, [clear]);
  useEffect(() => { void restore(); return dispose; }, [restore, dispose]);

  const signIn = async (email: string, password: string) => {
    const version = ++epoch.current;
    try {
      const response = await createApi().post<ApiEnvelope<{ token: string; user: ApiUser }>>("/auth/login", {
        email: email.trim().toLowerCase(), password,
      });
      const { token, user } = unwrap(response.data);
      if (epoch.current !== version) return;
      await storage.write(token);
      if (epoch.current === version) activate(token, user);
    } catch (error) { throw new Error(describeApiError(error)); }
  };

  const signOut = async () => {
    const session = current.current;
    if (!session) return;
    try {
      await revokeIdentity(() => createApi(session.token).post("/auth/logout"));
    } catch (error) {
      throw new Error("Выход не подтверждён сервером. " + describeApiError(error));
    }
    await end(session, null);
  };

  return <AuthContext.Provider value={{ ...state, retry, signIn, signOut, message }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("AuthProvider is missing");
  return auth;
}

export function useAccount() {
  const { session } = useAuth();
  if (!session) throw new Error("Signed-in account required");
  return session;
}
