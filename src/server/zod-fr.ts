import { z } from "zod";

/** Messages de validation par défaut, en français courant. Les schémas gardent la main quand ils précisent le leur. */
z.config({
  customError: (i) => {
    const empty = i.input === undefined || i.input === null || i.input === "" || Number.isNaN(i.input);
    switch (i.code) {
      case "invalid_type": return empty ? (i.expected === "number" || i.expected === "int" ? "Indiquez un nombre." : "Ce champ est obligatoire.") : i.expected === "int" ? "Indiquez un nombre entier." : i.expected === "number" ? "Indiquez un nombre." : "Valeur inattendue.";
      case "too_small": return i.origin === "string" ? (Number(i.minimum) <= 1 || empty ? "Ce champ est obligatoire." : `${i.minimum} caractères au minimum.`) : i.origin === "array" ? `${i.minimum} élément${Number(i.minimum) > 1 ? "s" : ""} au minimum.` : `Valeur minimale : ${i.minimum}.`;
      case "too_big": return i.origin === "string" ? `${i.maximum} caractères au maximum.` : i.origin === "array" ? `${i.maximum} éléments au maximum.` : `Valeur maximale : ${i.maximum}.`;
      case "invalid_format": return empty ? "Ce champ est obligatoire." : ({ email: "Adresse e-mail invalide.", url: "Adresse web invalide.", date: "Date invalide.", uuid: "Sélection invalide." } as Record<string, string>)[i.format] ?? "Format invalide.";
      case "invalid_value": case "invalid_union": return empty ? "Choisissez une valeur." : "Valeur non autorisée.";
      case "not_multiple_of": return `Multiple de ${i.divisor} attendu.`;
      default: return "Saisie invalide.";
    }
  },
});
