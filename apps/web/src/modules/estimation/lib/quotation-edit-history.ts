import type { QuotationDraftData } from '@kora/contracts';

/** Historial de la vista solamente. Guardar, descartar, cambiar de versión o
 * revisión limpia estos snapshots: nunca es una fuente de persistencia/permiso.
 */
export const QUOTATION_HISTORY_LIMIT = 40;
export type QuotationHistoryEntry<T> = { value: T; label: string };
export type QuotationEditHistory<T> = {
  current: T | null;
  baseline: T | null;
  past: QuotationHistoryEntry<T>[];
  future: QuotationHistoryEntry<T>[];
  group: string | null;
  dirty: boolean;
  restored: boolean;
};
export type QuotationHistoryAction<T> =
  | { type: 'reset'; value: T | null }
  | { type: 'apply'; update: (current: T) => T; label: string; group?: string }
  | { type: 'end-group' }
  | { type: 'undo' }
  | { type: 'redo' };

const clone = <T,>(value: T): T => structuredClone(value);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function initialQuotationEditHistory<T>(): QuotationEditHistory<T> {
  return { current: null, baseline: null, past: [], future: [],
    group: null, dirty: false, restored: false };
}

export function quotationEditHistoryReducer<T>(
  state: QuotationEditHistory<T>, action: QuotationHistoryAction<T>,
): QuotationEditHistory<T> {
  switch (action.type) {
    case 'reset':
      return {
        current: action.value === null ? null : clone(action.value),
        baseline: action.value === null ? null : clone(action.value),
        past: [], future: [], group: null, dirty: false, restored: false,
      };
    case 'end-group':
      return state.group === null ? state : { ...state, group: null };
    case 'apply': {
      if (!state.current) return state;
      const candidate = action.update(state.current);
      if (same(candidate, state.current)) return state;
      const grouped = Boolean(action.group && state.group === action.group &&
        state.past.length > 0);
      const past = grouped ? state.past : [
        ...state.past, { value: clone(state.current), label: action.label },
      ].slice(-QUOTATION_HISTORY_LIMIT);
      const current = clone(candidate);
      return {
        ...state, current, past, future: [], group: action.group ?? null,
        dirty: !same(current, state.baseline), restored: false,
      };
    }
    case 'undo': {
      if (!state.current || !state.past.length) return state;
      const previous = state.past[state.past.length - 1]!;
      const current = clone(previous.value);
      return { ...state, current, past: state.past.slice(0, -1),
        future: [{ value: clone(state.current), label: previous.label },
          ...state.future].slice(0, QUOTATION_HISTORY_LIMIT),
        group: null, dirty: !same(current, state.baseline), restored: true };
    }
    case 'redo': {
      if (!state.current || !state.future.length) return state;
      const following = state.future[0]!;
      const current = clone(following.value);
      return { ...state, current,
        past: [...state.past, { value: clone(state.current), label: following.label }]
          .slice(-QUOTATION_HISTORY_LIMIT),
        future: state.future.slice(1),
        group: null, dirty: !same(current, state.baseline), restored: true };
    }
  }
}

type Team = QuotationDraftData['teams'][number];
type Phase = QuotationDraftData['phases'][number];
const withoutTeamHours = (phase: Phase, teamId: string) =>
  phase.teamHours.filter((row) => row.teamId !== teamId);
const phaseIdentity = (phase: Phase) => JSON.stringify({
  name: phase.name, startWeek: phase.startWeek, durationWeeks: phase.durationWeeks,
});

/**
 * Reincorporar un equipo no debe reiniciarlo a 1 persona/40 HH cuando hay
 * un snapshot previo. Se recuperan colaboradores, jornada, dedicación y
 * duración; también las HH de cada fase solo si el resto de la planificación
 * sigue siendo idéntico a la que existía antes de quitar el equipo.
 *
 * No restaura el formulario completo: así no se borran cambios posteriores.
 * Para el estado exacto previo, la acción explícita Deshacer usa el snapshot.
 */
export function restoreQuotationTeamFromHistory(
  current: QuotationDraftData, previous: readonly QuotationDraftData[],
  teamId: string,
): { draft: QuotationDraftData; recoveredHours: boolean } | null {
  if (current.teams.some((team) => team.teamId === teamId)) return null;
  const source = [...previous].reverse().find((draft) =>
    draft.teams.some((team) => team.teamId === teamId));
  if (!source) return null;
  const found = source.teams.find((team): team is Team => team.teamId === teamId);
  if (!found) return null;
  const oldIndex = source.teams.findIndex((team) => team.teamId === teamId);
  const originalOtherIds = source.teams.filter((team) => team.teamId !== teamId)
    .map((team) => team.teamId);
  const currentOtherIds = current.teams.map((team) => team.teamId);
  const sameTeams = same(originalOtherIds, currentOtherIds);
  const teams = [...current.teams];
  if (sameTeams) teams.splice(oldIndex, 0, clone(found));
  else teams.push(clone(found));

  const recoveredHours = !current.aiPoc?.edt &&
    current.phases.length === source.phases.length &&
    current.phases.every((phase, index) =>
      phaseIdentity(phase) === phaseIdentity(source.phases[index]!) &&
      same(withoutTeamHours(phase, teamId),
        withoutTeamHours(source.phases[index]!, teamId)));
  const phases = recoveredHours ? current.phases.map((phase, i) => ({
    ...phase, teamHours: clone(source.phases[i]!.teamHours),
  })) : current.phases;

  return { draft: { ...current, teams, phases }, recoveredHours };
}
