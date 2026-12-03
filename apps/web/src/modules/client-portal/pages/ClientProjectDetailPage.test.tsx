import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ProjectDetail } from '@kora/contracts';
import { ClientProjectDetailPage } from './ClientProjectDetailPage';
import { ToastProvider } from '@/shared/components/ui/Toast';

const { useProjectDetailMock } = vi.hoisted(() => ({ useProjectDetailMock: vi.fn() }));

vi.mock('@/modules/projects/api/projects.queries', () => ({
  useProjectDetail: useProjectDetailMock,
}));

vi.mock('@/modules/hours/api/hours.queries', () => ({
  useHourEntriesList: () => ({ data: { items: [] } }),
}));

vi.mock('@/modules/auth/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'user-1' } }),
}));

beforeEach(() => localStorage.clear());

vi.mock('@/shared/components/layout/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

function buildProject(overrides: Partial<ProjectDetail> = {}): ProjectDetail {
  return {
    id: 'project-1',
    name: 'RutaViva',
    slug: 'rutaviva',
    client: { id: 'client-1', companyName: 'Abarca Motores' },
    type: 'development',
    salesStage: 'approved',
    status: 'active',
    phase: 'development',
    priority: 'high',
    leader: { id: 'u-jose', fullName: 'José Aponte' },
    commercialManager: { id: 'u-rocco', fullName: 'Rocco Mussuto' },
    soldHours: 500,
    usedHours: 120,
    assignedMemberCount: 0,
    plannedHours: 0,
    startDate: '2026-10-01',
    endDate: '2027-06-30',
    progress: { actual: null, expected: null, consumption: 24, delay: null, planCoverage: null, estimatedByCount: false },
    supportPlanDescription: null,
    supportHours: 0,
    allowsOvertime: false,
    isInternal: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    developer: null,
    primaryContact: null,
    estimatedDeliveryDate: null,
    overtimeRateUf: 0,
    canAuthorizeOvertime: false,
    quotationLink: null,
    contractLink: null,
    additionalLinks: null,
    onHoldReason: null,
    stopsClock: false,
    scopeNotes: null,
    deliveryDocumentation: null,
    demoLink: null,
    testEnvironmentLink: null,
    figmaLink: null,
    documentationLink: null,
    impactBeforeHours: null,
    impactBeforePeople: null,
    impactBeforeDuration: null,
    impactBeforeModality: null,
    impactAfterHours: null,
    impactAfterPeople: null,
    impactAfterDuration: null,
    impactAfterModality: null,
    qaTestingStartDate: null,
    qaTestingEndDate: null,
    qaEvaluatedModule: null,
    qaPlannedTests: null,
    qaExecutedTests: null,
    qaFailedTests: null,
    periodReportDate: null,
    periodReportAchievements: null,
    usedHoursUpdatedAt: null,
    leaderLastActivityAt: null,
    prospectPhaseHours: 0,
    phaseZeroHours: 0,
    phaseZeroEntries: [],
    phaseZeroEntriesTruncated: false,
    contractAmount: null,
    contractCurrency: 'UF',
    paymentMilestones: [],
    pendingManagementApproval: false,
    hito0At: null,
    hito0Source: null,
    hito0Reason: null,
    teams: [],
    members: [],
    observations: [],
    modules: [],
    legacyId: null,
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function renderPage(project: ProjectDetail) {
  useProjectDetailMock.mockReturnValue({ data: project, isLoading: false, isError: false });
  render(
    <MemoryRouter>
      <ToastProvider>
        <ClientProjectDetailPage projectIdOverride={project.id} />
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('ClientProjectDetailPage — última actualización', () => {
  it('muestra fecha y hora de la última acción del líder', () => {
    renderPage(buildProject({ leaderLastActivityAt: '2026-10-01T16:25:50.010Z' }));

    const expectedTime = new Date('2026-10-01T16:25:50.010Z').toLocaleTimeString('es-CL', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    // `textContent` y no `getByText(string)`: "p. m." trae espacios no separables que el normalizador de getByText no iguala.
    expect(screen.getByText(/Última actualización/).textContent).toBe(`Última actualización: 01-10-2026, ${expectedTime}`);
  });

  it('no muestra la línea cuando el líder no tiene actividad registrada', () => {
    renderPage(buildProject({ leaderLastActivityAt: null }));

    expect(screen.queryByText(/Última actualización/)).not.toBeInTheDocument();
  });
});

describe('ClientProjectDetailPage — ocultar horas consumidas', () => {
  it('oculta solo las horas consumidas y deja visible el avance', () => {
    renderPage(
      buildProject({
        soldHours: 100,
        usedHours: 130,
        progress: { actual: 40, expected: 50, consumption: 130, delay: null, planCoverage: null, estimatedByCount: false },
      }),
    );

    expect(screen.getByText('Horas utilizadas a la fecha')).toBeInTheDocument();
    expect(screen.getByText('130')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Ocultar horas consumidas' }));

    expect(screen.queryByText('Horas utilizadas a la fecha')).not.toBeInTheDocument();
    expect(screen.queryByText('130')).not.toBeInTheDocument();
    // La desviación (30 = 130 − 100) revelaría las consumidas: se oculta el número, no el pill.
    expect(screen.queryByText('30')).not.toBeInTheDocument();
    expect(screen.getByText('En riesgo')).toBeInTheDocument();
    expect(screen.getByText('Avance real vs. esperado')).toBeInTheDocument();
    // Uno en "Avance del proyecto" y otro en "Horas y avance".
    expect(screen.getAllByText('40%')).toHaveLength(2);
    expect(screen.getByText('Horas estimadas')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Mostrar horas consumidas' }));
    expect(screen.getByText('Horas utilizadas a la fecha')).toBeInTheDocument();
  });
});

describe('ClientProjectDetailPage — avance del proyecto', () => {
  it('explica en palabras la diferencia entre el avance real y lo planificado a la fecha', () => {
    renderPage(
      buildProject({
        progress: { actual: 85, expected: 95, consumption: 55, delay: 10, planCoverage: 95, estimatedByCount: false },
      }),
    );

    expect(screen.getByText('del proyecto completado')).toBeInTheDocument();
    expect(screen.getByText('A la fecha el plan contemplaba un 95% de avance.')).toBeInTheDocument();
    expect(screen.getByText('Diferencia por recuperar')).toBeInTheDocument();
    // Lo interno de `ProjectTimeline` (HH, cobertura del plan) no llega al cliente.
    expect(screen.queryByText(/Plan cargado/)).not.toBeInTheDocument();
  });

  it('sin plan, pero con fechas, informa plazo transcurrido en lugar de barra vacía', () => {
    renderPage(buildProject());

    expect(screen.getByText('del plazo transcurrido')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Plazo calendario transcurrido/i })).toBeInTheDocument();
    expect(screen.queryByText(/El avance se mostrará apenas el plan de trabajo/)).not.toBeInTheDocument();
  });

  it('sin plan y sin fechas, mantiene el estado sin información', () => {
    renderPage(buildProject({ startDate: null, endDate: null }));
    expect(screen.getByText(/El avance se mostrará apenas el plan de trabajo/)).toBeInTheDocument();
  });
});

describe('ClientProjectDetailPage — botonera recordada', () => {
  it('recuerda por usuario y cliente las secciones y las horas ocultas al volver a la ficha', () => {
    renderPage(buildProject());
    fireEvent.click(screen.getByRole('button', { name: 'Ocultar Horas y avance' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ocultar horas consumidas' }));
    cleanup();

    renderPage(buildProject());
    expect(screen.getByRole('button', { name: 'Mostrar Horas y avance' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mostrar horas consumidas' })).toBeInTheDocument();
    cleanup();

    // Otro cliente arranca con todo visible.
    renderPage(buildProject({ client: { id: 'client-2', companyName: 'Otra' } }));
    expect(screen.getByRole('button', { name: 'Ocultar Horas y avance' })).toBeInTheDocument();
  });
});

describe('ClientProjectDetailPage — Roadmap por fases', () => {
  it('oculta la hoja de ruta por etapas sin ocultar el cronograma ni sus hitos', () => {
    renderPage(buildProject({
      modules: [{
        id: 'phase-1',
        name: 'Implementación',
        initialStage: 'discovery',
        currentStage: 'closed',
        estimatedHours: 20,
        estimatedStartDate: '2026-10-01',
        estimatedEndDate: '2026-10-31',
        blockerCount: 0,
        progress: {
          actual: 100, expected: 100, estimatedByCount: false,
          scopes: { diseno: null, desarrollo: 100, qa: null, revision_cliente: null },
        },
        segments: [{
          id: 'segment-1', teamId: 'team-1', teamName: 'Desarrollo',
          name: 'Bloque de integración', startDate: '2026-10-01',
          endDate: '2026-10-31', estimatedHours: 20, members: [],
        }],
        tasks: [{
          id: 'task-1', teamId: 'team-1', teamName: 'Desarrollo',
          assigneeUserId: null, assigneeName: null,
          segmentId: 'segment-1', segmentName: 'Bloque de integración',
          name: 'Validar integración', description: null,
          startDate: '2026-10-01', date: '2026-10-15', estimatedHours: 20,
          status: 'done', scope: 'desarrollo',
          completedAt: '2026-10-15T12:00:00Z', rejectionReason: null,
        }],
        deliveries: [{
          id: 'delivery-1', teamId: 'team-1', teamName: 'Desarrollo',
          assigneeUserId: null, assigneeName: null,
          segmentId: 'segment-1', segmentName: 'Bloque de integración',
          name: 'Entrega de integración', description: null,
          estimatedDate: '2026-10-31', status: 'approved',
          createdAt: '2026-10-01T12:00:00Z', rejectionReason: null, canManage: false,
        }],
      }],
    }));

    expect(screen.queryByText('Hoja de ruta', { exact: false })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Roadmap por Fases' })).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: /Zoom del cronograma/ })).toBeInTheDocument();
    expect(screen.getByTitle(/DEV · Bloque de integración/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Ver tarea Validar integración: Terminada/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Ver entrega .*Entrega de integración/ })).toBeInTheDocument();
  });
});
