import { describe, expect, it } from 'vitest';
import type { VakterTicketRow } from '../ports/vakter-ticket-reader.port';
import { toVakterTicket } from './vakter-ticket.mapper';

function buildVakterTicketRow(overrides: Partial<VakterTicketRow> = {}): VakterTicketRow {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    legacyId: 'TK-0948',
    serviceType: 'incident',
    title: 'Robot de conciliación caído',
    status: 'in_progress',
    priority: 'high',
    clientId: '22222222-2222-4222-8222-222222222222',
    estimatedHours: 4,
    usedHours: 1.5,
    ...overrides,
  };
}

describe('toVakterTicket', () => {
  it('arma el código visible y el enlace a la ficha con el código interno', () => {
    expect(toVakterTicket(buildVakterTicketRow(), 'https://kora.kabeli.cl')).toEqual({
      id: '11111111-1111-4111-8111-111111111111',
      code: 'IN0948',
      title: 'Robot de conciliación caído',
      status: 'in_progress',
      priority: 'high',
      clientId: '22222222-2222-4222-8222-222222222222',
      estimatedHours: 4,
      usedHours: 1.5,
      url: 'https://kora.kabeli.cl/tickets/TK-0948',
    });
  });

  it('usa el prefijo del tipo de servicio (ME mejora, OP operativo)', () => {
    expect(toVakterTicket(buildVakterTicketRow({ serviceType: 'improvement' }), null).code).toBe('ME0948');
    expect(toVakterTicket(buildVakterTicketRow({ serviceType: 'operational' }), null).code).toBe('OP0948');
  });

  it('sin URL pública configurada no inventa un enlace', () => {
    expect(toVakterTicket(buildVakterTicketRow(), null).url).toBeNull();
  });

  it('sin código interno, enlaza por id', () => {
    const ticket = toVakterTicket(buildVakterTicketRow({ legacyId: null }), 'https://kora.kabeli.cl');
    expect(ticket.url).toBe('https://kora.kabeli.cl/tickets/11111111-1111-4111-8111-111111111111');
  });
});
