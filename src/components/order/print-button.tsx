"use client";
import { Printer } from "lucide-react";
import { Button } from "../ui/button";
export const PrintButton = () => <Button onClick={() => window.print()} className="print:hidden"><Printer />Imprimer ou enregistrer en PDF</Button>;
