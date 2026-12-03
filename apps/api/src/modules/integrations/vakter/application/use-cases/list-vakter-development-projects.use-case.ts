import { Inject, Injectable } from '@nestjs/common';
import { ok, type Result } from '@kora/core';
import type { VakterProject } from '@kora/contracts';
import type { UseCase } from '../../../../../shared/application/use-case';
import { VAKTER_CATALOG_READER, type VakterCatalogReader } from '../ports/vakter-catalog-reader.port';

export interface ListVakterDevelopmentProjectsQuery {
  readonly clientId: string;
}

/**
 * `GET /integrations/vakter/clients/:clientId/projects` — proyectos de
 * desarrollo `finished` del cliente: mismo criterio que el selector "Proyecto
 * de desarrollo" del ticket (el soporte se da sobre lo ya entregado). Un
 * cliente inexistente devuelve una lista vacía.
 */
@Injectable()
export class ListVakterDevelopmentProjectsUseCase
  implements UseCase<ListVakterDevelopmentProjectsQuery, VakterProject[], never>
{
  constructor(@Inject(VAKTER_CATALOG_READER) private readonly catalog: VakterCatalogReader) {}

  async execute(query: ListVakterDevelopmentProjectsQuery): Promise<Result<VakterProject[], never>> {
    return ok(await this.catalog.listFinishedDevelopmentProjects(query.clientId));
  }
}
