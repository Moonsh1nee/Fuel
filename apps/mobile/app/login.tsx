import { Redirect } from "expo-router";
import { AccountGate } from "@/lib/account-gate";
export default function LoginScreen() {
  return <AccountGate><Redirect href="/(tabs)" /></AccountGate>;
}
