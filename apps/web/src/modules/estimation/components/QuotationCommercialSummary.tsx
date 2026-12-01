import type { ReactNode } from 'react';
import { effectiveQuotationEdt, quotationEdtAssignments, type QuotationDraftData, type QuotationVersion } from '@kora/contracts';
import { Card } from '@/shared/components/ui/Card';
import { quotationTeamColor } from './quotation-team-colors';
import { QuotationHelpLabel } from './QuotationHelpTooltip';
import styles from './QuotationCommercialSummary.module.css';

type TeamHours = { teamId: string; name: string; hours: number; color: string };
const fmt = (value: number) => value.toLocaleString('es-CL', { maximumFractionDigits: 2 });
const fmtMoney = (value: number) => value.toLocaleString('es-CL', { maximumFractionDigits: 4 });
const round = (n: number, places: number) =>
  Math.round((n + Number.EPSILON) * 10 ** places) / 10 ** places;

/** Vista previa del mismo cálculo de quotation-math.ts; el servidor es autoritativo al guardar. */
function preview(draft: QuotationDraftData, rate: number | null, tax: 'iva19' | 'igv18' | 'exempt', historicalFallback = 0) {
  const active = new Set(draft.teams.map((row) => row.teamId));
  const byTeam = draft.teams.map((team) => ({
    teamId: team.teamId,
    hours: draft.mode === 'team'
      ? team.collaborators * (team.unit === 'day' ? team.duration / 5 : team.duration) *
        team.hoursPerWeek * team.dedicationPercent / 100
      : draft.phases.reduce((sum, phase) =>
        sum + phase.teamHours.filter((row) => row.teamId === team.teamId && active.has(row.teamId))
          .reduce((acc, row) => acc + row.hours, 0), 0),
  }));
  const totalHours = round(byTeam.reduce((sum, row) => sum + row.hours, 0), 2);
  const historicalHours = round(draft.phaseZeroBillableHours ?? historicalFallback, 2);
  const billableHours = round(totalHours + historicalHours, 2);
  if (rate === null) return { totalHours, billableHours, historicalHours, netAmount: null, totalAmount: null, byTeam };
  const once = draft.costs.filter((row) => row.recurrence === 'once')
    .reduce((sum, row) => sum + row.amount, 0);
  const netAmount = round(billableHours * rate + once, 4);
  return {
    totalHours, billableHours, historicalHours,
    netAmount,
    totalAmount: round(netAmount * (tax === 'iva19' ? 1.19 : tax === 'igv18' ? 1.18 : 1), 4),
    byTeam,
  };
}
function durationLabel(draft: QuotationDraftData) {
  if (draft.mode === 'phases') {
    if (draft.phases.length === 0) return 'Sin fases definidas';
    const lastWeek = Math.max(...draft.phases.map((p) => p.startWeek + p.durationWeeks - 1));
    return lastWeek + ' semanas · ' + draft.phases.length + ' fase' + (draft.phases.length === 1 ? '' : 's');
  }
  if (draft.teams.length === 0) return 'Sin equipos definidos';
  const weeks = Math.max(...draft.teams.map((t) => t.unit === 'day' ? t.duration / 5 : t.duration));
  return fmt(weeks) + ' semanas · por equipo';
}

export function QuotationCommercialSummary({
  version, draft, hourlyRate, currency, tax, teamNames, historicalHours = 0,
  historicalSyncPending = false, dirty, actions,
}: {
  version: QuotationVersion | null;
  draft: QuotationDraftData | null;
  hourlyRate: number | null;
  currency: 'UF' | 'CLP' | 'USD';
  tax: 'iva19' | 'igv18' | 'exempt';
  teamNames: ReadonlyMap<string, string>;
  /** Valor de lectura para versiones antiguas sin foto histórica persistida. */
  historicalHours?: number;
  /** Consumo aprobado más reciente, aún pendiente de guardar en esta revisión. */
  historicalSyncPending?: boolean;
  editable: boolean;
  dirty: boolean;
  saving: boolean;
  onSave: () => void;
  actions?: ReactNode;
}) {
  if (!version || !draft) return <Card><h2>Resumen comercial</h2><p>Selecciona una versión.</p></Card>;
  const numbers = preview(draft, hourlyRate, tax, historicalHours);
  const edt = draft.aiPoc?.edt ? effectiveQuotationEdt(draft) : null;
  const referenceOnly = Boolean(edt && (draft.mode !== 'phases' || draft.phases.length === 0));
  const futureHoursShown = referenceOnly && edt ? edt.totalHours : numbers.totalHours;
  const hoursShown = round(futureHoursShown + numbers.historicalHours, 2);
  const commercialRows: TeamHours[] = numbers.byTeam.filter((row) => row.hours > 0)
    .map((row) => {
      const name = teamNames.get(row.teamId) ?? 'Equipo no disponible';
      return { ...row, name, color: quotationTeamColor(name) };
    });
  const referenceGroupHours = new Map<string, number>();
  if (edt) {
    for (const row of quotationEdtAssignments(draft)) {
      referenceGroupHours.set(row.teamKey, round(
        (referenceGroupHours.get(row.teamKey) ?? 0) + row.hours, 2));
    }
  }
  const pendingProfileCount = [...referenceGroupHours.keys()]
    .filter((key) => key.startsWith('profile:')).length;
  const referenceRows: TeamHours[] = [...referenceGroupHours].map(([teamKey, hours]) => {
    const pending = teamKey.startsWith('profile:');
    const name = pending ? 'Sin equipo Kora · ' + teamKey.slice(8) :
      teamNames.get(teamKey) ?? 'Equipo no disponible';
    return { teamId: teamKey, name, hours,
      color: pending ? '#a0a9b8' : quotationTeamColor(name) };
  }).filter((row) => row.hours > 0);
  const rows = referenceOnly ? referenceRows : commercialRows;
  const duration = referenceOnly && edt
    ? edt.schemaVersion === 'kora.quotation.reference-edt.v2'
      ? Math.max(1, ...(edt.stages ?? []).map((p) => p.startWeek + p.durationWeeks - 1)) +
        ' semanas · ' + (edt.stages?.length ?? 0) + ' fases'
      : edt.modules.length + ' módulos'
    : durationLabel(draft);
  const recurringMonthly = draft.costs.filter((cost) => cost.recurrence === 'monthly')
    .reduce((sum, cost) => sum + cost.amount, 0);
  const recurringYearly = draft.costs.filter((cost) => cost.recurrence === 'annual')
    .reduce((sum, cost) => sum + cost.amount, 0);
  const displayAmount = (amount: number | null) =>
    amount === null ? '—' : fmtMoney(amount) + ' ' + currency;

  return (
    <Card>
      <section className={styles.summary} aria-label="Resumen comercial de cotización">
        <div className={styles.topLine}>
          <QuotationHelpLabel topic="summaryHours">Horas totales del proyecto</QuotationHelpLabel>
          {dirty && <span className={styles.unsaved}>Sin guardar</span>}
        </div>
        <div className={styles.bigNumber}>{fmt(hoursShown)}<small> hh</small></div>
        {historicalSyncPending && <p role="status" className={styles.warning}>
          Se actualizaron las HH aprobadas de levantamiento (Fase 0).
          Guarda esta versión para consolidar su nuevo valor comercial.
        </p>}
        {numbers.historicalHours > 0 && (
          <div className={styles.billableBreakdown} aria-label="Desglose de HH cobrables">
            <div><QuotationHelpLabel topic="phaseZero">Fase 0 · Levantamiento ya consumido</QuotationHelpLabel><strong>{fmt(numbers.historicalHours)} HH</strong></div>
            <div><QuotationHelpLabel topic="teamHours">Fases futuras · Trabajo estimado</QuotationHelpLabel><strong>{fmt(futureHoursShown)} HH</strong></div>
            <small>Las HH de Fase 0 se cobran una sola vez y no se vuelven a planificar.</small>
          </div>
        )}
        <p className={styles.duration}>{duration}</p>
        <div className={styles.money}>
          <div><QuotationHelpLabel topic="net">Neto</QuotationHelpLabel>
            <strong>{displayAmount(referenceOnly ? null : numbers.netAmount)}</strong></div>
          <div><QuotationHelpLabel topic="taxes">{tax === 'exempt' ? 'Total exento' :
            tax === 'iva19' ? 'Total con IVA' : 'Total con IGV'}</QuotationHelpLabel>
            <strong>{displayAmount(referenceOnly ? null : numbers.totalAmount)}</strong></div>
        </div>
        {recurringMonthly > 0 && <p className={styles.recurring}>
          Recurrentes: + {fmtMoney(recurringMonthly)} {currency} / mes
        </p>}
        {recurringYearly > 0 && <p className={styles.recurring}>
          Recurrentes: + {fmtMoney(recurringYearly)} {currency} / año
        </p>}
        {referenceOnly && pendingProfileCount > 0 && (
          <p className={styles.warning}>
            {pendingProfileCount} perfil(es) IA aún sin equipo Kora.
            Las HH son referenciales; falta asignarlas a equipos reales.
          </p>
        )}
        <div className={styles.distribution}
          aria-label={referenceOnly ? 'Distribución referencial de HH, con perfiles pendientes' :
            'Distribución de horas por equipo'}>
          {rows.map((row) =>
            <span key={row.teamId}
              style={{ width: (row.hours / Math.max(1, hoursShown) * 100) + '%',
                background: row.color }}
              title={row.name + ': ' + fmt(row.hours) + ' hh'} />
          )}
          {numbers.historicalHours > 0 && <span
            style={{ width: (numbers.historicalHours / Math.max(1, hoursShown) * 100) + '%',
              background: '#94a3b8' }}
            title={'Fase 0 · Levantamiento: ' + fmt(numbers.historicalHours) + ' hh'} />}
          {rows.length === 0 && numbers.historicalHours === 0 && <span className={styles.emptyBar} />}
        </div>
        <div className={styles.legend}>
          {rows.length > 0 ? rows.map((row) => (
            <div key={row.teamId} className={styles.legendRow}>
              <span className={styles.name}><span className={styles.dot} style={{ background: row.color }} />{row.name}</span>
              <strong>{fmt(row.hours)} hh</strong>
            </div>
          )) : numbers.historicalHours === 0 ? <p>Sin HH distribuidas.</p> : null}
          {numbers.historicalHours > 0 && <div className={styles.legendRow}>
            <span className={styles.name}><span className={styles.dot}
              style={{ background: '#94a3b8' }}/>Fase 0 · Levantamiento</span>
            <strong>{fmt(numbers.historicalHours)} hh</strong>
          </div>}
        </div>
        {actions}
      </section>
    </Card>
  );
}
