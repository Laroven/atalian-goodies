import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/server/auth/session";
import { LoginForm } from "../forms";
export const metadata: Metadata = { title: "Connexion" };
export default async function Page() { if (await getSession()) redirect("/"); return <LoginForm />; }
