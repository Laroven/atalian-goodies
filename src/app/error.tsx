"use client";
import { Button } from "@/components/ui/button";
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="wrap grid min-h-[70dvh] place-content-center justify-items-center text-center">
      <h1 className="text-2xl font-bold">Cette page n&apos;a pas pu s&apos;afficher</h1>
      <p className="mt-2 max-w-md text-grey">Réessayez. Si le problème persiste, transmettez ce code au support{error.digest ? ` : ${error.digest}` : "."}</p>
      <Button className="mt-7" onClick={reset}>Réessayer</Button>
    </main>
  );
}
