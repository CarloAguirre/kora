import { describe, expect, it, vi } from 'vitest';
import { ok } from '@kora/core';
import { AddVakterTicketCommentUseCase } from './add-vakter-ticket-comment.use-case';
import type { VakterTicketWriter } from '../ports/vakter-ticket-writer.port';
import type { VakterUserDirectory, VakterUserRecord } from '../ports/vakter-user-directory.port';

const TICKET_ID = '11111111-1111-4111-8111-111111111111';

const ana: VakterUserRecord = {
  id: 'u1',
  fullName: 'Ana Pérez',
  email: 'ana.perez@kabeli.cl',
  role: 'leader',
  status: 'active',
  permissions: [],
};

function setup(author: VakterUserRecord | null) {
  const writer = { create: vi.fn(), addComment: vi.fn().mockResolvedValue(ok(undefined)) } satisfies VakterTicketWriter;
  const users = { findByEmail: vi.fn().mockResolvedValue(author), findById: vi.fn() } satisfies VakterUserDirectory;
  return { useCase: new AddVakterTicketCommentUseCase(writer, users), writer, users };
}

describe('AddVakterTicketCommentUseCase', () => {
  it('comenta como el usuario de Kora de authorEmail, marcando el origen', async () => {
    const { useCase, writer } = setup(ana);

    const result = await useCase.execute({ ticketId: TICKET_ID, text: ' El robot volvió a funcionar. ', authorEmail: ana.email });

    expect(result.isOk()).toBe(true);
    expect(writer.addComment).toHaveBeenCalledWith({
      ticketId: TICKET_ID,
      text: 'Desde Vakter: El robot volvió a funcionar.',
      actor: { userId: 'u1', email: 'ana.perez@kabeli.cl' },
      metadata: { source: 'vakter', authorEmail: 'ana.perez@kabeli.cl' },
    });
  });

  it('sin authorEmail queda como evento del sistema y no busca usuario', async () => {
    const { useCase, writer, users } = setup(ana);

    await useCase.execute({ ticketId: TICKET_ID, text: 'Incidente resuelto.', authorEmail: null });

    expect(users.findByEmail).not.toHaveBeenCalled();
    expect(writer.addComment).toHaveBeenCalledWith(expect.objectContaining({ actor: null, metadata: { source: 'vakter' } }));
  });

  it.each([
    ['no existe en Kora', null],
    ['está deshabilitado', { ...ana, status: 'disabled' as const }],
  ])('si el autor %s, comenta igual pero sin actor', async (_label, author) => {
    const { useCase, writer } = setup(author);

    await useCase.execute({ ticketId: TICKET_ID, text: 'Nota', authorEmail: 'otro@kabeli.cl' });

    expect(writer.addComment).toHaveBeenCalledWith(expect.objectContaining({ actor: null }));
  });
});
