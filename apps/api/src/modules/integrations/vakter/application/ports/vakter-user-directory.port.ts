import type { Permission, RoleCode, UserStatus } from '@kora/contracts';

export interface VakterUserRecord {
  readonly id: string;
  readonly fullName: string;
  readonly email: string;
  readonly role: RoleCode;
  readonly status: UserStatus;
  /** Permisos efectivos (rol + concesiones − revocaciones). */
  readonly permissions: readonly Permission[];
}

/** Resuelve el correo que manda Vakter al usuario de Kora en cuyo nombre se actúa. */
export interface VakterUserDirectory {
  /** `null` si no hay un usuario vigente (no eliminado) con ese correo. */
  findByEmail(email: string): Promise<VakterUserRecord | null>;
  /** `null` si no existe o fue eliminado. Para revisar si el líder de soporte puede recibir el ticket. */
  findById(userId: string): Promise<VakterUserRecord | null>;
}

export const VAKTER_USER_DIRECTORY = Symbol('VakterUserDirectory');
