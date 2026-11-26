import { useState, type ReactNode } from "react";
import { Text } from "react-native";
import { useAuth } from "./auth";
import { Button, Feedback, Field, QueryState, Screen, s } from "./ui";

export function AccountGate({ children }: { children: ReactNode }) {
  const { status, retry, message } = useAuth();
  if (status === "loading") return <Screen title="Fuel"><QueryState loading error={null} retry={retry} /></Screen>;
  if (status === "unavailable") return <Screen title="Соединение с Fuel"><Feedback message={message} />
    <Button label="Проверить соединение" onPress={retry} /></Screen>;
  if (status === "signedOut") return <LoginForm />;
  // A private route stays mounted through login, preserving the exact QR destination.
  return <>{children}</>;
}

function LoginForm() {
  const { signIn, message } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit() {
    setBusy(true); setError(null);
    try { await signIn(email, password); }
    catch (err) { setError(err instanceof Error ? err.message : "Не удалось войти."); }
    finally { setBusy(false); }
  }
  return <Screen title="Вход в Fuel">
    <Text style={s.hint}>Используйте аккаунт, созданный на сайте Fuel.</Text>
    <Field label="Email" autoCapitalize="none" keyboardType="email-address" autoComplete="email" value={email} onChangeText={setEmail} />
    <Field label="Пароль" secureTextEntry autoComplete="password" value={password} onChangeText={setPassword} />
    <Feedback message={error ?? message} />
    <Button primary label={busy ? "Вход…" : "Войти"} onPress={submit} disabled={busy || !email.trim() || !password} />
  </Screen>;
}
