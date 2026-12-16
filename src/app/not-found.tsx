import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Logo } from "@/components/kit";
export default function NotFound() {
  return (
    <main className="wrap grid min-h-dvh place-content-center justify-items-center text-center">
      <Logo />
      <h1 className="mt-10 text-3xl font-bold">Page introuvable</h1>
      <p className="mt-2 max-w-md text-grey">Cette page n&apos;existe pas, ou votre profil ne permet pas d&apos;y accéder.</p>
      <Link href="/" className={buttonVariants({ className: "mt-7" })}>Retour à l&apos;accueil</Link>
    </main>
  );
}
