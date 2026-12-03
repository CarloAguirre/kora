import { describe, expect, it, vi } from 'vitest';
import { FindVakterTicketByCodeUseCase } from './find-vakter-ticket-by-code.use-case';
import type { VakterTicketReader, VakterTicketRow } from '../ports/vakter-ticket-reader.port';

function row(overrides: Partial<VakterTicketRow> = {}): VakterTicketRow {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    legacyId: 'TK-0948',
    serviceType: 'incident',
    title: 'Robot caído',
    status: 'pending',
    priority: 'high',
    clientId: '22222222-2222-4222-8222-222222222222',
    estimatedHours: null,
    usedHours: 0,
    ...overrides,
  };
}

function buildUseCase(rows: VakterTicketRow[]) {
  const reader = {
    findByIds: vi.fn(),
    findByLegacyNumber: vi.fn().mockResolvedValue(rows),
  } satisfies VakterTicketReader;
  const useCase = new FindVakterTicketByCodeUseCase(reader, { webAppUrl: 'https://kora.kabeli.cl' });
  return { useCase, reader };
}

/** `GET /integrations/vakter/tickets/by-code/:code` — el código visible no lo acepta `GET /tickets/:id`. */
describe('FindVakterTicketByCodeUseCase', () => {
  it('resuelve el código visible IN0948 por el número del código interno', async () => {
    const { useCase, reader } = buildUseCase([row()]);

    const result = await useCase.execute({ code: 'IN0948' });

    expect(reader.findByLegacyNumber).toHaveBeenCalledWith(948);
    expect(result.isOk() && result.value).toMatchObject({
      id: '11111111-1111-4111-8111-111111111111',
      code: 'IN0948',
      url: 'https://kora.kabeli.cl/tickets/TK-0948',
    });
  });

  it('exige que el prefijo calce con el tipo de servicio: ME0948 no encuentra un incidente', async () => {
    const { useCase } = buildUseCase([row({ serviceType: 'incident' })]);

    const result = await useCase.execute({ code: 'ME0948' });

    expect(result.isErr() && result.error.code).toBe('VAKTER_TICKET_NOT_FOUND');
  });

  it('entre dos tickets con el mismo número elige el del tipo pedido', async () => {
    const { useCase } = buildUseCase([
      row({ id: 'a', legacyId: 'TK-948', serviceType: 'incident' }),
      row({ id: 'b', legacyId: 'TK-0948', serviceType: 'improvement' }),
    ]);

    const result = await useCase.execute({ code: 'me0948' });

    expect(result.isOk() && result.value.id).toBe('b');
  });

  it('acepta el código interno TK-0948 sin mirar el tipo de servicio', async () => {
    const { useCase, reader } = buildUseCase([row({ serviceType: 'operational' })]);

    const result = await useCase.execute({ code: 'TK-0948' });

    expect(reader.findByLegacyNumber).toHaveBeenCalledWith(948);
    expect(result.isOk() && result.value.code).toBe('OP0948');
  });

  it('un código con formato inválido es 404 sin consultar la base', async () => {
    const { useCase, reader } = buildUseCase([row()]);

    const result = await useCase.execute({ code: 'hola' });

    expect(result.isErr() && result.error.kind).toBe('not_found');
    expect(reader.findByLegacyNumber).not.toHaveBeenCalled();
  });
});
