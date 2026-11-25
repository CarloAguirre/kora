import { useEffect, useState } from 'react';
import type { ProjectModule } from '@kora/contracts';
import { Modal } from '@/shared/components/ui/Modal';
import { Button } from '@/shared/components/ui/Button';
import { TextField } from '@/shared/components/ui/TextField';
import { proposePhaseHoursDistribution, type PhaseHoursDistribution } from '../lib/distribute-phase-hours';
import styles from './DistributePhaseHoursModal.module.css';

export interface PhaseHoursAssignment {
  readonly segmentId: string;
  readonly estimatedHours: number;
}

interface DistributePhaseHoursModalProps {
  readonly open: boolean;
  /** Fase a repartir; `null` mientras el modal está cerrado. */
  readonly module: ProjectModule | null;
  readonly submitting?: boolean;
  readonly onCancel: () => void;
  readonly onConfirm: (assignments: readonly PhaseHoursAssignment[]) => void;
}

const hoursLabel = (value: number) => value.toLocaleString('es-CL', { maximumFractionDigits: 2 });
const dayMonth = (iso: string) => iso.slice(8, 10) + '-' + iso.slice(5, 7);

/**
 * Reparto de las HH de una fase entre sus bloques sin HH. Kora propone según
 * la duración de cada bloque, pero el líder revisa, ajusta y confirma: nada se
 * asigna de forma automática. Al guardar, las HH quedan en cada bloque y desde
 * ahí se calcula el avance real vs. plan.
 */
export function DistributePhaseHoursModal({
  open, module, submitting, onCancel, onConfirm,
}: DistributePhaseHoursModalProps) {
  // Propuesta congelada al abrir: guardar cada bloque refresca el proyecto, y
  // eso no debe reordenar la tabla ni pisar lo que el líder ajustó.
  const [distribution, setDistribution] = useState<PhaseHoursDistribution | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [showErrors, setShowErrors] = useState(false);

  useEffect(() => {
    if (!open || !module) return;
    const proposal = proposePhaseHoursDistribution(module);
    setDistribution(proposal);
    setDrafts(Object.fromEntries(proposal.allocations.map((item) =>
      [item.segmentId, item.proposedHours > 0 ? String(item.proposedHours) : ''])));
    setShowErrors(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!distribution) return null;

  const parsed = distribution.allocations.map((item) => {
    const value = Number((drafts[item.segmentId] ?? '').replace(',', '.'));
    return { item, value: Number.isFinite(value) && value > 0 ? value : null };
  });
  const total = parsed.reduce((sum, row) => sum + (row.value ?? 0), 0);
  const invalid = parsed.some((row) => row.value == null);
  const difference = Math.round((total - distribution.availableHours) * 100) / 100;

  const submit = () => {
    if (invalid) {
      setShowErrors(true);
      return;
    }
    onConfirm(parsed.map((row) => ({ segmentId: row.item.segmentId, estimatedHours: row.value! })));
  };

  return (
    <Modal
      open={open}
      title="Repartir HH de la fase entre bloques"
      eyebrow={module?.name}
      onClose={onCancel}
      dismissible={!submitting}
      wide
      footer={<>
        <Button variant="outline" onClick={onCancel} disabled={submitting}>Cancelar</Button>
        <Button onClick={submit} loading={submitting} loadingText="Guardando…">
          Asignar HH a {distribution.allocations.length === 1 ? 'el bloque' :
            'los ' + distribution.allocations.length + ' bloques'}
        </Button>
      </>}
    >
      <div className={styles.body}>
        <p className={styles.intro}>
          Kora propone repartir las HH de la fase según la duración (días calendario) de cada
          bloque. Revisa la propuesta y ajústala si algún bloque requiere más o menos esfuerzo.
          Al confirmar, las HH quedan guardadas en cada bloque y desde ahí se mide el avance
          real vs. plan del proyecto.
        </p>

        <dl className={styles.summary}>
          <div><dt>HH de la fase</dt><dd>{hoursLabel(distribution.phaseHours)}</dd></div>
          {distribution.assignedHours > 0 && <div>
            <dt>Ya en otros bloques</dt><dd>{hoursLabel(distribution.assignedHours)}</dd>
          </div>}
          <div><dt>Por repartir</dt><dd>{hoursLabel(distribution.availableHours)}</dd></div>
        </dl>

        <table className={styles.table}>
          <thead><tr>
            <th>Bloque</th>
            <th>Fechas</th>
            <th className={styles.numeric}>Días</th>
            <th className={styles.hoursColumn}>HH</th>
          </tr></thead>
          <tbody>{parsed.map(({ item, value }) => (
            <tr key={item.segmentId}>
              <td>
                <span className={styles.blockName}>{item.name}</span>
                <span className={styles.teamName}>{item.teamName}</span>
              </td>
              <td>{dayMonth(item.startDate)} → {dayMonth(item.endDate)}</td>
              <td className={styles.numeric}>{item.days}</td>
              <td className={styles.hoursColumn}>
                <TextField type="number" min="0.01" step="0.01" inputMode="decimal"
                  aria-label={'HH del bloque ' + item.name}
                  value={drafts[item.segmentId] ?? ''}
                  disabled={submitting}
                  errorText={showErrors && value == null ? 'Debe ser mayor a 0' : undefined}
                  onChange={(event) => setDrafts((current) => ({
                    ...current, [item.segmentId]: event.target.value,
                  }))} />
              </td>
            </tr>
          ))}</tbody>
          <tfoot><tr>
            <td colSpan={3}>Total a asignar</td>
            <td className={styles.hoursColumn}><b>{hoursLabel(total)} HH</b></td>
          </tr></tfoot>
        </table>

        {difference !== 0 && <p className={styles.notice} role="status">
          {difference > 0
            ? 'El total supera en ' + hoursLabel(difference) + ' HH lo disponible en la fase.'
            : 'Quedan ' + hoursLabel(-difference) + ' HH de la fase sin asignar a bloques.'}
          {' '}Puedes confirmar igual: el avance se mide sobre las HH de los bloques.
        </p>}
      </div>
    </Modal>
  );
}
