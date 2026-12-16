"use client";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "../ui/dialog";
/** Aperçu isolé : iframe sans script ni accès à la page. Les liens s'ouvrent dans un nouvel onglet. */
export function MailPreview({ subject, recipient, html }: { subject: string; recipient: string; html: string }) {
  return <Dialog><DialogTrigger render={<Button variant="outline" size="sm" />}>Lire<span className="sr-only"> {subject}</span></DialogTrigger><DialogContent className="sm:max-w-3xl"><DialogTitle className="text-lg font-bold">{subject}</DialogTitle><DialogDescription>Destinataire : {recipient}</DialogDescription><iframe title={subject} sandbox="allow-popups allow-popups-to-escape-sandbox" srcDoc={`<base target="_blank">${html}`} className="h-[65dvh] w-full rounded-lg border border-line bg-white" /></DialogContent></Dialog>;
}
