import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const pagePath = [
  resolve(process.cwd(), 'src/modules/estimation/pages/QuotationWorkspacePage.tsx'),
  resolve(process.cwd(), 'apps/web/src/modules/estimation/pages/QuotationWorkspacePage.tsx'),
].find(existsSync);
if (!pagePath) throw new Error('No se encontró la pantalla de cotizaciones.');
const page = readFileSync(pagePath, 'utf8');

describe('Cotización · controles compactos del historial', () => {
  it('identifica claramente ambas acciones y conserva sus reglas de habilitación', () => {
    expect(page).toContain('↶ Deshacer cambios');
    expect(page).toContain('↷ Rehacer cambios');
    expect(page).toContain('onClick={undoChange}');
    expect(page).toContain('onClick={redoChange}');
    expect(page).toContain('disabled={saveDraft.isPending || !history.state.past.length}');
    expect(page).toContain('disabled={saveDraft.isPending || !history.state.future.length}');
  });

  it('elimina el contador y el aviso visual sin desactivar la funcionalidad', () => {
    expect(page).not.toContain('pasos disponibles');
    expect(page).not.toContain('historial local de esta revisión');
    expect(page).not.toContain('historyRestored');
    expect(page).not.toContain('Se recuperó exactamente el estado anterior');
    expect(page).toContain('history.undo()');
    expect(page).toContain('history.redo()');
  });
});
