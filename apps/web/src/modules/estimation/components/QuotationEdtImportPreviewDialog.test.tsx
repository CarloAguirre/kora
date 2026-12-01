import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { quotationDraftDataSchema } from '@kora/contracts';
import { QuotationEdtImportPreviewDialog } from './QuotationEdtImportPreviewDialog';
import type { QuotationEdtImportPreview } from '../lib/quotation-edt-roundtrip-import';

const draft = quotationDraftDataSchema.parse({});
const preview = (): QuotationEdtImportPreview => ({
  filename: 'Kora-proyecto-v1-rev3.xlsx',
  versionId: '0777e456-fd76-445e-83f1-afc25061c109',
  revision: 3,
  sourceDraft: draft,
  nextDraft: draft,
  changes: [
    { kind: 'hours', wbs: 'T01.01', role: 'Desarrollo',
      taskName: 'API', before: '10', after: '15', rowNumber: 5 },
    { kind: 'description', wbs: 'T01.01', role: 'QA',
      taskName: 'API', before: 'Pruebas API',
      after: 'Pruebas de regresión extendidas', rowNumber: 6 },
    { kind: 'remove', wbs: 'T02.01', role: 'QA',
      taskName: 'Validación', before: 'Actividad completa',
      after: 'Excluida del presupuesto', rowNumber: null },
  ],
});
describe('I7 · vista previa de cambios del Excel EDT', () => {
  it('muestra los cambios por WBS/perfil y requiere confirmar antes de aplicar', () => {
    const onApply = vi.fn(), onCancel = vi.fn();
    render(<QuotationEdtImportPreviewDialog preview={preview()}
      onApply={onApply} onCancel={onCancel} />);
    expect(screen.getByText('Kora-proyecto-v1-rev3.xlsx')).toBeInTheDocument();
    expect(screen.getByText('Pruebas de regresión extendidas')).toBeInTheDocument();
    expect(screen.getByText('Excluida del presupuesto')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Detalle de diferencias del Excel' }))
      .toBeInTheDocument();
    expect(onApply).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar cambios al borrador' }));
    expect(onApply).toHaveBeenCalledOnce();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('no permite aplicar una importación sin diferencias', () => {
    const onApply = vi.fn();
    render(<QuotationEdtImportPreviewDialog preview={{
      ...preview(), changes: [],
    }} onApply={onApply} onCancel={vi.fn()} />);
    expect(screen.getByRole('status')).toHaveTextContent('No se detectaron diferencias');
    expect(screen.getByRole('button', { name: 'Aplicar cambios al borrador' }))
      .toBeDisabled();
    expect(onApply).not.toHaveBeenCalled();
  });

  it('Cancelar no aplica cambios y cierra el diálogo sin tocar el borrador', () => {
    const onApply = vi.fn(), onCancel = vi.fn();
    render(<QuotationEdtImportPreviewDialog preview={preview()}
      onApply={onApply} onCancel={onCancel} />);
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onApply).not.toHaveBeenCalled();
  });
});
