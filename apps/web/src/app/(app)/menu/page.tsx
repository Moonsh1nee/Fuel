import { MenuSection } from "@/components/menu/MenuSection";

import { requireUser } from "@/lib/auth-helpers";

export default async function MenuPage() {
  return <><h1 className="page-title">Меню</h1><MenuSection userId={await requireUser()}/></>;
}
