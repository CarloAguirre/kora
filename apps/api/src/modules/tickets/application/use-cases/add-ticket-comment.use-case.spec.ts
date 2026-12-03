import { describe, expect, it, vi } from 'vitest';
import type { Clock } from '@kora/core';
import { AddTicketCommentUseCase } from './add-ticket-comment.use-case';
import type { TicketRepository } from '../../domain/repositories/ticket.repository';
import type { TicketHistoryRepository } from '../../domain/repositories/ticket-history.repository';
import type { AuditRecorder } from '../../../../shared/application/ports/audit-recorder.port';

const NOW = new Date('2026-12-02T12:00:00.000Z');
const TICKET_ID = '11111111-1111-4111-8111-111111111111';

function setup(ticket: { id: string; isDeleted: boolean } | null) {
  const tickets = {
    findById: vi.fn().mockResolvedValue(ticket),
    findByLegacyId: vi.fn().mockResolvedValue(ticket),
  };
  const history = { append: vi.fn().mockResolvedValue(undefined), listForTicket: vi.fn() };
  const audit = { record: vi.fn().mockResolvedValue(undefined) };
  const clock = { now: () => NOW } as Clock;
  const useCase = new AddTicketCommentUseCase(
    tickets as unknown as TicketRepository,
    history as TicketHistoryRepository,
    audit as AuditRecorder,
    clock,
  );
  return { useCase, tickets, history, audit };
}

describe('AddTicketCommentUseCase', () => {
  it('agrega una entrada "comment" a la bitácora con el actor y la audita', async () => {
    const { useCase, history, audit } = setup({ id: TICKET_ID, isDeleted: false });

    const result = await useCase.execute({
      ticketId: TICKET_ID,
      text: 'El robot volvió a funcionar.',
      actor: { userId: 'u1', email: 'ana@kabeli.cl' },
      metadata: { source: 'vakter' },
    });

    expect(result.isOk()).toBe(true);
    expect(history.append).toHaveBeenCalledWith({
      ticketId: TICKET_ID,
      eventType: 'comment',
      description: 'El robot volvió a funcionar.',
      metadata: { source: 'vakter' },
      actorUserId: 'u1',
      occurredAt: NOW,
    });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'update', entityType: 'ticket', entityId: TICKET_ID }),
    );
  });

  it('sin actor queda como evento del sistema', async () => {
    const { useCase, history } = setup({ id: TICKET_ID, isDeleted: false });

    await useCase.execute({ ticketId: TICKET_ID, text: 'Nota', actor: null });

    expect(history.append).toHaveBeenCalledWith(expect.objectContaining({ actorUserId: null, metadata: {} }));
  });

  it('acepta el código interno (TK-0001)', async () => {
    const { useCase, tickets } = setup({ id: TICKET_ID, isDeleted: false });

    await useCase.execute({ ticketId: 'TK-0001', text: 'Nota', actor: null });

    expect(tickets.findByLegacyId).toHaveBeenCalledWith('TK-0001');
    expect(tickets.findById).not.toHaveBeenCalled();
  });

  it.each([
    ['no existe', null],
    ['fue eliminado', { id: TICKET_ID, isDeleted: true }],
  ])('404 si el ticket %s, sin escribir nada', async (_label, ticket) => {
    const { useCase, history, audit } = setup(ticket);

    const result = await useCase.execute({ ticketId: TICKET_ID, text: 'Nota', actor: null });

    expect(result.isErr() && result.error.code).toBe('TICKET_NOT_FOUND');
    expect(history.append).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });
});
