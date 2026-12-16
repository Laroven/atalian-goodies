import type { Metadata } from "next";
import { ForgotForm } from "../forms";
export const metadata: Metadata = { title: "Mot de passe oublié" };
export default function Page() { return <ForgotForm />; }
