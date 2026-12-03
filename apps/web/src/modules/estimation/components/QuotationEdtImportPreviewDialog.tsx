import { Button } from '@/shared/components/ui/Button';
import { Modal } from '@/shared/components/ui/Modal';
import type { QuotationEdtImportPreview } from '../lib/quotation-edt-roundtrip-import';
import styles from './QuotationEdtImportPreviewDialog.module.css';

const labels: Record<QuotationEdtImportPreview['changes'][number]['kind'], string> = {
  hours: 'HH',
  name: 'Actividad',
  description: 'Descripción',
  team: 'Equipo',
  remove: 'Excluir actividad',
};

export function QuotationEdtImportPreviewDialog({
  preview, applying, onCancel, onApply,
}: {
  preview: QuotationEdtImportPreview | null;
  applying?: boolean;
  onCancel: () => void;
  onApply: () => void;
}) {
  if (!preview) return null;
  const summary = (['remove', 'hours', 'name', 'description', 'team'] as const)
    .map((kind) => ({
      kind, count: preview.changes.filter((change) => change.kind === kind).length,
    })).filter((group) => group.count > 0);
  return (
    <Modal open wide title="Importar diferencias de la EDT consolidada"
      onClose={onCancel}
      footer={<div className={styles.actions}>
        <Button variant="outline" onClick={onCancel} disabled={applying}>Cancelar</Button>
        <Button onClick={onApply} loading={applying}
          disabled={!preview.changes.length || applying}>Aplicar cambios al borrador</Button>
      </div>}>
      <div className={styles.body}>
        <p>Archivo: <strong>{preview.filename}</strong></p>
        <p>Revisión de origen: <strong>{preview.revision}</strong>.
          La comparación no modifica el borrador hasta confirmar.</p>
        <div className={styles.summary} aria-label="Resumen de diferencias EDT">
          {summary.map(({ kind, count }) => (
            <span key={kind}><strong>{count}</strong> {labels[kind]}</span>
          ))}
        </div>
        {!preview.changes.length ? (
          <p role="status" className={styles.empty}>
            No se detectaron diferencias entre este Excel y la EDT actual.
          </p>
        ) : (
          <>
            <p className={styles.note}>
              Revisa todas las modificaciones, especialmente las exclusiones de actividades
              y los cambios de horas. Las descripciones originales de Gemini se conservan.
            </p>
            <div className={styles.scroll} tabIndex={0} role="region"
              aria-label="Detalle de diferencias del Excel">
              <table className={styles.table}>
                <thead><tr>
                  <th>WBS / perfil</th><th>Campo</th><th>Antes</th><th>Después</th><th>Fila Excel</th>
                </tr></thead>
                <tbody>{preview.changes.map((change, i) => (
                  <tr key={change.wbs + ':' + change.role + ':' + change.kind + ':' + i}>
                    <td>
                      <strong>{change.wbs}</strong>
                      <small>{change.role} · {change.taskName}</small>
                    </td>
                    <td>{labels[change.kind]}</td>
                    <td className={styles.longText}>{change.before || '—'}</td>
                    <td className={styles.longText}>{change.after || '—'}</td>
                    <td>{change.rowNumber ?? 'Eliminada'}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </>
        )}
        <p className={styles.footnote}>
          Aplicar agrega una sola entrada a Deshacer/Rehacer. Después deberás usar
          «Guardar ajustes» para persistir los cambios. No se transfiere ni aprueba
          automáticamente la cotización.
        </p>
      </div>
    </Modal>
  );
}
