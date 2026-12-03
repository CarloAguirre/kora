export interface VakterIntegrationSettings {
  /** URL pública del front de Kora, sin barra final — para el enlace a la ficha del ticket. `null` = sin enlace. */
  readonly webAppUrl: string | null;
}

export const VAKTER_INTEGRATION_SETTINGS = Symbol('VakterIntegrationSettings');
