import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { tokenIsValid } from "@/server/auth/accounts";
import { SetPasswordForm } from "../../forms";
export const metadata: Metadata = { title: "Activation du compte" };
export default async function Page({ params }: PageProps<"/invitation/[token]">) {
  const { token } = await params;
  if (await tokenIsValid("invite", token)) return <SetPasswordForm kind="invite" token={token} />;
  return <><h1 className="text-3xl font-bold">Lien expiré</h1><p className="mt-2 mb-8 text-grey">Ce lien a déjà servi ou n&apos;est plus valable.</p><Link href="/connexion" className={buttonVariants({ variant: "outline" })}>Retour à la connexion</Link></>;
}
