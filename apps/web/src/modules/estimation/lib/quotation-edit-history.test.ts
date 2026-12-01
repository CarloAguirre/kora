import { describe, expect, it } from 'vitest';
import { quotationDraftDataSchema, type QuotationDraftData } from '@kora/contracts';
import {
  QUOTATION_HISTORY_LIMIT, initialQuotationEditHistory,
  quotationEditHistoryReducer, restoreQuotationTeamFromHistory,
  restoreQuotationWorkforceFromHistory,
  type QuotationEditHistory, type QuotationHistoryAction,
} from './quotation-edit-history';

type Form = {
  name: string;
  rate: number;
  draft: {
    teams: { teamId: string; collaborators: number; duration: number }[];
    phases: { name: string; startWeek: number; durationWeeks: number; hours: number }[];
    hh: number[];
    settings: { code: string; week: number }[];
  };
};
const initial: Form = {
  name: 'Cotización IA', rate: 0.6,
  draft: {
    teams: [{ teamId: 'dev', collaborators: 3, duration: 6 }],
    phases: [{ name: 'Desarrollo', startWeek: 1, durationWeeks: 6, hours: 80 }],
    hh: [20, 60],
    settings: [{ code: 'T01', week: 1 }],
  },
};
const step = (state: QuotationEditHistory<Form>, action: QuotationHistoryAction<Form>) =>
  quotationEditHistoryReducer(state, action);
const seeded = () => step(initialQuotationEditHistory<Form>(), {
  type: 'reset', value: initial,
});

describe('I6 · historial local de cotizaciones, snapshots completos', () => {
  it('restaura el estado exacto tras quitar colaboradores y replanificar varias estructuras', () => {
    let state = seeded();
    const original = structuredClone(state.current);
    state = step(state, { type: 'apply', label: 'Reducir colaboradores', update: (current) => ({
      ...current,
      draft: {
        teams: [{ teamId: 'dev', collaborators: 2, duration: 10 }],
        phases: [{ name: 'Desarrollo', startWeek: 2, durationWeeks: 10, hours: 90 }],
        hh: [25, 65],
        settings: [{ code: 'T01', week: 2 }],
      },
    }) });
    expect(state.dirty).toBe(true);
    expect(state.past).toHaveLength(1);
    state = step(state, { type: 'undo' });
    expect(state.current).toEqual(original);
    expect(state.dirty).toBe(false);
    expect(state.restored).toBe(true);
    state = step(state, { type: 'redo' });
    expect(state.current?.draft.teams[0]?.collaborators).toBe(2);
    expect(state.current?.draft.settings).toEqual([{ code: 'T01', week: 2 }]);
    expect(state.current?.draft.hh).toEqual([25, 65]);
  });

  it('editar después de Deshacer invalida Rehacer y conserva todas las HH', () => {
    let state = seeded();
    state = step(state, { type: 'apply', label: 'A', update: (form) =>
      ({ ...form, draft: { ...form.draft, hh: [15, 65] } }) });
    state = step(state, { type: 'apply', label: 'B', update: (form) =>
      ({ ...form, rate: 0.7 }) });
    state = step(state, { type: 'undo' });
    expect(state.future).toHaveLength(1);
    state = step(state, { type: 'apply', label: 'C', update: (form) =>
      ({ ...form, name: 'Nueva cotización' }) });
    expect(state.current?.draft.hh).toEqual([15, 65]);
    expect(state.current?.rate).toBe(0.6);
    expect(state.future).toHaveLength(0);
    expect(step(state, { type: 'redo' })).toBe(state);
  });

  it('agrupar pulsaciones del mismo campo genera una sola acción; blur inicia otro paso', () => {
    let state = seeded();
    for (const name of ['C', 'Co', 'Cot', 'Cotización final']) {
      state = step(state, { type: 'apply', label: 'Renombrar', group: 'name',
        update: (form) => ({ ...form, name }) });
    }
    expect(state.past).toHaveLength(1);
    expect(state.current?.name).toBe('Cotización final');
    state = step(state, { type: 'end-group' });
    state = step(state, { type: 'apply', label: 'Renombrar', group: 'name',
      update: (form) => ({ ...form, name: 'Cotización definitiva' }) });
    expect(state.past).toHaveLength(2);
    state = step(state, { type: 'undo' });
    expect(state.current?.name).toBe('Cotización final');
    state = step(state, { type: 'undo' });
    expect(state.current).toEqual(initial);
  });

  it('no crea paso para una edición sin cambios reales, incluido un objeto nuevo equivalente', () => {
    const state = seeded();
    const noOp = step(state, { type: 'apply', label: 'Sin cambio',
      update: (form) => ({ ...form, draft: { ...form.draft } }) });
    expect(noOp).toBe(state);
    expect(noOp.dirty).toBe(false);
  });

  it('Deshacer muestra incluso un estado transitoriamente inválido, pero no lo guarda', () => {
    let state = seeded();
    state = step(state, { type: 'apply', label: 'Estado inválido local',
      update: (form) => ({ ...form, draft: { ...form.draft,
        phases: [{ ...form.draft.phases[0]!, durationWeeks: -2 }] } }) });
    state = step(state, { type: 'apply', label: 'Corregir',
      update: (form) => ({ ...form, draft: { ...form.draft,
        phases: [{ ...form.draft.phases[0]!, durationWeeks: 4 }] } }) });
    state = step(state, { type: 'undo' });
    expect(state.current?.draft.phases[0]?.durationWeeks).toBe(-2);
    expect(state.restored).toBe(true);
    // El reducer no llama al servidor ni intenta el traspaso/validación.
    expect(state.dirty).toBe(true);
  });

  it('guardar, descartar o cambiar revisión restablece línea base e historial', () => {
    let state = seeded();
    state = step(state, { type: 'apply', label: 'Editar', update: (f) =>
      ({ ...f, rate: 0.8 }) });
    const saved = step(state, { type: 'reset', value: state.current });
    expect(saved.past).toHaveLength(0);
    expect(saved.future).toHaveLength(0);
    expect(saved.dirty).toBe(false);
    expect(saved.current?.rate).toBe(0.8);
    const nextVersion = step(saved, { type: 'reset', value: {
      ...initial, name: 'Versión 2',
    } });
    expect(nextVersion.current?.name).toBe('Versión 2');
    expect(nextVersion.past).toHaveLength(0);
    expect(nextVersion.restored).toBe(false);
  });

  it('limita el historial a 40 operaciones y no crece sin límite', () => {
    let state = seeded();
    for (let i = 0; i < QUOTATION_HISTORY_LIMIT + 15; i++) {
      state = step(state, { type: 'apply', label: 'Cambio ' + i,
        update: (f) => ({ ...f, rate: i + 2 }) });
    }
    expect(state.past).toHaveLength(QUOTATION_HISTORY_LIMIT);
    for (let i = 0; i < QUOTATION_HISTORY_LIMIT + 5; i++) {
      state = step(state, { type: 'undo' });
    }
    expect(state.past).toHaveLength(0);
    expect(state.future).toHaveLength(QUOTATION_HISTORY_LIMIT);
  });
});

const dev = '0777e456-fd76-445e-83f1-afc25061c101';
const qa = '0777e456-fd76-445e-83f1-afc25061c102';
const team = (teamId: string, collaborators: number, duration: number) => ({
  teamId, collaborators, duration, unit: 'week' as const,
  hoursPerWeek: 40, dedicationPercent: 100,
});
const manual = (): QuotationDraftData => quotationDraftDataSchema.parse({
  mode: 'phases', teams: [team(dev, 2, 6), team(qa, 3, 4)],
  phases: [{ name: 'Implementación', startWeek: 1, durationWeeks: 6,
    teamHours: [{ teamId: dev, hours: 80 }, { teamId: qa, hours: 32 }] }],
  costs: [], paymentPlan: [], assumptions: [], exclusions: [],
  sourceRefs: [], answers: {}, analysis: null, aiPoc: null,
});

describe('I6 · recuperar un equipo quitado', () => {
  it('reincorporar el equipo restaura dotación y HH de las fases anteriores', () => {
    const previous = manual();
    const removed: QuotationDraftData = {
      ...previous,
      teams: [previous.teams[0]!],
      phases: previous.phases.map((phase) => ({
        ...phase, teamHours: phase.teamHours.filter((row) => row.teamId !== qa),
      })),
    };
    const recovered = restoreQuotationTeamFromHistory(removed, [previous], qa);
    expect(recovered?.recoveredHours).toBe(true);
    expect(recovered?.draft.teams).toEqual(previous.teams);
    expect(recovered?.draft.phases).toEqual(previous.phases);
    expect(previous.teams[1]?.collaborators).toBe(3);
  });

  it('no pisa HH editadas después de eliminar; recupera solo configuración del equipo', () => {
    const previous = manual();
    const current: QuotationDraftData = {
      ...previous, teams: [previous.teams[0]!],
      phases: [{ ...previous.phases[0]!, teamHours: [{ teamId: dev, hours: 90 }] }],
    };
    const recovered = restoreQuotationTeamFromHistory(current, [previous], qa);
    expect(recovered?.recoveredHours).toBe(false);
    expect(recovered?.draft.teams[1]?.collaborators).toBe(3);
    expect(recovered?.draft.phases[0]?.teamHours).toEqual([{ teamId: dev, hours: 90 }]);
  });

  it('evita recuperar HH antiguas si otro equipo cambió su capacidad desde la eliminación', () => {
    const previous = manual();
    const current: QuotationDraftData = {
      ...previous,
      teams: [{ ...previous.teams[0]!, collaborators: 1 }],
      phases: previous.phases.map((phase) => ({
        ...phase, teamHours: phase.teamHours.filter((row) => row.teamId !== qa),
      })),
    };
    const recovered = restoreQuotationTeamFromHistory(current, [previous], qa);
    expect(recovered?.recoveredHours).toBe(false);
    expect(recovered?.draft.teams[0]?.collaborators).toBe(1);
    expect(recovered?.draft.teams[1]?.collaborators).toBe(3);
    expect(recovered?.draft.phases[0]?.teamHours).toEqual([{ teamId: dev, hours: 80 }]);
  });

  it('no inventa una dotación sin historial y no duplica equipos existentes', () => {
    const baseline = manual();
    expect(restoreQuotationTeamFromHistory(baseline, [baseline], qa)).toBeNull();
    expect(restoreQuotationTeamFromHistory({ ...baseline, teams: [] }, [], qa)).toBeNull();
  });
});

const workforce = (): QuotationDraftData => ({
  ...manual(),
  teams: [team(dev, 3, 4), team(qa, 1, 2)],
  phases: [{ name: 'T01 · Implementación', startWeek: 1, durationWeeks: 4,
    teamHours: [{ teamId: dev, hours: 100 }, { teamId: qa, hours: 20 }] }],
  aiPoc: { edt: { stages: [
    { code: 'T01', name: 'Implementación', startWeek: 1, durationWeeks: 4,
      totalHours: 120 },
    { code: 'TL-GOV', name: 'Supervisión', startWeek: 1, durationWeeks: 4,
      totalHours: 20 },
  ] } } as QuotationDraftData['aiPoc'],
  edtStageSettings: [{
    stageCode: 'T01', name: 'Implementación', startWeek: 1, durationWeeks: 4,
  }],
  edtHourAdjustments: [
    { wbs: 'T01.01', role: 'Desarrollo', hours: 100 },
    { wbs: 'TL-GOV.01', role: 'Líder', hours: 20 },
  ],
});

describe('I6 · volver a sumar colaboradores restaura el EDT completo', () => {
  it('reconoce el regreso de 3 a 2 y de vuelta a 3 sin recalcular las HH TL-GOV', () => {
    const original = workforce();
    const fewer: QuotationDraftData = {
      ...original,
      teams: [team(dev, 2, 9), team(qa, 1, 4)],
      phases: [{ ...original.phases[0]!, startWeek: 2, durationWeeks: 9,
        teamHours: [{ teamId: dev, hours: 100 }, { teamId: qa, hours: 35 }] }],
      edtStageSettings: [{
        stageCode: 'T01', name: 'Implementación', startWeek: 2, durationWeeks: 9,
      }],
      edtHourAdjustments: [
        { wbs: 'T01.01', role: 'Desarrollo', hours: 100 },
        { wbs: 'TL-GOV.01', role: 'Líder', hours: 45 },
      ],
    };
    expect(restoreQuotationWorkforceFromHistory(
      fewer, [original], dev, 3)).toEqual(original);
    expect(original.edtHourAdjustments?.[1]?.hours).toBe(20);
  });

  it('rechaza recuperación automática si se editaron HH de otra tarea o detalles de negocio', () => {
    const original = workforce();
    const fewer = { ...original, teams: [team(dev, 2, 9), team(qa, 1, 4)] };
    const differentHours = { ...fewer, edtHourAdjustments: [
      { wbs: 'T01.01', role: 'Desarrollo', hours: 102 },
      { wbs: 'TL-GOV.01', role: 'Líder', hours: 45 },
    ] };
    expect(restoreQuotationWorkforceFromHistory(
      differentHours, [original], dev, 3)).toBeNull();
    expect(restoreQuotationWorkforceFromHistory({
      ...fewer, edtTaskDescriptions: [{
        wbs: 'T01.01', role: 'Desarrollo', description: 'Nuevo alcance',
      }],
    }, [original], dev, 3)).toBeNull();
  });

  it('no repone un plan previo si se renombró manualmente una fase', () => {
    const original = workforce();
    const renamed: QuotationDraftData = {
      ...original, teams: [team(dev, 2, 9), team(qa, 1, 4)],
      edtStageSettings: [{ stageCode: 'T01',
        name: 'Integración revisada', startWeek: 1, durationWeeks: 9 }],
    };
    expect(restoreQuotationWorkforceFromHistory(
      renamed, [original], dev, 3)).toBeNull();
  });
});
