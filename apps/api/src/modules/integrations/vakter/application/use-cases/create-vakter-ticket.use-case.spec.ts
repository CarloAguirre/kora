import { describe, expect, it, vi } from 'vitest';
import { ConflictError, err, ok } from '@kora/core';
import type { CreateVakterTicketInput } from '@kora/contracts';
import type { VakterTicketWriter } from '../ports/vakter-ticket-writer.port';
import {
  buildVakterTicketDescription,
  CreateVakterTicketUseCase,
  KORA_TICKET_DESCRIPTION_MAX_LENGTH,
} from './create-vakter-ticket.use-case';
import type { VakterCatalogReader, VakterProjectReference } from '../ports/vakter-catalog-reader.port';
import type { VakterTicketReader, VakterTicketRow } from '../ports/vakter-ticket-reader.port';
import type { VakterUserDirectory, VakterUserRecord } from '../ports/vakter-user-directory.port';

const CLIENT_ID = '22222222-2222-4222-8222-222222222222';
const CONTRACT_ID = '33333333-3333-4333-8333-333333333333';
const DEV_PROJECT_ID = '44444444-4444-4444-8444-444444444444';
const TICKET_ID = '11111111-1111-4111-8111-111111111111';
const LEADER_ID = '55555555-5555-4555-8555-555555555555';

const input = (overrides: Partial<CreateVakterTicketInput> = {}): CreateVakterTicketInput => ({
  clientId: CLIENT_ID,
  contractId: CONTRACT_ID,
  developmentProjectId: DEV_PROJECT_ID,
  title: 'Robot de conciliación caído',
  priority: 'high',
  estimatedHours: 4,
  description: 'Timeout al abrir el portal del banco',
  requestedByEmail: 'ana.perez@kabeli.cl',
  ...overrides,
});

const user = (overrides: Partial<VakterUserRecord> = {}): VakterUserRecord => ({
  id: '66666666-6666-4666-8666-666666666666',
  fullName: 'Ana Pérez',
  email: 'ana.perez@kabeli.cl',
  role: 'collaborator',
  status: 'active',
  permissions: ['tickets:create', 'tickets:read_assigned'],
  ...overrides,
});

const project = (overrides: Partial<VakterProjectReference> = {}): VakterProjectReference => ({
  id: CONTRACT_ID,
  clientId: CLIENT_ID,
  type: 'support',
  status: 'active',
  leaderUserId: LEADER_ID,
  ...overrides,
});

const ticketRow: VakterTicketRow = {
  id: TICKET_ID,
  legacyId: 'TK-0951',
  serviceType: 'incident',
  title: 'Robot de conciliación caído',
  status: 'pending',
  priority: 'high',
  clientId: CLIENT_ID,
  estimatedHours: 4,
  usedHours: 0,
};

function setup(options: {
  requester?: VakterUserRecord | null;
  leader?: VakterUserRecord | null;
  contract?: VakterProjectReference | null;
  developmentProject?: VakterProjectReference | null;
  createResult?: Awaited<ReturnType<VakterTicketWriter['create']>>;
} = {}) {
  const createTicket = { execute: vi.fn().mockResolvedValue(options.createResult ?? ok({ id: TICKET_ID })) };
  const writer = { create: createTicket.execute, addComment: vi.fn() } satisfies VakterTicketWriter;
  const users = {
    findByEmail: vi.fn().mockResolvedValue(options.requester === undefined ? user() : options.requester),
    findById: vi.fn().mockResolvedValue(options.leader === undefined ? user({ id: LEADER_ID, role: 'leader' }) : options.leader),
  } satisfies VakterUserDirectory;
  const catalog = {
    listClients: vi.fn(),
    listFinishedDevelopmentProjects: vi.fn(),
    listContracts: vi.fn(),
    findProject: vi.fn(async (id: string) => {
      if (id === CONTRACT_ID) return options.contract === undefined ? project() : options.contract;
      return options.developmentProject === undefined
        ? project({ id: DEV_PROJECT_ID, type: 'development', status: 'finished', leaderUserId: null })
        : options.developmentProject;
    }),
  } satisfies VakterCatalogReader;
  const tickets = { findByIds: vi.fn().mockResolvedValue([ticketRow]), findByLegacyNumber: vi.fn() } satisfies VakterTicketReader;

  const useCase = new CreateVakterTicketUseCase(
    writer,
    users,
    catalog,
    tickets,
    { webAppUrl: 'https://kora.kabeli.cl' },
  );
  return { useCase, createTicket, users };
}

describe('CreateVakterTicketUseCase', () => {
  it('crea un incidente con CreateTicketUseCase actuando como quien lo pidió y devuelve el ticket de Vakter', async () => {
    const { useCase, createTicket } = setup();

    const result = await useCase.execute({ data: input() });

    expect(createTicket.execute).toHaveBeenCalledWith({
      data: {
        title: 'Robot de conciliación caído',
        clientId: CLIENT_ID,
        projectId: CONTRACT_ID,
        developmentProjectId: DEV_PROJECT_ID,
        serviceType: 'incident',
        description: 'Creado desde Vakter.\nTimeout al abrir el portal del banco',
        priority: 'high',
        assigneeUserId: '66666666-6666-4666-8666-666666666666',
        estimatedHours: 4,
      },
      actor: { userId: '66666666-6666-4666-8666-666666666666', email: 'ana.perez@kabeli.cl' },
      actorRole: 'collaborator',
    });
    expect(result.isOk() && result.value).toEqual({
      id: TICKET_ID,
      code: 'IN0951',
      title: 'Robot de conciliación caído',
      status: 'pending',
      priority: 'high',
      clientId: CLIENT_ID,
      estimatedHours: 4,
      usedHours: 0,
      url: 'https://kora.kabeli.cl/tickets/TK-0951',
    });
  });

  it('si quien lo pide no atiende tickets (p. ej. PMO), el responsable es el líder de soporte del contrato', async () => {
    const { useCase, createTicket, users } = setup({
      requester: user({ role: 'pmo', permissions: ['tickets:create', 'tickets:manage'] }),
    });

    await useCase.execute({ data: input() });

    expect(users.findById).toHaveBeenCalledWith(LEADER_ID);
    expect(createTicket.execute.mock.calls[0]![0].data.assigneeUserId).toBe(LEADER_ID);
    expect(createTicket.execute.mock.calls[0]![0].actorRole).toBe('pmo');
  });

  it('si el líder de soporte tampoco puede recibirlo, queda sin responsable', async () => {
    const { useCase, createTicket } = setup({
      requester: user({ role: 'admin', permissions: ['tickets:create'] }),
      leader: user({ id: LEADER_ID, role: 'leader', status: 'disabled' }),
    });

    await useCase.execute({ data: input() });

    expect(createTicket.execute.mock.calls[0]![0].data.assigneeUserId).toBeNull();
  });

  it('acepta un robot sin proyecto de desarrollo (developmentProjectId null)', async () => {
    const { useCase, createTicket } = setup();

    const result = await useCase.execute({ data: input({ developmentProjectId: null }) });

    expect(result.isOk()).toBe(true);
    expect(createTicket.execute.mock.calls[0]![0].data.developmentProjectId).toBeNull();
  });

  it('404 VAKTER_USER_NOT_FOUND si el correo no es de un usuario de Kora', async () => {
    const { useCase, createTicket } = setup({ requester: null });

    const result = await useCase.execute({ data: input() });

    expect(result.isErr() && result.error.code).toBe('VAKTER_USER_NOT_FOUND');
    expect(result.isErr() && result.error.kind).toBe('not_found');
    expect(createTicket.execute).not.toHaveBeenCalled();
  });

  it.each([
    ['sin permiso de crear tickets', user({ role: 'commercial', permissions: ['tickets:read_assigned'] })],
    ['deshabilitado', user({ status: 'disabled' })],
  ])('422 VAKTER_USER_CANNOT_CREATE_TICKETS si el usuario está %s', async (_label, requester) => {
    const { useCase, createTicket } = setup({ requester });

    const result = await useCase.execute({ data: input() });

    expect(result.isErr() && result.error.code).toBe('VAKTER_USER_CANNOT_CREATE_TICKETS');
    expect(result.isErr() && result.error.kind).toBe('unprocessable');
    expect(createTicket.execute).not.toHaveBeenCalled();
  });

  it.each([
    ['no existe', null],
    ['no es de soporte', project({ type: 'development' })],
    ['es de otro cliente', project({ clientId: '99999999-9999-4999-8999-999999999999' })],
  ])('rechaza un contrato que %s', async (_label, contract) => {
    const { useCase, createTicket } = setup({ contract });

    const result = await useCase.execute({ data: input() });

    expect(result.isErr() && result.error.code).toBe('VAKTER_CONTRACT_NOT_ELIGIBLE');
    expect(createTicket.execute).not.toHaveBeenCalled();
  });

  it('rechaza un proyecto de desarrollo de otro cliente', async () => {
    const { useCase } = setup({
      developmentProject: project({ id: DEV_PROJECT_ID, type: 'development', clientId: '99999999-9999-4999-8999-999999999999' }),
    });

    const result = await useCase.execute({ data: input() });

    expect(result.isErr() && result.error.code).toBe('VAKTER_DEVELOPMENT_PROJECT_NOT_ELIGIBLE');
  });

  it('propaga tal cual los errores de las reglas de tickets (p. ej. sin plan de soporte usable)', async () => {
    const failure = new ConflictError('Este proyecto no tiene un plan de soporte activo y usable hoy.', 'TICKET_NO_USABLE_SUPPORT_PLAN');
    const { useCase } = setup({ createResult: err(failure) });

    const result = await useCase.execute({ data: input() });

    expect(result.isErr() && result.error).toBe(failure);
  });
});

describe('buildVakterTicketDescription', () => {
  it('antepone «Creado desde Vakter.»', () => {
    expect(buildVakterTicketDescription('  Falla al leer el Excel  ')).toBe('Creado desde Vakter.\nFalla al leer el Excel');
  });

  it('sin descripción deja solo el origen', () => {
    expect(buildVakterTicketDescription('   ')).toBe('Creado desde Vakter.');
  });

  it('recorta al tope de Kora para que la ficha siga siendo editable', () => {
    const description = buildVakterTicketDescription('x'.repeat(2000));
    expect(description).toHaveLength(KORA_TICKET_DESCRIPTION_MAX_LENGTH);
    expect(description.startsWith('Creado desde Vakter.\n')).toBe(true);
    expect(description.endsWith('…')).toBe(true);
  });
});
