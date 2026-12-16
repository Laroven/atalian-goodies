import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { tokenIsValid } from "@/server/auth/accounts";
import { SetPasswordForm } from "../../forms";
export const metadata: Metadata = { title: "Nouveau mot de passe" };
export default async function Page({ params }: PageProps<"/reinitialisation/[token]">) {
  const { token } = await params;
  if (await tokenIsValid("reset", token)) return <SetPasswordForm kind="reset" token={token} />;
  return <><h1 className="text-3xl font-bold">Lien expiré</h1><p className="mt-2 mb-8 text-grey">Ce lien a déjà servi ou n&apos;est plus valable.</p><Link href="/mot-de-passe-oublie" className={buttonVariants({ variant: "outline" })}>Demander un nouveau lien</Link></>;
}
