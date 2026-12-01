import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { quotationDraftDataSchema, quotationReferenceEdtSchema } from '@kora/contracts';
import {
  QuotationPhaseWorkspace, referenceTasksForPhase, referencePhasesFromEdt,
  nextQuotationPhaseStartWeek,
} from './QuotationPhaseWorkspace';
import buttonStyles from '@/shared/components/ui/Button.module.css';

// Los tipos generados para CSS Modules contemplan claves ausentes.
// Validamos su existencia antes de pasarlas a toHaveClass, sin ocultar un
// posible cambio de nombre o una exportación CSS rota.
const nativeButtonClass = (variant: 'button' | 'secondary' | 'outline' | 'tertiary' | 'ghost'): string => {
  const className = buttonStyles[variant];
  if (!className) throw new Error('Falta la clase nativa Button.' + variant);
  return className;
};

const dev = '0777e456-fd76-445e-83f1-afc25061c103';
const qa = '0777e456-fd76-445e-83f1-afc25061c104';
const teams = new Map([[dev, 'Desarrollo'], [qa, 'QA']]);
const edt = quotationReferenceEdtSchema.parse({
  schemaVersion: 'kora.quotation.reference-edt.v2',
  source: 'kdm_demo', provider: 'gemini',
  totalHours: 23, reservePercent: 0, reserveHours: 0, totalWithReserve: 23,
  stages: [
    { code: 'T01', name: 'Portal', startWeek: 1, durationWeeks: 2, totalHours: 15 },
    { code: 'T02', name: 'Pruebas', startWeek: 3, durationWeeks: 1, totalHours: 8 },
  ],
  modules: [
    { name: 'Portal', totalHours: 15, tasks: [{
      wbs: 'T01.01', name: 'Integración SAP', description: 'Servicio SOAP',
      role: 'Fullstack', hours: 15, stageCode: 'T01',
      roleEffort: [{ role: 'Fullstack', hours: 12 }, { role: 'Tester', hours: 3 }],
      referenceIds: ['R09'],
    }] },
    { name: 'QA', totalHours: 8, tasks: [{
      wbs: 'T02.01', name: 'UAT', description: 'Pruebas',
      role: 'Tester', hours: 8, stageCode: 'T02',
      roleEffort: [{ role: 'Tester', hours: 8 }],
    }] },
  ],
});
const draft = quotationDraftDataSchema.parse({
  mode: 'team',
  teams: [],
  aiPoc: {
    source: 'kdm_demo', edt, roleTeamIds: {}, answers: [],
    proposal: {
      projectId: '0777e456-fd76-445e-83f1-afc25061c101',
      provider: 'gemini', sourceMode: 'poc_simulated',
      documentsAnalyzed: 1, summary: 'Propuesta',
      roles: [
        { role: 'Fullstack', unit: 'week', duration: 2,
          hoursPerUnit: 12, people: 1, totalHours: 24 },
        { role: 'Tester', unit: 'week', duration: 1,
          hoursPerUnit: 11, people: 1, totalHours: 11 },
      ],
      totalHours: 35, assumptions: [], clarifyingQuestions: [],
    },
  },
});
const mappedDraft = quotationDraftDataSchema.parse({
  ...draft, mode: 'phases',
  teams: [
    { teamId: dev, collaborators: 1, unit: 'week', duration: 2, hoursPerWeek: 40, dedicationPercent: 100 },
    { teamId: qa, collaborators: 1, unit: 'week', duration: 2, hoursPerWeek: 40, dedicationPercent: 100 },
  ],
  aiPoc: { ...draft.aiPoc!, roleTeamIds: { Fullstack: dev, Tester: qa } },
});
const callbacks = {
  onEditPhase: vi.fn(), onAddPhase: vi.fn(), onRemovePhase: vi.fn(),
  onEditTaskHours: vi.fn(), onEditTaskFixed: vi.fn(), onEditTaskTeam: vi.fn(),
  onEditGroupHours: vi.fn(), onEditStage: vi.fn(), onOpenRoleMapping: vi.fn(),
  onAddTask: vi.fn(), onDeleteTask: vi.fn(),
  onEditTaskName: vi.fn(), onEditTaskDescription: vi.fn(),
  onImportTaskExcel: vi.fn().mockResolvedValue(undefined),
  onRemoveCommercialPhase: vi.fn(),
};
function renderEditor(custom = draft, historicalHours = 0) {
  return render(<QuotationPhaseWorkspace
    phases={custom.phases} teams={custom.teams} edt={edt}
    draft={custom} teamNames={teams} roleTeamIds={custom.aiPoc?.roleTeamIds}
    activeTeams={[{ id: dev, name: 'Desarrollo' }, { id: qa, name: 'QA' }]}
    editable commercialMode={custom.mode} historicalHours={historicalHours}
    {...callbacks}/>);
}
afterEach(() => vi.clearAllMocks());

describe('Cotización HTML v5 · fases y tareas', () => {
  it('ofrece ayuda sobre Fase 0, semanas relativas y tareas WBS×perfil', () => {
    renderEditor(mappedDraft, 18.5);
    const phaseHelp = screen.getByRole('button', { name: 'Ayuda: Fase 0: levantamiento aprobado' });
    fireEvent.focus(phaseHelp);
    expect(screen.getByRole('tooltip')).toHaveTextContent('no se agregan a las HH');
    fireEvent.blur(phaseHelp);
    expect(screen.getByRole('button', { name: 'Ayuda: Semanas relativas' }))
      .toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Ayuda: Actividad WBS × perfil',
      hidden: true }).length).toBeGreaterThan(0);
  });


  it('muestra Fase 0 con HH históricas sin permitir editar ni sumar a la EDT', () => {
    renderEditor(mappedDraft, 18.5);
    const phase0 = screen.getByRole('region', { name: 'Fase 0 · Prospecto y levantamiento' });
    expect(phase0).toHaveTextContent('18,5 HH consumidas');
    expect(phase0).toHaveTextContent('Solo lectura');
    expect(phase0.querySelectorAll('input, select, textarea')).toHaveLength(0);
    expect(within(phase0).getByRole('button', {
      name: 'Ayuda: Fase 0: levantamiento aprobado',
    })).toBeInTheDocument();
    expect(screen.getByText('15 HH · semanas 1 a 2')).toBeInTheDocument();
    expect(callbacks.onEditPhase).not.toHaveBeenCalled();
  });

  it('la Fase 0 permanece visible con cero HH aunque todavía no haya fases estimadas', () => {
    const manual = quotationDraftDataSchema.parse({ mode: 'team', teams: [], phases: [] });
    render(<QuotationPhaseWorkspace
      phases={manual.phases} teams={manual.teams} teamNames={teams}
      commercialMode="team" historicalHours={0} editable
      onEditPhase={callbacks.onEditPhase} onAddPhase={callbacks.onAddPhase}
      onRemovePhase={callbacks.onRemovePhase} />);
    const phase0 = screen.getByRole('region', { name: 'Fase 0 · Prospecto y levantamiento' });
    expect(phase0).toHaveTextContent('0 HH consumidas');
    expect(phase0.querySelectorAll('input, select, textarea')).toHaveLength(0);
    expect(within(phase0).getByRole('button', {
      name: 'Ayuda: Fase 0: levantamiento aprobado',
    })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Agregar fase/ })).not.toBeInTheDocument();
  });


  it('agrega una fase después del fin ACTUAL de la EDT replanificada, no del snapshot IA', () => {
    // La IA terminó originalmente en semana 3, pero la cotización cambió
    // una fase a semanas 11–13 y otra quedó en 1–2.
    const replanned = quotationDraftDataSchema.parse({
      ...mappedDraft,
      edtStageSettings: [{
        stageCode: 'T02', name: 'Pruebas', startWeek: 11, durationWeeks: 3,
      }],
    });
    const phases = referencePhasesFromEdt(edt, replanned.aiPoc!.roleTeamIds,
      teams, replanned);
    expect(nextQuotationPhaseStartWeek(phases)).toBe(14);
    expect(edt.stages?.[1]?.startWeek).toBe(3); // El snapshot no se mutó
    const shorter = quotationDraftDataSchema.parse({
      ...replanned, edtStageSettings: [{
        stageCode: 'T02', name: 'Pruebas', startWeek: 6, durationWeeks: 2,
      }],
    });
    expect(nextQuotationPhaseStartWeek(referencePhasesFromEdt(
      edt, shorter.aiPoc!.roleTeamIds, teams, shorter,
    ))).toBe(8);
  });

  it('considera fases comerciales previas, cambios manuales y límite de semanas', () => {
    const extra = { code: 'KS-0777e456-fd76-445e-83f1-afc25061c106',
      name: 'Control', startWeek: 9, durationWeeks: 2 };
    const modified = quotationDraftDataSchema.parse({
      ...mappedDraft, edtCommercialStages: [extra],
      edtStageSettings: [
        { stageCode: 'T02', name: 'Pruebas', startWeek: 6, durationWeeks: 2 },
        { stageCode: extra.code, name: 'Control', startWeek: 12, durationWeeks: 2 },
      ],
    });
    const visible = referencePhasesFromEdt(edt, modified.aiPoc!.roleTeamIds,
      teams, modified);
    expect(nextQuotationPhaseStartWeek(visible)).toBe(14);
    expect(nextQuotationPhaseStartWeek([])).toBe(1);
    expect(nextQuotationPhaseStartWeek([{ startWeek: 519, durationWeeks: 2 }]))
      .toBe(521);
  });


  it('muestra módulos y roadmap aun sin fases comerciales ni equipos mapeados', () => {
    renderEditor();
    expect(screen.getByText('Fases · Módulos')).toBeInTheDocument();
    expect(screen.getByText('Fase 0')).toBeInTheDocument();
    expect(screen.getByText('Fase 1')).toBeInTheDocument();
    expect(screen.getByText('Fase 2')).toBeInTheDocument();
    expect(screen.getByText('Roadmap preliminar')).toBeInTheDocument();
    expect(screen.getByText('15 HH · semanas 1 a 2')).toBeInTheDocument();
    expect(screen.queryByText(/Planificación propuesta por Gemini/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Fase 1 la crea Kora/)).not.toBeInTheDocument();
  });

  it('muestra en el encabezado S1–S6 con marcas alineadas a una fase S3–S6', () => {
    const manuallyPlanned = quotationDraftDataSchema.parse({
      mode: 'phases',
      phases: [
        { name: 'Diseño', startWeek: 1, durationWeeks: 2, teamHours: [] },
        { name: 'Desarrollo', startWeek: 3, durationWeeks: 4, teamHours: [] },
      ],
    });
    render(<QuotationPhaseWorkspace phases={manuallyPlanned.phases}
      teams={manuallyPlanned.teams} teamNames={teams} editable
      onEditPhase={callbacks.onEditPhase} onAddPhase={callbacks.onAddPhase}
      onRemovePhase={callbacks.onRemovePhase} />);
    const roadmap = screen.getByRole('region', { name: 'Roadmap preliminar por semanas' });
    const header = within(roadmap).getByRole('group', {
      name: 'Semanas relativas del roadmap',
    });
    expect(within(header).getAllByText(/^S[1-6]$/))
      .toHaveLength(6);
    const week3 = within(header).getByLabelText('Semana 3');
    expect(week3).toHaveStyle({ left: (2 / 6 * 100) + '%' });
    const track = within(roadmap).getByLabelText('Desarrollo, semanas 3 a 6');
    const bar = track.children[1] as HTMLElement;
    expect(bar).toHaveStyle({
      left: (2 / 6 * 100) + '%',
      width: (4 / 6 * 100) + '%',
    });
    // Guías verticales debajo del encabezado (S2 a S6).
    expect(track.children[0]?.children).toHaveLength(5);
  });

  it('visualiza la última semana parcial sin mover ni estirar su barra', () => {
    const partiallyPlanned = quotationDraftDataSchema.parse({
      mode: 'phases',
      phases: [
        { name: 'Entrega', startWeek: 3, durationWeeks: 1.5, teamHours: [] },
      ],
    });
    render(<QuotationPhaseWorkspace phases={partiallyPlanned.phases}
      teams={partiallyPlanned.teams} teamNames={teams} editable
      onEditPhase={callbacks.onEditPhase} onAddPhase={callbacks.onAddPhase}
      onRemovePhase={callbacks.onRemovePhase} />);
    const header = screen.getByRole('group', { name: 'Semanas relativas del roadmap' });
    expect(within(header).getAllByText(/^S[1-4]$/)).toHaveLength(4);
    expect(within(header).getByLabelText('Semana 4'))
      .toHaveStyle({ left: (3 / 3.5 * 100) + '%' });
    const track = screen.getByLabelText('Entrega, semanas 3 a 3.5');
    expect(track.children[1]).toHaveStyle({
      left: (2 / 3.5 * 100) + '%',
      width: (1.5 / 3.5 * 100) + '%',
    });
  });

  it('actualiza las semanas del encabezado al cambiar la planificación', () => {
    const initial = quotationDraftDataSchema.parse({
      mode: 'phases',
      phases: [{ name: 'Construcción', startWeek: 1, durationWeeks: 6, teamHours: [] }],
    });
    const props = {
      teams: initial.teams, teamNames: teams, editable: true,
      onEditPhase: callbacks.onEditPhase, onAddPhase: callbacks.onAddPhase,
      onRemovePhase: callbacks.onRemovePhase,
    };
    const { rerender } = render(<QuotationPhaseWorkspace phases={initial.phases} {...props}/>);
    const header = screen.getByRole('group', { name: 'Semanas relativas del roadmap' });
    expect(within(header).getByLabelText('Semana 6')).toBeInTheDocument();
    rerender(<QuotationPhaseWorkspace phases={[
      { name: 'Construcción', startWeek: 1, durationWeeks: 3, teamHours: [] },
    ]} {...props}/>);
    expect(within(header).queryByLabelText('Semana 6')).not.toBeInTheDocument();
    expect(within(header).getByLabelText('Semana 3')).toBeInTheDocument();
  });

  it('muestra grilla de seis columnas con descripción, equipos reales, HH y Fija', () => {
    renderEditor(mappedDraft);
    expect(screen.getAllByText('Tarea')).toHaveLength(2);
    expect(screen.getAllByText('Descripción detallada')).toHaveLength(2);
    expect(screen.getAllByText('Equipo')).toHaveLength(2);
    expect(screen.getByRole('textbox', { name: 'Descripción de T01.01 · Fullstack' }))
      .toHaveValue('Servicio SOAP');
    expect(screen.getByRole('textbox', { name: 'Descripción de T01.01 · Tester' }))
      .toHaveValue('Servicio SOAP');
    expect(screen.getAllByText('Fija')).toHaveLength(2);
    expect(screen.queryByText('Perfil requerido: Fullstack')).not.toBeInTheDocument();
    expect(screen.queryByText('Descripción y referencias')).not.toBeInTheDocument();
    expect(screen.getAllByRole('option', { name: 'Desarrollo' }).length).toBeGreaterThan(0);
    expect(screen.queryByRole('option', { name: /Perfil IA/ })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Equipo de T01.01 · Fullstack'),
      { target: { value: dev } });
    expect(callbacks.onEditTaskTeam).toHaveBeenCalledWith('T01.01', 'Fullstack', dev);
    fireEvent.click(screen.getByLabelText('Fija para T01.01 · Fullstack'));
    expect(callbacks.onEditTaskFixed).toHaveBeenCalledWith('T01.01', 'Fullstack', true);
    const taskHours = screen.getByLabelText('HH de T01.01 · Fullstack');
    fireEvent.change(taskHours, { target: { value: '' } });
    expect(taskHours).toHaveValue('');
    fireEvent.change(taskHours, { target: { value: '15,5' } });
    expect(callbacks.onEditTaskHours).not.toHaveBeenCalled();
    fireEvent.blur(taskHours);
    expect(callbacks.onEditTaskHours).toHaveBeenCalledWith('T01.01', 'Fullstack', 15.5);
  });

  it('permite editar la descripción por perfil desde la tabla sin alterar horas', () => {
    renderEditor(mappedDraft);
    const fullstack = screen.getByRole('textbox', {
      name: 'Descripción de T01.01 · Fullstack',
    });
    fireEvent.focus(fullstack);
    fireEvent.change(fullstack, { target: {
      value: 'Implementar endpoints SOAP y mapear errores de integración.',
    } });
    expect(callbacks.onEditTaskDescription).not.toHaveBeenCalled();
    fireEvent.blur(fullstack);
    expect(callbacks.onEditTaskDescription).toHaveBeenCalledOnce();
    expect(callbacks.onEditTaskDescription).toHaveBeenCalledWith(
      'T01.01', 'Fullstack',
      'Implementar endpoints SOAP y mapear errores de integración.');
    expect(callbacks.onEditTaskHours).not.toHaveBeenCalled();
    expect(screen.getByRole('textbox', { name: 'Descripción de T01.01 · Tester' }))
      .toHaveValue('Servicio SOAP');
  });

  it('tareas comerciales nuevas tienen columna de descripción y las cerradas son solo lectura', () => {
    const added = quotationDraftDataSchema.parse({
      ...mappedDraft,
      edtCommercialTasks: [{
        wbs: 'KT-0777e456-fd76-445e-83f1-afc25061c105',
        stageCode: 'T01', name: 'Documentar APIs', description: 'Guía técnica y manual',
        teamId: dev, hours: 2, fixed: false,
      }],
    });
    renderEditor(added);
    const field = screen.getByRole('textbox', {
      name: 'Descripción de KT-0777e456-fd76-445e-83f1-afc25061c105 · Tarea comercial',
    });
    expect(field).toHaveValue('Guía técnica y manual');
    fireEvent.change(field, { target: { value: 'Manual actualizado' } });
    fireEvent.blur(field);
    expect(callbacks.onEditTaskDescription).toHaveBeenCalledWith(
      'KT-0777e456-fd76-445e-83f1-afc25061c105',
      'Tarea comercial', 'Manual actualizado');
  });

  it('el texto descriptivo de una cotización cerrada se puede leer pero no modificar', () => {
    render(<QuotationPhaseWorkspace phases={mappedDraft.phases}
      teams={mappedDraft.teams} edt={edt} draft={mappedDraft}
      teamNames={teams} roleTeamIds={mappedDraft.aiPoc?.roleTeamIds}
      activeTeams={[{ id: dev, name: 'Desarrollo' }, { id: qa, name: 'QA' }]}
      editable={false} onEditPhase={callbacks.onEditPhase}
      onAddPhase={callbacks.onAddPhase} onRemovePhase={callbacks.onRemovePhase}
      onEditTaskDescription={callbacks.onEditTaskDescription} />);
    const description = screen.getByRole('textbox', {
      name: 'Descripción de T01.01 · Fullstack',
    });
    expect(description).toHaveValue('Servicio SOAP');
    expect(description).toHaveAttribute('readonly');
    expect(description).not.toBeDisabled();
  });

  it('no presenta perfiles IA como equipos; solicita asociación antes de asignar tareas', () => {
    renderEditor();
    expect(screen.getByText('Asigna los perfiles IA a equipos reales de Kora'))
      .toBeInTheDocument();
    expect(screen.getByText('Sin equipo · Fullstack · HH')).toBeInTheDocument();
    const select = screen.getByLabelText('Equipo de T01.01 · Fullstack');
    expect(select).toBeDisabled();
    expect(screen.getAllByRole('option', { name: 'Pendiente · asociar perfil' }).length)
      .toBeGreaterThan(0);
    expect(screen.queryByRole('option', { name: /Perfil IA/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Asignar equipos Kora' }));
    expect(callbacks.onOpenRoleMapping).toHaveBeenCalledOnce();
  });

  it('bloquea el input HH de las tareas marcadas como Fija', () => {
    const fixedDraft = quotationDraftDataSchema.parse({
      ...draft,
      edtTaskSettings: [{ wbs: 'T01.01', role: 'Fullstack', fixed: true }],
    });
    renderEditor(fixedDraft);
    expect(screen.getByLabelText('Fija para T01.01 · Fullstack')).toBeChecked();
    expect(screen.getByLabelText('HH de T01.01 · Fullstack')).toBeDisabled();
    expect(screen.getByLabelText('HH de T01.01 · Tester')).toBeEnabled();
  });

  it('recibe medias semanas solo al confirmar y nunca concatena al valor anterior', () => {
    renderEditor(mappedDraft);
    const duration = screen.getByRole('textbox', { name: 'Duración de fase 1' });
    fireEvent.focus(duration);
    fireEvent.change(duration, { target: { value: '' } });
    fireEvent.change(duration, { target: { value: '1,5' } });
    expect(callbacks.onEditStage).not.toHaveBeenCalled();
    fireEvent.blur(duration);
    expect(callbacks.onEditStage).toHaveBeenCalledWith('T01', { durationWeeks: 1.5 });
    expect(duration).toHaveValue('1,5');
  });

  it('permite modificar HH por equipo Kora y fase; recalcular se delega a contratos', () => {
    renderEditor(mappedDraft);
    const groupHours = screen.getByLabelText('HH de Desarrollo para fase 1');
    fireEvent.change(groupHours, { target: { value: '10' } });
    expect(callbacks.onEditGroupHours).not.toHaveBeenCalled();
    fireEvent.blur(groupHours);
    expect(callbacks.onEditGroupHours).toHaveBeenCalledWith(
      dev, 10, 'T01', undefined);
    const nameInput = screen.getByDisplayValue('Portal');
    fireEvent.focus(nameInput);
    fireEvent.change(nameInput, { target: { value: 'Portal ' } });
    expect(nameInput).toHaveValue('Portal ');
    expect(callbacks.onEditStage).not.toHaveBeenCalled();
    fireEvent.change(nameInput, { target: { value: 'Portal postventa' } });
    expect(callbacks.onEditStage).not.toHaveBeenCalled();
    fireEvent.blur(nameInput);
    expect(callbacks.onEditStage).toHaveBeenCalledWith(
      'T01', { name: 'Portal postventa' });
  });

  it('guarda al confirmar el nombre de una fase agregada por el usuario a la EDT IA', () => {
    const stageCode = 'KS-0777e456-fd76-445e-83f1-afc25061c103';
    const custom = quotationDraftDataSchema.parse({
      ...mappedDraft,
      edtCommercialStages: [{
        code: stageCode, name: 'Nueva fase', startWeek: 4, durationWeeks: 2,
      }],
    });
    renderEditor(custom);
    const input = screen.getByDisplayValue('Nueva fase');
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'Nueva fase ' } });
    expect(input).toHaveValue('Nueva fase ');
    fireEvent.change(input, { target: { value: 'Nueva fase de integración' } });
    expect(callbacks.onEditStage).not.toHaveBeenCalled();
    fireEvent.blur(input);
    expect(callbacks.onEditStage).toHaveBeenCalledWith(
      stageCode, { name: 'Nueva fase de integración' });
  });

  it('confirma fases manuales sin EDT por Enter y conserva los espacios entre palabras', () => {
    const manual = quotationDraftDataSchema.parse({
      mode: 'phases',
      phases: [{ name: 'Producción', startWeek: 1, durationWeeks: 2, teamHours: [] }],
    });
    render(<QuotationPhaseWorkspace phases={manual.phases} teams={[]}
      editable teamNames={teams}
      onEditPhase={callbacks.onEditPhase}
      onAddPhase={callbacks.onAddPhase}
      onRemovePhase={callbacks.onRemovePhase} />);
    const input = screen.getByDisplayValue('Producción');
    input.focus();
    fireEvent.change(input, { target: { value: 'Diseño ' } });
    fireEvent.change(input, { target: { value: 'Diseño técnico y pruebas' } });
    expect(callbacks.onEditPhase).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(callbacks.onEditPhase).toHaveBeenCalledWith(0,
      { name: 'Diseño técnico y pruebas' });
  });

  it('agrega y elimina módulos manuales sin EDT, conservando acciones históricas', () => {
    const manual = quotationDraftDataSchema.parse({ mode: 'phases',
      phases: [{ name: 'Producción', startWeek: 1, durationWeeks: 2, teamHours: [] }] });
    render(<QuotationPhaseWorkspace
      phases={manual.phases} teams={[]} editable teamNames={teams}
      onEditPhase={callbacks.onEditPhase}
      onAddPhase={callbacks.onAddPhase} onRemovePhase={callbacks.onRemovePhase}/>);
    fireEvent.click(screen.getByRole('button', { name: /Agregar fase/ }));
    expect(callbacks.onAddPhase).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }));
    expect(screen.getByRole('dialog', { name: 'Eliminar fase de la cotización' })).toBeInTheDocument();
    expect(callbacks.onRemovePhase).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(callbacks.onRemovePhase).not.toHaveBeenCalled();
  });

  it('reutiliza Button Kora en las acciones sin cambiar sus callbacks ni permisos', () => {
    renderEditor();
    expect(screen.getByRole('button', { name: 'Asignar equipos Kora' }))
      .toHaveClass(nativeButtonClass('button'), nativeButtonClass('secondary'));
    expect(screen.getByRole('button', { name: '+ Agregar fase / módulo' }))
      .toHaveClass(nativeButtonClass('button'), nativeButtonClass('outline'));
    screen.getAllByText('Tareas').forEach((title) => title.closest('details')?.setAttribute('open', ''));
    expect(screen.getAllByRole('button', { name: '+ Agregar tarea' })[0])
      .toHaveClass(nativeButtonClass('button'), nativeButtonClass('outline'));
    expect(screen.getAllByRole('button', { name: 'Ver plantilla' })[0])
      .toHaveClass(nativeButtonClass('button'), nativeButtonClass('tertiary'));
    fireEvent.click(screen.getByRole('button', { name: 'Asignar equipos Kora' }));
    expect(callbacks.onOpenRoleMapping).toHaveBeenCalledOnce();
  });

  it('muestra añadir tarea, Excel y plantilla dentro de cada fase EDT', () => {
    renderEditor(mappedDraft);
    screen.getAllByText('Tareas').forEach((title) => title.closest('details')?.setAttribute('open', ''));
    expect(screen.getAllByRole('button', { name: '+ Agregar tarea' })).toHaveLength(2);
    expect(screen.getAllByText('Importar Excel')).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'Ver plantilla' })).toHaveLength(2);
    fireEvent.click(screen.getAllByRole('button', { name: '+ Agregar tarea' })[0]!);
    expect(callbacks.onAddTask).toHaveBeenCalledWith('T01');
    expect(screen.getByRole('button', { name: '+ Agregar fase / módulo' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '+ Agregar fase / módulo' }));
    expect(callbacks.onAddPhase).toHaveBeenCalledOnce();
  });

  it('permite cambiar el nombre de tarea, sin mostrar metadatos Gemini', () => {
    renderEditor(mappedDraft);
    const name = screen.getByLabelText('Tarea T01.01 · Fullstack');
    fireEvent.change(name, { target: { value: 'Integración revisada' } });
    fireEvent.blur(name);
    expect(callbacks.onEditTaskName).toHaveBeenCalledWith(
      'T01.01', 'Integración revisada', 'Fullstack');
    expect(screen.queryByText(/Propuesta del agente/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Descripción y referencias/)).not.toBeInTheDocument();
  });


  it('muestra modal Kora al eliminar tarea y fase y respeta cancelación', async () => {
    renderEditor(mappedDraft);
    const taskDelete = screen.getAllByRole('button', { name: 'Quitar tarea T01.01' })[0]!;
    fireEvent.click(taskDelete);
    expect(screen.getByRole('dialog', { name: 'Eliminar tarea de la cotización' })).toBeInTheDocument();
    expect(callbacks.onDeleteTask).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(callbacks.onDeleteTask).not.toHaveBeenCalled();
    fireEvent.click(taskDelete);
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar tarea' }));
    await vi.waitFor(() => expect(callbacks.onDeleteTask).toHaveBeenCalledWith('T01.01'));
    fireEvent.click(screen.getAllByRole('button', { name: 'Eliminar' })[0]!);
    expect(callbacks.onRemoveCommercialPhase).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar fase' }));
    await vi.waitFor(() => expect(callbacks.onRemoveCommercialPhase).toHaveBeenCalledWith('T01'));
  });

  it('muestra una fase comercial nueva con su tarea sin perder los originales', async () => {
    const extraPhase = { code: 'KS-0777e456-fd76-445e-83f1-afc25061c103',
      name: 'Control', startWeek: 5, durationWeeks: 2 };
    const extraTask = { wbs: 'KT-0777e456-fd76-445e-83f1-afc25061c105',
      stageCode: extraPhase.code, name: 'Control de entregas',
      teamId: qa, hours: 12, fixed: false };
    const composed = quotationDraftDataSchema.parse({
      ...mappedDraft, edtCommercialStages: [extraPhase], edtCommercialTasks: [extraTask],
    });
    const phases = referencePhasesFromEdt(edt, composed.aiPoc?.roleTeamIds ?? {}, teams, composed);
    expect(phases).toHaveLength(3);
    expect(phases[2]?.teamHours).toEqual([{ teamId: qa, hours: 12 }]);
    renderEditor(composed);
    screen.getAllByText('Tareas').forEach((title) => title.closest('details')?.setAttribute('open', ''));
    expect(screen.getByText('Fase 3')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Control de entregas')).toBeInTheDocument();
    const deleteButton = screen.getByRole('button', { name: 'Quitar tarea ' + extraTask.wbs });
    expect(deleteButton).toHaveClass(nativeButtonClass('button'), nativeButtonClass('ghost'));
    fireEvent.click(deleteButton);
    expect(screen.getByRole('dialog', { name: 'Eliminar tarea de la cotización' })).toBeInTheDocument();
    expect(callbacks.onDeleteTask).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar tarea' }));
    await vi.waitFor(() => expect(callbacks.onDeleteTask).toHaveBeenCalledWith(extraTask.wbs));
  });

  it('el contador anuncia las filas reales de un WBS multiperfil, no sólo códigos WBS únicos', () => {
    renderEditor(mappedDraft);
    expect(screen.getByText('2 tareas · 1 actividad · 15 HH')).toBeInTheDocument();
    expect(screen.getByText('1 tarea · 8 HH')).toBeInTheDocument();
    const fields = screen.getAllByLabelText(/^Tarea T01.01/);
    expect(fields).toHaveLength(2);
  });


  it('una WBS multiperfil muestra nombres y descripciones propios de cada rol', () => {
    const specific = quotationReferenceEdtSchema.parse({
      ...edt,
      modules: edt.modules.map((m) => ({
        ...m,
        tasks: m.tasks.map((task) => task.wbs !== 'T01.01' ? task : {
          ...task, roleEffort: [
            { role: 'Fullstack', hours: 12,
              taskName: 'Implementar integración SOAP',
              taskDescription: 'Programar cliente SOAP y errores de integración.' },
            { role: 'Tester', hours: 3,
              taskName: 'Verificar integración SOAP',
              taskDescription: 'Ejecutar casos de prueba positivos y negativos.' },
          ],
        }),
      })),
    });
    const draftWithDeliverables = quotationDraftDataSchema.parse({
      ...draft, aiPoc: { ...draft.aiPoc!, edt: specific },
    });
    const rows = referenceTasksForPhase(
      referencePhasesFromEdt(specific, {}, teams, draftWithDeliverables)[0]!,
      specific, {}, teams, draftWithDeliverables,
    );
    expect(rows.map((row) => row.name)).toEqual([
      'Implementar integración SOAP', 'Verificar integración SOAP',
    ]);
    expect(rows.map((row) => row.description)).toEqual([
      'Programar cliente SOAP y errores de integración.',
      'Ejecutar casos de prueba positivos y negativos.',
    ]);
    expect(rows.reduce((sum, row) => sum + row.hours, 0)).toBe(15);
  });

  it('mantiene HH por perfil y WBS al representar un mismo trabajo multiperfil', () => {
    const stages = referencePhasesFromEdt(edt, {}, teams, draft);
    expect(stages).toHaveLength(2);
    const rows = referenceTasksForPhase(stages[0]!, edt, {}, teams, draft);
    expect(rows).toHaveLength(2);
    expect(rows.map((row) => row.hours)).toEqual([12, 3]);
    expect(rows.reduce((sum, row) => sum + row.hours, 0)).toBe(15);
  });
});
