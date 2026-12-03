import type { ProjectStatus, ProjectType, VakterClient, VakterContract, VakterProject } from '@kora/contracts';

/** Lo mínimo de un proyecto para validar lo que Vakter pide al crear un ticket. */
export interface VakterProjectReference {
  readonly id: string;
  readonly clientId: string | null;
  readonly type: ProjectType;
  readonly status: ProjectStatus;
  /** Líder del proyecto; en un proyecto de soporte es el líder de soporte del contrato. */
  readonly leaderUserId: string | null;
}

/**
 * Catálogo de solo lectura que Vakter necesita para mapear sus robots:
 * clientes, proyectos de desarrollo y contratos de soporte. Todo sin
 * eliminados (soft delete) y ordenado por nombre.
 */
export interface VakterCatalogReader {
  listClients(): Promise<VakterClient[]>;
  /** Proyectos `development` en estado `finished` del cliente. */
  listFinishedDevelopmentProjects(clientId: string): Promise<VakterProject[]>;
  /** Proyectos `support` del cliente, con el nombre completo de su líder. */
  listContracts(clientId: string): Promise<VakterContract[]>;
  findProject(projectId: string): Promise<VakterProjectReference | null>;
}

export const VAKTER_CATALOG_READER = Symbol('VakterCatalogReader');
