import { requireUser } from "@/lib/auth-helpers";
import { Dashboard } from "@/components/dashboard/Dashboard";

export default async function DashboardPage() {
  return <Dashboard userId={await requireUser()}/>;
}
