"use client";
import { Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { Field, Notice } from "@/components/kit";
import { Button, buttonVariants } from "@/components/ui/button";
import { forgotAction, loginAction, mfaAction, setPasswordAction } from "./actions";

const Heading = ({ title, children }: { title: string; children: React.ReactNode }) => <><h1 className="text-3xl leading-tight font-bold">{title}</h1><p className="mt-2 mb-8 text-grey">{children}</p></>;
function Password({ name, label, autoComplete, hint }: { name: string; label: string; autoComplete: string; hint?: string }) {
  const [show, setShow] = useState(false);
  return (
    <Field label={label} name={name} hint={hint}>
      <div className="relative">
        <input id={name} name={name} type={show ? "text" : "password"} autoComplete={autoComplete} required className="field pr-12" aria-describedby={hint ? `${name}-hint` : undefined} />
        <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"} className="absolute inset-y-0 right-0 grid w-11 place-items-center text-grey hover:text-night">{show ? <EyeOff className="size-[1.1rem]" /> : <Eye className="size-[1.1rem]" />}</button>
      </div>
    </Field>
  );
}
export function LoginForm() {
  const [state, act, pending] = useActionState(loginAction, null);
  return (
    <form action={act} className="space-y-5">
      <Heading title="Connexion">Accédez au catalogue et à vos commandes.</Heading>
      {state && !state.ok && <Notice tone="bad">{state.error}</Notice>}
      <Field label="Adresse professionnelle ou identifiant" name="identifier"><input id="identifier" name="identifier" autoComplete="username" autoCapitalize="none" spellCheck={false} required className="field" /></Field>
      <Password name="password" label="Mot de passe" autoComplete="current-password" />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>{pending ? "Connexion…" : "Se connecter"}</Button>
      <p className="text-sm"><Link href="/mot-de-passe-oublie" className="link">Mot de passe oublié ?</Link></p>
      <p className="border-t border-line pt-5 text-sm text-grey">Pas encore de compte ? Les accès sont créés sur invitation par votre administrateur.</p>
    </form>
  );
}
export function ForgotForm() {
  const [state, act, pending] = useActionState(forgotAction, null);
  if (state?.ok) return <><Heading title="Consultez votre messagerie">Si un compte correspond à cette saisie, un lien de réinitialisation valable 45 minutes vient de lui être adressé.</Heading><Link href="/connexion" className={buttonVariants({ variant: "outline" })}>Retour à la connexion</Link></>;
  return (
    <form action={act} className="space-y-5">
      <Heading title="Mot de passe oublié">Indiquez votre adresse ou votre identifiant pour recevoir un lien.</Heading>
      {state && !state.ok && <Notice tone="bad">{state.error}</Notice>}
      <Field label="Adresse professionnelle ou identifiant" name="identifier"><input id="identifier" name="identifier" autoComplete="username" required className="field" /></Field>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>{pending ? "Envoi…" : "Recevoir le lien"}</Button>
      <p className="text-sm"><Link href="/connexion" className="link">Retour à la connexion</Link></p>
    </form>
  );
}
export function SetPasswordForm({ kind, token }: { kind: "invite" | "reset"; token: string }) {
  const [state, act, pending] = useActionState(setPasswordAction, null);
  if (state?.ok) return <><Heading title={kind === "invite" ? "Votre compte est activé" : "Mot de passe modifié"}>Vous pouvez maintenant vous connecter.</Heading><Link href="/connexion" className={buttonVariants({ size: "lg" })}>Se connecter</Link></>;
  return (
    <form action={act} className="space-y-5">
      <Heading title={kind === "invite" ? "Activez votre compte" : "Nouveau mot de passe"}>Choisissez un mot de passe que vous n&apos;utilisez pas ailleurs.</Heading>
      {state && !state.ok && <Notice tone="bad">{state.error}</Notice>}
      <input type="hidden" name="kind" value={kind} /><input type="hidden" name="token" value={token} />
      <Password name="password" label="Mot de passe" autoComplete="new-password" hint="12 caractères minimum, avec majuscule, minuscule et chiffre." />
      <Password name="confirm" label="Confirmez le mot de passe" autoComplete="new-password" />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer"}</Button>
    </form>
  );
}
export function MfaForm({ enroll, qr, secret }: { enroll: boolean; qr?: string; secret?: string }) {
  const [state, act, pending] = useActionState(mfaAction, null);
  return (
    <form action={act} className="space-y-5">
      <Heading title={enroll ? "Sécurisez votre compte" : "Vérification"}>{enroll ? "Votre profil exige une double authentification. Scannez ce code avec votre application d'authentification." : "Saisissez le code affiché par votre application d'authentification."}</Heading>
      {enroll && qr && (
        // eslint-disable-next-line @next/next/no-img-element -- image générée en data URI
        <div className="flex items-center gap-5 rounded-xl border border-line p-4"><img src={qr} alt="QR code à scanner" width={132} height={132} /><div className="min-w-0 text-sm"><p className="text-grey">Ou saisissez cette clé :</p><p className="mt-1 font-mono text-[.8125rem] break-all">{secret}</p></div></div>
      )}
      {state && !state.ok && <Notice tone="bad">{state.error}</Notice>}
      <Field label="Code à 6 chiffres" name="code"><input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required autoFocus className="field tnum text-xl tracking-[.3em]" /></Field>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>{pending ? "Vérification…" : "Valider"}</Button>
    </form>
  );
}
