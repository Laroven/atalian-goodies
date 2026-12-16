/** Blocs de contenu modifiables en back-office. Les valeurs ci-dessous s'affichent tant que rien n'a été personnalisé. */
export type ContentField = { key: string; label: string; type: "text" | "long" | "image" | "toggle"; value: string };
export type ContentBlock = { key: string; title: string; where: string; fields: ContentField[] };
const f = (key: string, label: string, value: string, type: ContentField["type"] = "text"): ContentField => ({ key, label, value, type });
export const CONTENT: ContentBlock[] = [
  { key: "home.hero", title: "Bannière d'accueil", where: "Accueil", fields: [
    f("title", "Titre", "Les goodies ATALIAN."), f("subtitle", "Sous-titre", "Une sélection d'objets et de supports de communication aux couleurs du Groupe, pour valoriser nos équipes et nos engagements.", "long"),
    f("button", "Bouton", "Découvrir le catalogue"), f("image", "Visuel", "demo/scenes/hero-accueil.webp", "image") ] },
  { key: "home.sections", title: "Sections de l'accueil", where: "Accueil", fields: [
    f("featured", "Titre des incontournables", "Les incontournables"), f("frequent", "Titre des articles fréquents", "Fréquemment commandés"), f("favorites", "Titre des favoris", "Vos favoris"), f("fresh", "Titre des nouveautés", "Les nouveautés"), f("showFresh", "Afficher les nouveautés", "oui", "toggle") ] },
  { key: "home.rse", title: "Engagement RSE", where: "Accueil", fields: [
    f("title", "Titre", "Un catalogue entièrement écoresponsable"), f("text", "Texte", "Chaque article dispose d'un dossier RSE vérifié avant publication : matières, justificatifs, emballage et durabilité. Sans dossier complet, il n'est pas proposé.", "long"), f("image", "Visuel", "demo/scenes/bandeau-rse.webp", "image") ] },
  { key: "home.missing", title: "Un produit manque ?", where: "Accueil", fields: [ f("title", "Titre", "Un produit manque ?"), f("text", "Texte", "Décrivez votre besoin : l'équipe Fanystyle étudie chaque demande et vous répond ici.", "long") ] },
  { key: "home.help", title: "Besoin d'aide ?", where: "Accueil", fields: [ f("title", "Titre", "Besoin d'aide ?"), f("text", "Texte", "Commande, personnalisation ou livraison : retrouvez les réponses et le contact de l'équipe.", "long") ] },
  { key: "kits.intro", title: "Kits de bienvenue", where: "Kit de bienvenue", fields: [ f("title", "Titre", "Kits de bienvenue"), f("text", "Texte", "Des coffrets prêts à remettre le jour de l'arrivée. Leur disponibilité suit le stock réel de chaque article.", "long"), f("image", "Visuel", "demo/scenes/bandeau-kits.webp", "image") ] },
  { key: "supports.intro", title: "Supports de communication", where: "Supports de communication", fields: [ f("title", "Titre", "Supports de communication"), f("text", "Texte", "Kakémonos, oriflammes et comptoirs, fabriqués à la demande. Les kakémonos sont validés par le service communication avant impression.", "long") ] },
  { key: "help.faq", title: "Questions fréquentes", where: "Aide", fields: [
    f("q1", "Question 1", "Quand ma commande est-elle expédiée ?"), f("a1", "Réponse 1", "Le délai estimatif figure sur chaque fiche produit et dans le suivi de commande. Il démarre après validation lorsque l'article en nécessite une.", "long"),
    f("q2", "Question 2", "Pourquoi mon kakémono est-il en attente ?"), f("a2", "Réponse 2", "Tous les kakémonos sont validés par le service communication. Vous êtes prévenu dès qu'une décision est prise ou qu'une modification est demandée.", "long"),
    f("q3", "Question 3", "Puis-je modifier ou annuler une commande ?"), f("a3", "Réponse 3", "Vous pouvez annuler depuis le détail de la commande tant que la préparation n'a pas commencé. Ensuite, contactez le support.", "long"),
    f("q4", "Question 4", "Comment suis-je facturé ?"), f("a4", "Réponse 4", "Aucun paiement n'est demandé sur la plateforme. Les commandes sont facturées selon les modalités convenues entre ATALIAN et Fanystyle.", "long") ] },
  { key: "legal.privacy", title: "Confidentialité", where: "Pied de page", fields: [ f("body", "Contenu", "", "long") ] },
  { key: "legal.notice", title: "Mentions légales", where: "Pied de page", fields: [ f("body", "Contenu", "", "long") ] },
];
export const contentDefaults = (key: string): Record<string, string> => Object.fromEntries(CONTENT.find((b) => b.key === key)!.fields.map((x) => [x.key, x.value]));
