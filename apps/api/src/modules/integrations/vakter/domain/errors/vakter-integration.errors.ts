import { DomainError, NotFoundError } from '@kora/core';

/** El correo que manda Vakter no corresponde a ningún usuario vigente de Kora. */
export class VakterUserNotFoundError extends NotFoundError {
  constructor(email: string) {
    super('Usuario de Kora', email, 'VAKTER_USER_NOT_FOUND');
  }
}

/** Kora actúa en nombre de quien crea el ticket en Vakter: sin cuenta vigente con `tickets:create`, no hay ticket. */
export class VakterUserCannotCreateTicketsError extends DomainError {
  constructor(email: string) {
    super(
      'VAKTER_USER_CANNOT_CREATE_TICKETS',
      `${email} no puede crear tickets en Kora: su cuenta está deshabilitada o no tiene el permiso "Crear tickets". Pide a un administrador de Kora que lo revise.`,
    );
  }
}

/** El contrato elegido no es un proyecto de soporte vigente del cliente. */
export class VakterContractNotEligibleError extends DomainError {
  constructor() {
    super('VAKTER_CONTRACT_NOT_ELIGIBLE', 'El contrato elegido no es un contrato de soporte de este cliente en Kora.');
  }
}

/** El proyecto de desarrollo indicado es de otro cliente. */
export class VakterDevelopmentProjectNotEligibleError extends DomainError {
  constructor() {
    super(
      'VAKTER_DEVELOPMENT_PROJECT_NOT_ELIGIBLE',
      'El proyecto de desarrollo del robot no pertenece a este cliente en Kora.',
    );
  }
}

export class VakterTicketNotFoundError extends NotFoundError {
  constructor(code: string) {
    super('Ticket', code, 'VAKTER_TICKET_NOT_FOUND');
  }
}
