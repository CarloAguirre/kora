import { Inject, Injectable } from '@nestjs/common';
import { ok, type Result } from '@kora/core';
import type { VakterClient } from '@kora/contracts';
import type { UseCase } from '../../../../../shared/application/use-case';
import { VAKTER_CATALOG_READER, type VakterCatalogReader } from '../ports/vakter-catalog-reader.port';

/** `GET /integrations/vakter/clients` — clientes no eliminados, por nombre. */
@Injectable()
export class ListVakterClientsUseCase implements UseCase<void, VakterClient[], never> {
  constructor(@Inject(VAKTER_CATALOG_READER) private readonly catalog: VakterCatalogReader) {}

  async execute(): Promise<Result<VakterClient[], never>> {
    return ok(await this.catalog.listClients());
  }
}
