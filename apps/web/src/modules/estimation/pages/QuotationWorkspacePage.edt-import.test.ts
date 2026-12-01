import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const source = [
  resolve(process.cwd(), 'src/modules/estimation/pages/QuotationWorkspacePage.tsx'),
  resolve(process.cwd(), 'apps/web/src/modules/estimation/pages/QuotationWorkspacePage.tsx'),
].find((item) => existsSync(item));
if (!source) throw new Error('No se encontró la página de cotización.');
const page = readFileSync(source, 'utf8');

describe('I7 · integración de importación consolidada en cotizaciones', () => {
  it('mantiene Exportar y muestra Importar EDT solo cuando existe borrador IA editable', () => {
    expect(page).toContain('Importar EDT (.xlsx)');
    expect(page).toContain('Exportar ▾');
    expect(page).toContain('editable && selected.draft.aiPoc?.edt');
    expect(page).toContain('disabled={edtImporting || saveDraft.isPending || commercialDirty');
    expect(page).toContain('type="file" hidden');
  });

  it('valida versión y revisión, sin aplicar parcialmente al seleccionar el archivo', () => {
    expect(page).toContain('await readQuotationEdtRoundtripExcel(file');
    expect(page).toContain('setEdtImportPreview(preview);');
    expect(page).toContain('form.draft !== preview.sourceDraft');
    expect(page).toContain('selected.id !== preview.versionId');
    expect(page).toContain('selected.revision !== preview.revision');
    expect(page).toContain('<QuotationEdtImportPreviewDialog');
  });

  it('aplica todas las diferencias en una acción del historial y no persiste sin guardar', () => {
    expect(page).toContain('const applyImportedEdt = () => {');
    expect(page).toContain('draft: preview.nextDraft');
    expect(page).toContain("'Importar diferencias EDT del Excel consolidado'");
    expect(page).toContain('Guardar ajustes para persistir.');
    expect(page).toContain('saveDraft.mutateAsync');
    expect(page).not.toContain('saveDraft.mutateAsync({ input: preview.nextDraft');
  });
});
