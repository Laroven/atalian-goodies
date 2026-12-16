import type { Metadata } from "next";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { mfaStep, startMfaEnrollment } from "@/server/auth/accounts";
import { getRawSession } from "@/server/auth/session";
import { MfaForm } from "../forms";
export const metadata: Metadata = { title: "Vérification" };
export default async function Page() {
  const s = await getRawSession();
  if (!s) redirect("/connexion");
  const step = mfaStep(s);
  // Inscription volontaire possible depuis « Mon compte » : la page reste accessible sans étape due.
  if (!step && s.mfaEnrolled) redirect("/");
  if (step === "verify") return <MfaForm enroll={false} />;
  const { secret, uri } = await startMfaEnrollment(s);
  return <MfaForm enroll qr={await QRCode.toDataURL(uri, { margin: 1, width: 264 })} secret={secret} />;
}
