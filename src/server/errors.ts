/**
 * Taxonomie d'erreurs applicatives. Les messages sont rédigés en français et
 * destinés à l'affichage : ils ne doivent jamais contenir de détail technique
 * exploitable (existence d'un compte, requête SQL, contenu de rapport importé).
 */
export type AppErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION"
  | "RATE_LIMITED"
  | "CONFLICT"
  | "INTERNAL";

const statusByCode: Record<AppErrorCode, number> = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VALIDATION: 422,
  RATE_LIMITED: 429,
  CONFLICT: 409,
  INTERNAL: 500,
};

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly status: number;

  constructor(code: AppErrorCode, message: string) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = statusByCode[code];
  }
}

export function unauthenticated(
  message = "Session expirée. Veuillez vous reconnecter.",
): AppError {
  return new AppError("UNAUTHENTICATED", message);
}

export function forbidden(
  message = "Vous ne disposez pas des droits nécessaires pour cette action.",
): AppError {
  return new AppError("FORBIDDEN", message);
}

export function notFound(message = "Ressource introuvable."): AppError {
  return new AppError("NOT_FOUND", message);
}

export function validationFailed(message: string): AppError {
  return new AppError("VALIDATION", message);
}

export function conflict(message: string): AppError {
  return new AppError("CONFLICT", message);
}

export function rateLimited(
  message = "Trop de tentatives. Veuillez réessayer dans quelques minutes.",
): AppError {
  return new AppError("RATE_LIMITED", message);
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
