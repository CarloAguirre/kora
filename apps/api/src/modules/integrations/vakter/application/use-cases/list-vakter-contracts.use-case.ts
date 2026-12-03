import { Inject, Injectable } from '@nestjs/common';
import { ok, type Result } from '@kora/core';
import type { VakterContract } from '@kora/contracts';
import type { UseCase } from '../../../../../shared/application/use-case';
import { VAKTER_CATALOG_READER, type VakterCatalogReader } from '../ports/vakter-catalog-reader.port';

export interface ListVakterContractsQuery {
  readonly clientId: string;
}

/**
 * `GET /integrations/vakter/clients/:clientId/contracts` — proyectos de
 * soporte (contratos) del cliente con el nombre de su líder de soporte. Mismo
 * criterio que el selector "Contrato" del ticket en la web: sin filtrar por
 * estado. Un cliente inexistente devuelve una lista vacía.
 */
@Injectable()
export class ListVakterContractsUseCase implements UseCase<ListVakterContractsQuery, VakterContract[], never> {
  constructor(@Inject(VAKTER_CATALOG_READER) private readonly catalog: VakterCatalogReader) {}

  async execute(query: ListVakterContractsQuery): Promise<Result<VakterContract[], never>> {
    return ok(await this.catalog.listContracts(query.clientId));
  }
}
