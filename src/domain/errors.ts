/** Erreur métier dont le message peut être montré tel quel à l'utilisateur. */
export class DomainError extends Error {
  constructor(message: string, readonly code: "invalid" | "forbidden" | "not_found" | "conflict" | "rate_limited" = "invalid") {
    super(message);
    this.name = "DomainError";
  }
}
