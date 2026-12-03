import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { PhaseRoadmap } from './PhaseRoadmap';
import styles from './PhaseRoadmap.module.css';
import type { ProjectPhaseRoadmap } from '../types';

// Vitest/JSDOM puede transformar import.meta.url en una URL que no es file:.
// Se lee la fuente CSS real desde la raíz de apps/web o del monorepo.
const roadmapCssSourcePath = [
  resolve(process.cwd(), 'src/modules/client-portal/components/PhaseRoadmap.module.css'),
  resolve(process.cwd(), 'apps/web/src/modules/client-portal/components/PhaseRoadmap.module.css'),
].find((path) => existsSync(path));
if (!roadmapCssSourcePath) throw new Error('No se encontró PhaseRoadmap.module.css para el test.');
const roadmapCssSource = readFileSync(roadmapCssSourcePath, 'utf8');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 10, 10, 12));
});

afterEach(() => {
  vi.useRealTimers();
});

const phaseRoadmap: ProjectPhaseRoadmap = {
  phaseCount: 1,
  teamSegmentCount: 0,
  plannedDeliveryCount: 0,
  rangeStartDate: '2026-11-01',
  rangeEndDate: '2026-12-01',
  phases: [{
    id: 'phase-2',
    badge: 'FASE 2',
    name: 'Desarrollo Backend',
    status: 'upcoming',
    alertLabel: null,
    tasks: [],
    deliveries: [],
    taskItems: [],
    relatedBitacora: [],
  }],
};

describe('Fases permanentes · vista interna v5', () => {
  it('mantiene visible el Gantt y no permite colapsar la fase desde su cabecera', () => {
    render(<PhaseRoadmap phaseRoadmap={phaseRoadmap} alwaysExpanded
      renderPhaseReferences={() => (
        <details aria-label="Tareas de cotización">
          <summary>Tareas de referencia de la cotización</summary>
          <p>Tarea propuesta de Gemini</p>
        </details>
      )} />);
    const header = screen.getByText('FASE 2').parentElement;
    expect(header).not.toHaveAttribute('role', 'button');
    expect(header).not.toHaveAttribute('aria-expanded');
    expect(screen.queryByText('Resumen de avance')).not.toBeInTheDocument();
    expect(screen.getByText('Semanas')).toBeInTheDocument();
    expect(screen.getByText('Días')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Desarrollo Backend'));
    expect(screen.getByText('Semanas')).toBeInTheDocument();
    const details = screen.getByText('Tareas de referencia de la cotización').closest('details');
    expect(details).not.toHaveAttribute('open');
    fireEvent.click(screen.getByText('Tareas de referencia de la cotización'));
    expect(details).toHaveAttribute('open');
  });
});

describe('Extensiones de cabecera en Roadmap compartido', () => {
  it('mantiene el nombre y encabezado del portal cliente cuando no hay acciones internas', () => {
    render(<PhaseRoadmap phaseRoadmap={phaseRoadmap} />);
    expect(screen.getByText('Desarrollo Backend')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '+ Bloque de trabajo' })).not.toBeInTheDocument();
  });

  it('acciones y campo editable no despliegan/contraen la fase accidentalmente', () => {
    const addBlock = vi.fn();
    render(<PhaseRoadmap phaseRoadmap={phaseRoadmap}
      toolbarActions={<button type="button">Planificar</button>}
      renderPhaseHeaderName={() => <input aria-label="Nombre de la fase"
        defaultValue="Desarrollo Backend" />}
      renderPhaseHeaderActions={() => (
        <button type="button" onClick={addBlock}>+ Bloque de trabajo</button>
      )} />);
    const header = screen.getAllByRole('button').find((element) =>
      element.getAttribute('aria-expanded') === 'true');
    expect(header).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: '+ Bloque de trabajo' }));
    expect(addBlock).toHaveBeenCalledOnce();
    expect(header).toHaveAttribute('aria-expanded', 'true');
    fireEvent.change(screen.getByRole('textbox', { name: 'Nombre de la fase' }),
      { target: { value: 'Desarrollo Integraciones' } });
    expect(screen.getByRole('textbox', { name: 'Nombre de la fase' }))
      .toHaveValue('Desarrollo Integraciones');
    expect(header).toHaveAttribute('aria-expanded', 'true');
  });
});


describe('Roadmap operativo · diseño aprobado v5.02', () => {
  it('mantiene la fase abierta y muestra referencias sin inventar una barra ni fechas', () => {
    const plan = vi.fn();
    render(<PhaseRoadmap phaseRoadmap={phaseRoadmap}
      operationalView operationalTaskCount={18} operationalBlockCount={4}
      operationalRows={() => [{ id: 'team-pmo', role: 'pmo', label: 'Coordinación', hours: 36 }]}
      onPlanOperationalRow={plan}
      renderPhaseReferences={() => (
        <details open><summary>Tareas 18, 0 aprobadas</summary><div>Por asignar</div></details>
      )}
    />);
    expect(screen.getByText('18')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
    expect(screen.getByText('PMO')).toBeInTheDocument();
    expect(screen.getByText('Se generará al iniciar el proyecto desde la cotización aprobada.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir bloque Coordinación' })).toBeInTheDocument();
    expect(screen.queryByText('Resumen de avance')).not.toBeInTheDocument();
    expect(screen.queryByText('Rango visible:')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Planificar bloque' }));
    expect(plan).toHaveBeenCalledOnce();
    expect(screen.getByText('Tareas 18, 0 aprobadas')).toBeInTheDocument();
  });

  it('la papelera de bloque es una acción separada, exclusiva del roadmap interno', () => {
    const remove = vi.fn();
    const withBlock: ProjectPhaseRoadmap = {
      ...phaseRoadmap, phases: [{ ...phaseRoadmap.phases[0]!,
        tasks: [{ id: 'segment-1', role: 'dev', scope: 'desarrollo',
          label: 'Generar vistas', startDate: '2026-11-16', endDate: '2026-11-19' }],
      }],
    };
    const { unmount } = render(<PhaseRoadmap phaseRoadmap={withBlock}
      operationalView renderOperationalBlockActions={(_phase, block) =>
        <button type="button" onClick={() => remove(block.id)}>
          Eliminar bloque {block.label}
        </button>} />);
    const action = screen.getByRole('button', { name: 'Eliminar bloque Generar vistas' });
    expect(action).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir bloque Generar vistas' }))
      .toBeInTheDocument();
    fireEvent.click(action);
    expect(remove).toHaveBeenCalledWith('segment-1');
    unmount();
    render(<PhaseRoadmap phaseRoadmap={withBlock} />);
    expect(screen.queryByRole('button', { name: 'Eliminar bloque Generar vistas' }))
      .not.toBeInTheDocument();
  });

  it('una referencia pendiente puede quitarse del Roadmap interno, pero no del portal cliente', () => {
    const remove = vi.fn();
    const rows = () => [{ id: 'team-ux', role: 'ux' as const,
      label: 'S2 · Diseño UX', hours: 28 }];
    const ui = render(<PhaseRoadmap phaseRoadmap={phaseRoadmap}
      operationalView operationalRows={rows}
      renderOperationalReferenceActions={(_phase, row) =>
        <button type="button" onClick={() => remove(row.id)}>
          Quitar bloque pendiente {row.label}
        </button>} />);
    fireEvent.click(screen.getByRole('button', { name: 'Quitar bloque pendiente S2 · Diseño UX' }));
    expect(remove).toHaveBeenCalledWith('team-ux');
    ui.unmount();
    render(<PhaseRoadmap phaseRoadmap={phaseRoadmap} />);
    expect(screen.queryByRole('button', { name: /Quitar bloque pendiente/ }))
      .not.toBeInTheDocument();
  });

  it('dibuja barras definitivas cuando el segmento ya está persistido', () => {
    const withBlock = {
      ...phaseRoadmap, phases: [{
        ...phaseRoadmap.phases[0]!,
        tasks: [{
          id: 'segment-1', role: 'qa' as const, scope: 'qa' as const,
          label: 'Aseguramiento QA',
          startDate: '2026-11-05', endDate: '2026-11-18',
        }],
      }],
    };
    render(<PhaseRoadmap phaseRoadmap={withBlock} operationalView />);
    expect(screen.getByRole('button', { name: 'Abrir bloque Aseguramiento QA' }))
      .toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cierre planificado Aseguramiento QA' }))
      .toBeInTheDocument();
    expect(screen.queryByText(/fechas propuestas/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Sin fechas:/)).not.toBeInTheDocument();
  });


  it('recupera grosor y estados del Gantt de master sin inventar aprobaciones por fecha', () => {
    const old = {
      ...phaseRoadmap, rangeStartDate: '2000-11-01', rangeEndDate: '2000-12-01',
      phases: [{ ...phaseRoadmap.phases[0]!, tasks: [
        { id: 'late', role: 'qa' as const, scope: 'qa' as const,
          label: 'QA atrasado', startDate: '2000-11-03', endDate: '2000-11-20' },
        { id: 'closed', role: 'ux' as const, scope: 'diseno' as const,
          label: 'UX cerrado', startDate: '2000-11-03', endDate: '2000-11-20',
          closedAt: '2000-11-17T10:00:00Z' },
      ] }],
    };
    render(<PhaseRoadmap phaseRoadmap={old} operationalView />);
    const late = screen.getByRole('button', { name: 'Abrir bloque QA atrasado' });
    const closed = screen.getByRole('button', { name: 'Abrir bloque UX cerrado' });
    expect(late).not.toHaveTextContent('✓');
    expect(closed).toHaveTextContent('✓');
    expect(closed.className).toContain('operationalBar');
    expect(screen.getByRole('button', { name: 'Cierre vencido QA atrasado' }))
      .toBeInTheDocument();
  });

  it('abre el detalle de un bloque sin fechas desde el nombre o la zona temporal', () => {
    render(<PhaseRoadmap phaseRoadmap={phaseRoadmap} operationalView
      operationalRows={() => [{ id: 'team-pmo', role: 'pmo', label: 'Coordinación', hours: 36 }]}
      renderSelectionDetail={(_phase, selection, clear) =>
        <div>Detalle: {selection.kind}
          <button type="button" onClick={clear}>Cerrar detalle</button>
        </div>
      } />);
    fireEvent.click(screen.getByRole('button', { name: 'Abrir bloque Coordinación' }));
    expect(screen.getByText('Detalle: reference-block')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar detalle' }));
    expect(screen.queryByText('Detalle: reference-block')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {
      name: 'Se generará al iniciar el proyecto desde la cotización aprobada.',
    }));
    expect(screen.getByText('Detalle: reference-block')).toBeInTheDocument();
  });

  it('reutiliza las barras reales y permite seleccionar su detalle sin colapsar el cronograma', () => {
    const withSegment: ProjectPhaseRoadmap = {
      ...phaseRoadmap,
      phases: [{
        ...phaseRoadmap.phases[0]!,
        tasks: [{ id: 'segment-01', role: 'dev', scope: 'desarrollo',
          label: 'Desarrollo backend', startDate: '2026-11-03', endDate: '2026-11-20' }],
      }],
    };
    render(<PhaseRoadmap phaseRoadmap={withSegment} operationalView
      operationalMetrics={() => ({ hours: 80, progress: 100 })}
      operationalFooter={<button type="button">+ Agregar fase</button>}
      renderSelectionDetail={(_phase, selection, clear) => (
        <div>Bloque seleccionado: {'label' in selection ? selection.label : 'Incidente'}
          <button type="button" onClick={clear}>Cerrar detalle</button>
        </div>
      )} />);
    const bar = screen.getByRole('button', { name: 'Abrir bloque Desarrollo backend' });
    expect(bar).toBeInTheDocument();
    expect(screen.getByText('80 HH · 100% de avance')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '+ Agregar fase' })).toBeInTheDocument();
    expect(bar).not.toHaveStyle({ opacity: '0.45' });
    expect(bar.className).toContain('operationalBar');
    fireEvent.click(bar);
    expect(screen.getByText('Bloque seleccionado: Desarrollo backend')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar detalle' }));
    expect(screen.queryByText('Bloque seleccionado: Desarrollo backend')).not.toBeInTheDocument();
    expect(bar).toBeInTheDocument();
  });
});



describe('Hitos verificables del bloque operativo', () => {
  const build = (closedAt: string | null, endDate = '2026-11-20'): ProjectPhaseRoadmap => ({
    ...phaseRoadmap,
    phases: [{
      ...phaseRoadmap.phases[0]!,
      tasks: [{
        id: 'segment-qa', role: 'qa', scope: 'qa',
        label: 'Revisión QA', startDate: '2026-11-01', endDate, closedAt,
      }],
    }],
  });

  it('presenta el cierre planificado como diamante sobre la línea del bloque', () => {
    render(<PhaseRoadmap phaseRoadmap={build(null)} operationalView
      operationalMetrics={() => ({ hours: 80, progress: 50 })} />);
    expect(screen.getByRole('button', { name: 'Cierre planificado Revisión QA' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cierre real Revisión QA' })).not.toBeInTheDocument();
  });

  it('conserva planificación y cierre real cuando sus fechas son diferentes', () => {
    render(<PhaseRoadmap phaseRoadmap={build('2026-11-10T18:00:00Z')} operationalView
      operationalMetrics={() => ({ hours: 80, progress: 100 })} />);
    expect(screen.getByRole('button', { name: 'Cierre planificado Revisión QA' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cierre real Revisión QA' })).toBeInTheDocument();
  });

  it('cuando cierra el mismo día no superpone dos diamantes', () => {
    render(<PhaseRoadmap phaseRoadmap={build('2026-11-20T14:20:00Z')} operationalView />);
    expect(screen.getByRole('button', { name: 'Cierre real Revisión QA' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cierre planificado Revisión QA' })).not.toBeInTheDocument();
  });

  it('una fecha pasada sin cierre registrado se representa como vencida', () => {
    const historical = build(null, '2000-11-20');
    render(<PhaseRoadmap phaseRoadmap={{
      ...historical, rangeStartDate: '2000-11-01', rangeEndDate: '2000-12-01',
      phases: [{
        ...historical.phases[0]!,
        tasks: [{ ...historical.phases[0]!.tasks[0]!, startDate: '2000-11-01' }],
      }],
    }} operationalView />);
    expect(screen.getByRole('button', { name: 'Cierre vencido Revisión QA' })).toBeInTheDocument();
  });
});

describe('Restauración de checks y zoom sobre el Gantt operativo v5.02', () => {
  const roadmap: ProjectPhaseRoadmap = {
    ...phaseRoadmap,
    phases: [{
      ...phaseRoadmap.phases[0]!,
      tasks: [{ id: 'segment-01', role: 'qa', scope: 'qa', label: 'Bloque QA',
        startDate: '2026-11-02', endDate: '2026-11-18' }],
      deliveries: [{ id: 'delivery-01', label: 'Entrega QA',
        date: '2026-11-12', state: 'committed' }],
      taskItems: [
        { id: 'task-01', label: 'Diseño aprobado', date: '2026-11-04',
          state: 'done', scope: 'diseno' },
        { id: 'task-02', label: 'Ejecución atrasada', date: '2026-11-06',
          state: 'delayed', scope: 'qa' },
        { id: 'task-03', label: 'Próxima validación', date: '2026-11-13',
          state: 'upcoming', scope: 'qa' },
      ],
    }],
  };

  it('restaura checks con tres estados, los posiciona por fecha y abre detalle real de cada tarea', () => {
    render(<PhaseRoadmap phaseRoadmap={roadmap} operationalView
      renderPhaseExtras={() => <span>Etapa de Kora</span>}
      renderSelectionDetail={(_phase, selection, clear) => (
        <div>
          <span>Detalle seleccionado: {selection.kind} {'label' in selection ? selection.label : ''}</span>
          <button type="button" onClick={clear}>Cerrar detalle</button>
        </div>
      )}
      renderPhaseReferences={() => <span>Tareas operativas visibles</span>} />);
    expect(screen.queryByText(/Entregas y tareas en el cronograma/)).not.toBeInTheDocument();
    expect(screen.queryByText('Etapa de Kora')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir bloque Bloque QA' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ver entrega Entrega QA: Comprometida' }))
      .toBeInTheDocument();
    const approved = screen.getByRole('button', { name: 'Ver tarea Diseño aprobado: Terminada' });
    const delayed = screen.getByRole('button', { name: 'Ver tarea Ejecución atrasada: Atrasada' });
    const upcoming = screen.getByRole('button', { name: 'Ver tarea Próxima validación: Próxima' });
    expect(approved.querySelector('[class*="legendCheck"]')).toHaveTextContent('✓');
    expect(delayed.querySelector('[class*="taskDotDelayed"]')).toBeInTheDocument();
    expect(upcoming.querySelector('[class*="taskDotUpcoming"]')).toBeInTheDocument();
    fireEvent.click(delayed);
    expect(delayed).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Detalle seleccionado: task Ejecución atrasada')).toBeInTheDocument();
    fireEvent.click(approved);
    expect(screen.getByText('Detalle seleccionado: task Diseño aprobado')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar detalle' }));
    expect(screen.queryByText(/Detalle seleccionado:/)).not.toBeInTheDocument();
    expect(screen.getByText('Tareas operativas visibles')).toBeInTheDocument();
    expect(screen.queryByText('Opciones de cronograma · rango de fechas')).not.toBeInTheDocument();
  });

  it('agrupa en una sola fila los checks con la misma fecha y despliega cada tarea', () => {
    const grouped: ProjectPhaseRoadmap = {
      ...roadmap,
      phases: [{
        ...roadmap.phases[0]!,
        taskItems: [
          { id: 'task-01', label: 'Diseño aprobado', date: '2026-11-06',
            state: 'done', scope: 'diseno' },
          { id: 'task-02', label: 'Ejecución atrasada', date: '2026-11-06',
            state: 'delayed', scope: 'qa' },
          { id: 'task-03', label: 'Próxima validación', date: '2026-11-13',
            state: 'upcoming', scope: 'qa' },
        ],
      }],
    };
    const { container } = render(<PhaseRoadmap phaseRoadmap={grouped} operationalView
      renderSelectionDetail={(_phase, selection) =>
        <p>Detalle seleccionado: {selection.kind} {'label' in selection ? selection.label : ''}</p>}
    />);
    expect(screen.getAllByText('Tareas')).toHaveLength(1);
    // Solo existe una fila de marcadores de tareas, además de la fila Entregas.
    expect(container.querySelectorAll('[class*="operationalMarkerTrack"]')).toHaveLength(2);
    const group = screen.getByRole('button', { name: 'Ver 2 tareas del 6 Nov' });
    expect(group.querySelector('[class*="taskDotDelayed"]')).toBeInTheDocument();
    expect(within(group).getByText('2')).toBeInTheDocument();
    expect(screen.getByRole('button', {
      name: 'Ver tarea Próxima validación: Próxima',
    }).closest('[class*="operationalLine"]'))
      .toBe(group.closest('[class*="operationalLine"]'));

    fireEvent.click(group);
    const menu = screen.getByRole('menu');
    expect(within(menu).getAllByRole('menuitem')).toHaveLength(2);
    fireEvent.click(within(menu).getByRole('menuitem', { name: /Diseño aprobado/ }));
    expect(screen.getByText('Detalle seleccionado: task Diseño aprobado')).toBeInTheDocument();
    fireEvent.click(group);
    fireEvent.click(within(screen.getByRole('menu')).getByRole('menuitem', {
      name: /Ejecución atrasada/,
    }));
    expect(screen.getByText('Detalle seleccionado: task Ejecución atrasada'))
      .toBeInTheDocument();
    // Ampliar la escala no desagrupa ni duplica filas: mantiene el mismo marcador.
    fireEvent.change(screen.getByRole('slider'), { target: { value: '80' } });
    expect(screen.getByRole('button', { name: 'Ver 2 tareas del 6 Nov' })).toBeInTheDocument();
    expect(screen.getAllByText('Tareas')).toHaveLength(1);
  });

  it('zoom semanas a días anima el mismo eje de las barras y tareas, sin recargar la página', () => {
    const { container } = render(<PhaseRoadmap phaseRoadmap={roadmap} operationalView />);
    const slider = screen.getByRole('slider', { name: /Zoom del cronograma de Desarrollo Backend/ });
    const canvas = container.querySelector('[data-zoom]');
    expect(canvas).toHaveAttribute('data-zoom', '0');
    expect(canvas).toHaveStyle({ width: '100%' });
    expect(screen.getByRole('button', { name: 'Alejar cronograma de Desarrollo Backend' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Acercar cronograma de Desarrollo Backend' }));
    expect((slider as HTMLInputElement).value).toBe('20');
    expect(canvas).toHaveStyle({ width: '160%' });
    fireEvent.change(slider, { target: { value: '100' } });
    expect(canvas).toHaveAttribute('data-zoom', '100');
    expect(canvas).toHaveStyle({ width: '400%' });
    expect(container.querySelectorAll('[class*="operationalDayGridLine"]').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Acercar cronograma de Desarrollo Backend' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Ver tarea Ejecución atrasada: Atrasada' }))
      .toBeInTheDocument();
    fireEvent.change(slider, { target: { value: '0' } });
    expect(canvas).toHaveStyle({ width: '100%' });
    expect(screen.getByRole('button', { name: 'Cierre planificado Bloque QA' })).toBeInTheDocument();
  });

  it('mantiene opacas y por encima de barras las etiquetas sticky al acercar el zoom a días', () => {
    const { container } = render(<PhaseRoadmap phaseRoadmap={roadmap} operationalView
      renderSelectionDetail={(_phase, selection) =>
        <p>Seleccionado: {selection.kind}</p>}
    />);
    fireEvent.change(screen.getByRole('slider', { name: /Zoom del cronograma de Desarrollo Backend/ }),
      { target: { value: '100' } });
    expect(container.querySelector('[data-zoom="100"]')).toHaveStyle({ width: '400%' });
    const label = screen.getByRole('button', { name: 'Ver detalle del bloque Bloque QA' });
    expect(label).toHaveClass(styles.operationalBlockLabel!);

    // JSDOM no aplica de manera fiable los CSS Modules a getComputedStyle.
    // Verificamos que el componente usa la clase real y que las reglas
    // CSS publicadas protegen la etiqueta delante de las barras.
    const stickyRule = roadmapCssSource.match(
      /\.operationalStickyLabel,\s*\.operationalBlockLabel\s*\{([^}]+)\}/,
    )?.[1] ?? '';
    expect(stickyRule).toMatch(/\bposition:\s*sticky\s*;/);
    expect(stickyRule).toMatch(/\bleft:\s*0\s*;/);
    expect(stickyRule).toMatch(/\bbackground:\s*#fff\s*;/);
    const zIndex = Number(stickyRule.match(/\bz-index:\s*(\d+)/)?.[1]);
    // Los marcadores de cierre tienen z-index 3: la etiqueta debe cubrirlos.
    expect(zIndex).toBeGreaterThan(3);

    // Esta regla individual no debe volver a transparentar el fondo común.
    const blockLabelRule = roadmapCssSource.match(/\.operationalBlockLabel\s*\{([^}]+)\}/)?.[1] ?? '';
    expect(blockLabelRule).toMatch(/\bbackground:\s*#fff\s*;/);
    expect(screen.getByRole('button', { name: 'Abrir bloque Bloque QA' })).toBeInTheDocument();
    fireEvent.click(label);
    expect(screen.getByText('Seleccionado: segment')).toBeInTheDocument();
  });

  it('cada fase conserva un zoom independiente, sin recalcular fases vecinas', () => {
    const twoPhases: ProjectPhaseRoadmap = {
      ...roadmap,
      phases: [
        ...roadmap.phases,
        {
          ...roadmap.phases[0]!,
          id: 'phase-3',
          badge: 'FASE 3',
          name: 'Pruebas finales',
          tasks: [{ id: 'segment-3', role: 'qa', scope: 'qa', label: 'Pruebas QA',
            startDate: '2026-11-07', endDate: '2026-11-25' }],
          taskItems: [],
          deliveries: [],
        },
      ],
    };
    render(<PhaseRoadmap phaseRoadmap={twoPhases} operationalView />);
    const design = screen.getByRole('region', { name: 'FASE 2: Desarrollo Backend' });
    const qa = screen.getByRole('region', { name: 'FASE 3: Pruebas finales' });
    fireEvent.change(within(design).getByRole('slider'), { target: { value: '80' } });
    expect(design.querySelector('[data-zoom="80"]')).toHaveStyle({ width: '340%' });
    expect(qa.querySelector('[data-zoom="0"]')).toHaveStyle({ width: '100%' });
    expect(within(qa).getByRole('button', { name: 'Abrir bloque Pruebas QA' })).toBeInTheDocument();
  });

  it('no dibuja falsos checks ni zoom cuando la fase aún no tiene fechas', () => {
    const noDates: ProjectPhaseRoadmap = {
      ...roadmap,
      phases: [{
        ...roadmap.phases[0]!,
        tasks: [],
        deliveries: [],
        taskItems: [],
      }],
    };
    render(<PhaseRoadmap phaseRoadmap={noDates} operationalView
      operationalRows={() => [{ id: 'missing', role: 'qa', label: 'QA sin fecha', hours: 40 }]} />);
    expect(screen.queryByRole('slider', { name: /Zoom del cronograma/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir bloque QA sin fecha' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ver tarea QA sin fecha/ })).not.toBeInTheDocument();
  });
});

describe('Cabecera del Roadmap operativo · fidelidad HTML v5.02', () => {
  it('muestra los tres contadores, explicación, leyenda exacta y HH reales de preventa', () => {
    const { container } = render(<PhaseRoadmap phaseRoadmap={{ ...phaseRoadmap, phaseCount: 2 }}
      operationalView operationalBlockCount={6} operationalTaskCount={19}
      operationalPresaleHours={18} toolbarActions={<button type="button">Planificar</button>} />);
    const counters = container.querySelector('[class*="summaryChips"]');
    expect(counters).toHaveTextContent('2 fases planificadas');
    expect(counters).toHaveTextContent('6 bloques de trabajo');
    expect(counters).toHaveTextContent('19 tareas');
    expect(screen.getByRole('button', { name: 'Planificar' })).toBeInTheDocument();
    expect(screen.getByText('Bloque de trabajo:').parentElement).toHaveTextContent(
      'Cada bloque cierra con una sola entrega; si se necesita otra entrega, se crea otro bloque.',
    );
    expect(screen.getByText('Avance del bloque')).toBeInTheDocument();
    expect(screen.getByText('Entrega planificada')).toBeInTheDocument();
    expect(screen.getByText('Entregada')).toBeInTheDocument();
    expect(screen.getByText('Entrega vencida')).toBeInTheDocument();
    expect(screen.getByText('Hoy')).toBeInTheDocument();
    const phase0 = screen.getByRole('region', { name: 'Fase 0 · Prospecto y levantamiento' });
    expect(phase0).toHaveTextContent('18 HH consumidas');
    expect(phase0).toHaveTextContent('Solo lectura');
    expect(phase0.querySelectorAll('input, button, select, textarea')).toHaveLength(0);
    expect(screen.queryByText('Entrega comprometida')).not.toBeInTheDocument();
    expect(screen.queryByText('Entrega realizada')).not.toBeInTheDocument();
  });

  it('no muestra guía ni preventa en el portal cliente y conserva su leyenda original', () => {
    render(<PhaseRoadmap phaseRoadmap={phaseRoadmap} operationalPresaleHours={18} />);
    expect(screen.queryByText('Bloque de trabajo:')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Fase 0 · Prospecto y levantamiento' })).not.toBeInTheDocument();
    expect(screen.getByText('Entrega comprometida')).toBeInTheDocument();
  });

  it('muestra Fase 0 con cero HH sin generar bloques ni tareas operativas', () => {
    render(<PhaseRoadmap phaseRoadmap={phaseRoadmap} operationalView operationalPresaleHours={0} />);
    const phase0 = screen.getByRole('region', { name: 'Fase 0 · Prospecto y levantamiento' });
    expect(phase0).toHaveTextContent('0 HH consumidas');
    expect(phase0.querySelectorAll('input, button, select, textarea')).toHaveLength(0);
  });
});
