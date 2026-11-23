import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-2xl font-semibold">Страница не найдена</h1>
      <p className="text-sm text-muted-foreground">
        Возможно, ссылка устарела или запись была удалена.
      </p>
      <Button asChild>
        <Link href="/dashboard">На дашборд</Link>
      </Button>
    </main>
  );
}
