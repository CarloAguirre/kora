import { z } from 'zod';
import { emailSchema, nonEmptyTrimmed, uuidSchema } from '../common/primitives';
import { ticketPrioritySchema, type TicketPriority, type TicketStatus } from '../tickets/ticket.contract';

/**
 * Integración servidor a servidor con Vakter (monitoreo de robots RPA de
 * Kabeli), bajo `/api/integrations/vakter` y con API key (`X-Api-Key`). Ver
 * docs/API-INTEGRACION-VAKTER.md. Las formas calzan con el adaptador
 * `HttpCoraGateway` de Vakter: cambiar un campo aquí rompe a ese cliente.
 */

export const VAKTER_LOOKUP_MAX_IDS = 200;
export const VAKTER_COMMENT_MAX_LENGTH = 4000;
/** Vakter manda el mensaje de error del robot, que puede ser largo; Kora lo recorta al límite de la descripción del ticket. */
export const VAKTER_DESCRIPTION_MAX_LENGTH = 4000;

export interface VakterClient {
  readonly id: string;
  readonly name: string;
}

/** Proyecto de desarrollo finalizado del cliente (sobre el que se da soporte). */
export interface VakterProject {
  readonly id: string;
  readonly name: string;
}

/** Contrato de soporte del cliente (proyecto `support`) con el nombre de su líder. */
export interface VakterContract extends VakterProject {
  readonly supportLeaderName: string | null;
}

export interface VakterUser {
  readonly id: string;
  readonly fullName: string;
  readonly email: string;
}

export interface VakterTicket {
  readonly id: string;
  /** Código visible, p. ej. «IN0948». */
  readonly code: string;
  readonly title: string;
  readonly status: TicketStatus;
  readonly priority: TicketPriority | null;
  readonly clientId: string;
  readonly estimatedHours: number | null;
  readonly usedHours: number | null;
  /** Ficha del ticket en la web de Kora. */
  readonly url: string | null;
}

export const vakterClientParamsSchema = z.object({ clientId: uuidSchema });
export type VakterClientParams = z.infer<typeof vakterClientParamsSchema>;

export const vakterUserByEmailQuerySchema = z.object({ email: emailSchema });
export type VakterUserByEmailQuery = z.infer<typeof vakterUserByEmailQuerySchema>;

export const createVakterTicketSchema = z.object({
  clientId: uuidSchema,
  /** Proyecto de soporte (contrato) contra el que se abre el ticket. */
  contractId: uuidSchema,
  developmentProjectId: uuidSchema.nullish().transform((value) => value ?? null),
  title: nonEmptyTrimmed(300, 'El título'),
  priority: ticketPrioritySchema,
  estimatedHours: z.number().int().min(0).max(10_000).nullish().transform((value) => value ?? null),
  description: z.string().trim().max(VAKTER_DESCRIPTION_MAX_LENGTH),
  /** Correo de quien crea el ticket en Vakter: Kora actúa como ese usuario. */
  requestedByEmail: emailSchema,
});
export type CreateVakterTicketInput = z.infer<typeof createVakterTicketSchema>;

/** Acepta el código visible (`IN0948`, `ME0886`, `OP0012`) o el código interno (`TK-0948`). */
export const vakterTicketCodeParamsSchema = z.object({ code: z.string().trim().min(1).max(30) });
export type VakterTicketCodeParams = z.infer<typeof vakterTicketCodeParamsSchema>;

export const lookupVakterTicketsSchema = z.object({
  ids: z.array(uuidSchema).max(VAKTER_LOOKUP_MAX_IDS, `Máximo ${VAKTER_LOOKUP_MAX_IDS} tickets por consulta.`),
});
export type LookupVakterTicketsInput = z.infer<typeof lookupVakterTicketsSchema>;

/** Id del ticket: el UUID que devolvió Kora (o el código interno `TK-0948`). */
export const vakterTicketIdParamsSchema = z.object({ id: z.string().trim().min(1).max(64) });
export type VakterTicketIdParams = z.infer<typeof vakterTicketIdParamsSchema>;

export const addVakterTicketCommentSchema = z.object({
  text: nonEmptyTrimmed(VAKTER_COMMENT_MAX_LENGTH, 'El comentario'),
  authorEmail: emailSchema.nullish().transform((value) => value ?? null),
});
export type AddVakterTicketCommentInput = z.infer<typeof addVakterTicketCommentSchema>;
