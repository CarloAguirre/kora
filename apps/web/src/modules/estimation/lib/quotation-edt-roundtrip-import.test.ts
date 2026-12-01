import * as XLSX from 'xlsx';
import { describe, expect, it } from 'vitest';
import {
  quotationDraftDataSchema, quotationEdtAssignments,
  type QuotationVersion,
} from '@kora/contracts';
import { quotationExportModel, type QuotationExportContext,
} from './quotation-export';
import { quotationCorporateSheetNames } from './quotation-export-template';
import {
  KORA_EDT_METADATA_NAMES, quotationExcelHeaders,
  quotationExcelIdentity, quotationExcelRoleColumn, quotationExcelRoleSlots,
} from './quotation-excel-roundtrip-layout';
import {
  previewQuotationEdtWorkbook, readQuotationEdtRoundtripExcel,
} from './quotation-edt-roundtrip-import';

const dev = '0777e456-fd76-445e-83f1-afc25061c101';
const qa = '0777e456-fd76-445e-83f1-afc25061c102';
const team = (teamId: string) => ({
  teamId, collaborators: 2, unit: 'week' as const,
  duration: 3, hoursPerWeek: 40, dedicationPercent: 100,
});
function context(): QuotationExportContext {
  const draft = quotationDraftDataSchema.parse({
    mode: 'phases', teams: [team(dev), team(qa)],
    aiPoc: {
      source: 'kdm_demo', answers: [], dynamicQuestions: [],
      roleTeamIds: { Desarrollo: dev, QA: qa },
      proposal: {
        projectId: '0777e456-fd76-445e-83f1-afc25061c100',
        provider: 'gemini', sourceMode: 'poc_simulated',
        documentsAnalyzed: 1, summary: 'Portal API',
        roles: [
          { role: 'Desarrollo', unit: 'week', duration: 1,
            hoursPerUnit: 40, people: 1, totalHours: 40 },
          { role: 'QA', unit: 'week', duration: 1,
            hoursPerUnit: 20, people: 1, totalHours: 20 },
        ],
        totalHours: 60, assumptions: [], clarifyingQuestions: [],
      },
      edt: {
        schemaVersion: 'kora.quotation.reference-edt.v2',
        source: 'kdm_demo', provider: 'gemini', totalHours: 60,
        reservePercent: 0, reserveHours: 0, totalWithReserve: 60,
        stages: [
          { code: 'T01', name: 'Implementación', startWeek: 1,
            durationWeeks: 2, totalHours: 40 },
          { code: 'T02', name: 'Pruebas', startWeek: 3,
            durationWeeks: 1, totalHours: 20 },
        ],
        modules: [
          { name: 'Portal', totalHours: 40, tasks: [
            { wbs: 'T01.01', name: 'API', description: 'REST',
              role: 'Desarrollo', hours: 20, stageCode: 'T01',
              roleEffort: [{ role: 'Desarrollo', hours: 10 },
                { role: 'QA', hours: 10 }] },
            { wbs: 'T01.02', name: 'Frontend', description: 'UI',
              role: 'Desarrollo', hours: 20, stageCode: 'T01',
              roleEffort: [{ role: 'Desarrollo', hours: 20 }] },
          ] },
          { name: 'Cierre', totalHours: 20, tasks: [
            { wbs: 'T02.01', name: 'Regresión', description: 'UAT',
              role: 'QA', hours: 10, stageCode: 'T02',
              roleEffort: [{ role: 'QA', hours: 10 }] },
            { wbs: 'T02.02', name: 'Ajustes', description: 'Parches',
              role: 'Desarrollo', hours: 10, stageCode: 'T02',
              roleEffort: [{ role: 'Desarrollo', hours: 10 }] },
          ] },
        ],
      },
    },
  });
  const version = {
    id: '0777e456-fd76-445e-83f1-afc25061c109',
    quotationId: '0777e456-fd76-445e-83f1-afc25061c110',
    versionNumber: 1, revision: 3, status: 'draft',
    aiReviewStatus: 'accepted', origin: 'ai',
    name: 'Cotización', createdByUserId: '0777e456-fd76-445e-83f1-afc25061c100',
    createdAt: '2026-11-01T12:00:00Z',
    updatedAt: '2026-11-01T12:00:00Z',
    hourlyRate: 0.6, currency: 'UF', tax: 'iva19',
    totalHours: 60, netAmount: 36, totalAmount: 42.84, draft,
  } as QuotationVersion;
  return {
    version, project: { name: 'Proyecto QA', client: { companyName: 'Cliente QA' } },
    teamNames: new Map([[dev, 'Desarrollo'], [qa, 'QA']]),
  };
}
/** Reproduce el contenido y los encabezados de la hoja CORPORATIVA exportada.
 * No emplear buildQuotationWorkbook: ese formato simple tiene columnas distintas.
 */
function corporateWorkbook(ctx: QuotationExportContext) {
  const model = quotationExportModel(ctx);
  const sheets = quotationCorporateSheetNames(model);
  const identities = quotationExcelIdentity(ctx.version, model.details, sheets);
  const book = XLSX.utils.book_new();
  for (const name of sheets) {
    const rows = name === 'EDT_Detalle'
      ? [
          ['Proyecto QA · EDT'], ['Origen: Kora'], [],
          quotationExcelHeaders(model.details),
          ...model.details.map((row) => {
            const slots = quotationExcelRoleSlots(
              [...new Set(model.details.map((entry) => entry.role))]);
            const roleCol = quotationExcelRoleColumn(row.role, slots);
            const roleHours = Array.from({ length: 5 },
              (_, i) => i + 9 === roleCol ? row.hours : 0);
            return [
              row.wbs, row.stageCode ?? '',
              model.phases.find((phase) => phase.code === row.stageCode)?.name ?? '',
              row.module, '', row.name, row.references.join('; '),
              row.role, model.team(row.teamId),
              ...roleHours, row.hours, row.description,
            ];
          }),
        ]
      : [[name]];
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), name);
  }
  const meta: Record<keyof typeof KORA_EDT_METADATA_NAMES, string> = {
    schema: identities.schema,
    versionId: identities.versionId,
    revision: String(identities.revision),
    sheets: identities.sheets.join('|'),
    fingerprint: identities.fingerprint,
    rowCount: String(identities.rowCount),
  };
  book.Workbook = { ...(book.Workbook ?? {}),
    Names: (Object.keys(KORA_EDT_METADATA_NAMES) as
      Array<keyof typeof KORA_EDT_METADATA_NAMES>).map((key) => ({
      Name: KORA_EDT_METADATA_NAMES[key],
      Ref: '"' + meta[key] + '"',
      Hidden: true,
    })),
  };
  return book;
}
const sheetOf = (book: XLSX.WorkBook) => book.Sheets.EDT_Detalle!;
function set(book: XLSX.WorkBook, ref: string, val: number | string) {
  sheetOf(book)[ref] = typeof val === 'number'
    ? { t: 'n', v: val } : { t: 's', v: val };
}
function eraseRow(book: XLSX.WorkBook, num: number) {
  for (let c = 0; c < 16; c++) delete sheetOf(book)[XLSX.utils.encode_cell({
    r: num - 1, c,
  })];
}
describe('I7 · importación de EDT Excel corporativo', () => {
  it('sin cambios produce una vista previa vacía, sin alterar el borrador', () => {
    const ctx = context(), book = corporateWorkbook(ctx);
    const preview = previewQuotationEdtWorkbook(book, ctx, 'estimacion.xlsx');
    expect(preview.changes).toHaveLength(0);
    expect(preview.nextDraft).toEqual(ctx.version.draft);
    expect(preview.versionId).toBe(ctx.version.id);
    expect(preview.revision).toBe(ctx.version.revision);
  });

  it('importa nombre, horas y descripción por WBS×perfil como cambios de borrador', () => {
    const ctx = context(), book = corporateWorkbook(ctx);
    const originalGemini = structuredClone(ctx.version.draft.aiPoc?.edt);
    set(book, 'F5', 'Implementar API con autenticación');
    set(book, 'O5', 15.5);
    set(book, 'P6', 'Diseñar casos de prueba API y excepciones.');
    const preview = previewQuotationEdtWorkbook(book, ctx, 'consolidado.xlsx');
    expect(preview.changes.map((item) => item.kind)).toEqual([
      'name', 'hours', 'description',
    ]);
    const result = quotationEdtAssignments(preview.nextDraft);
    expect(result.find((row) => row.wbs === 'T01.01' &&
      row.role === 'Desarrollo')).toMatchObject({
      name: 'Implementar API con autenticación', hours: 15.5,
    });
    expect(result.find((row) => row.wbs === 'T01.01' && row.role === 'QA')
      ?.description).toBe('Diseñar casos de prueba API y excepciones.');
    expect(ctx.version.draft.aiPoc?.edt).toEqual(originalGemini);
    expect(preview.nextDraft.aiPoc?.edt).toEqual(originalGemini);
    expect(ctx.version.draft.edtHourAdjustments).toBeUndefined();
  });

  it('permite editar J:N o la columna O, pero nunca dos cifras contradictorias', () => {
    const ctx = context(), book = corporateWorkbook(ctx);
    set(book, 'K6', 9.5);
    const preview = previewQuotationEdtWorkbook(book, ctx, 'consolidado.xlsx');
    expect(preview.changes).toEqual(expect.arrayContaining([
      expect.objectContaining({ wbs: 'T01.01', role: 'QA', kind: 'hours',
        after: '9.5' }),
    ]));
    set(book, 'O6', 8);
    expect(() => previewQuotationEdtWorkbook(book, ctx, 'consolidado.xlsx'))
      .toThrow(/no coinciden/);
  });

  it('elimina una actividad Gemini completa con sus dos perfiles, sin mutar el origen', () => {
    const ctx = context(), book = corporateWorkbook(ctx);
    eraseRow(book, 5); eraseRow(book, 6);
    const preview = previewQuotationEdtWorkbook(book, ctx, 'consolidado.xlsx');
    expect(preview.changes).toEqual([
      expect.objectContaining({ kind: 'remove', wbs: 'T01.01' }),
    ]);
    expect(preview.nextDraft.edtExcludedWbs).toContain('T01.01');
    expect(quotationEdtAssignments(preview.nextDraft)
      .some((row) => row.wbs === 'T01.01')).toBe(false);
    expect(ctx.version.draft.aiPoc?.edt?.modules[0]?.tasks[0]?.wbs).toBe('T01.01');
  });

  it('elimina una tarea comercial KT sin afectar la evidencia Gemini ni las demás tareas', () => {
    const ctx = context();
    const task = {
      wbs: 'KT-0777e456-fd76-445e-83f1-afc25061c106',
      stageCode: 'T01', name: 'Guía de integración',
      description: 'Documentar llamadas API', teamId: dev,
      hours: 8, fixed: false,
    };
    const original = structuredClone(ctx.version.draft.aiPoc?.edt);
    ctx.version = { ...ctx.version, totalHours: 68,
      draft: quotationDraftDataSchema.parse({
        ...ctx.version.draft, edtCommercialTasks: [task],
      }),
    };
    const book = corporateWorkbook(ctx);
    const excelRow = quotationExportModel(ctx).details.findIndex(
      (row) => row.wbs === task.wbs) + 5;
    expect(excelRow).toBeGreaterThan(4);
    eraseRow(book, excelRow);
    const preview = previewQuotationEdtWorkbook(book, ctx, 'consolidado.xlsx');
    expect(preview.changes).toEqual([
      expect.objectContaining({ kind: 'remove', wbs: task.wbs }),
    ]);
    expect(preview.nextDraft.edtCommercialTasks).toEqual([]);
    expect(preview.nextDraft.aiPoc?.edt).toEqual(original);
    expect(quotationEdtAssignments(preview.nextDraft)
      .filter((row) => row.wbs !== task.wbs)).toHaveLength(5);
  });

  it('rechaza eliminar solo uno de los perfiles de una misma actividad', () => {
    const ctx = context(), book = corporateWorkbook(ctx);
    eraseRow(book, 6);
    expect(() => previewQuotationEdtWorkbook(book, ctx, 'consolidado.xlsx'))
      .toThrow(/solo un perfil/);
  });

  it('asigna equipo existente distinto sin perder la identidad de perfil', () => {
    const ctx = context(), book = corporateWorkbook(ctx);
    set(book, 'I6', 'Desarrollo');
    const preview = previewQuotationEdtWorkbook(book, ctx, 'consolidado.xlsx');
    expect(preview.changes.map((row) => row.kind)).toEqual(['team']);
    const task = quotationEdtAssignments(preview.nextDraft).find((row) =>
      row.wbs === 'T01.01' && row.role === 'QA');
    expect(task?.teamId).toBe(dev);
    expect(task?.role).toBe('QA');
  });

  it('rechaza versión anterior, ausencia de metadatos y hojas faltantes', () => {
    const ctx = context();
    const old = corporateWorkbook(ctx);
    const revision = old.Workbook!.Names!.find((name) =>
      name.Name === KORA_EDT_METADATA_NAMES.revision)!;
    revision.Ref = '"2"';
    expect(() => previewQuotationEdtWorkbook(old, ctx, 'viejo.xlsx'))
      .toThrow(/otra cotización|revisión anterior/);
    const withoutMeta = corporateWorkbook(ctx);
    withoutMeta.Workbook!.Names = [];
    expect(() => previewQuotationEdtWorkbook(withoutMeta, ctx, 'origen.xlsx'))
      .toThrow(/no fue exportado/);
    const withoutSheet = corporateWorkbook(ctx);
    const name = withoutSheet.SheetNames.find((item) => item !== 'EDT_Detalle')!;
    delete withoutSheet.Sheets[name];
    withoutSheet.SheetNames.splice(withoutSheet.SheetNames.indexOf(name), 1);
    expect(() => previewQuotationEdtWorkbook(withoutSheet, ctx, 'incompleto.xlsx'))
      .toThrow(/Faltan hojas/);
  });

  it('rechaza plantilla con estructura cambiada o datos extraviados', () => {
    const ctx = context();
    const wrongHeader = corporateWorkbook(ctx);
    set(wrongHeader, 'O4', 'Horas estimadas');
    expect(() => previewQuotationEdtWorkbook(wrongHeader, ctx, 'corrupcion.xlsx'))
      .toThrow(/Encabezado incompatible/);
    const newTask = corporateWorkbook(ctx);
    set(newTask, 'A5', 'T99.01');
    expect(() => previewQuotationEdtWorkbook(newTask, ctx, 'corrupcion.xlsx'))
      .toThrow(/desconocido/);
    const frozenColumn = corporateWorkbook(ctx);
    set(frozenColumn, 'B5', 'T99');
    expect(() => previewQuotationEdtWorkbook(frozenColumn, ctx, 'corrupcion.xlsx'))
      .toThrow(/columna estructural/);
    const duplicate = corporateWorkbook(ctx);
    for (let c = 0; c < 16; c++) {
      const ref = XLSX.utils.encode_col(c);
      const source = sheetOf(duplicate)[ref + '5'];
      if (source) sheetOf(duplicate)[ref + '10'] = { ...source };
    }
    expect(() => previewQuotationEdtWorkbook(duplicate, ctx, 'corrupcion.xlsx'))
      .toThrow(/duplicada/);
  });

  it('rechaza HH negativas, más de dos decimales, fórmulas y filas parciales', () => {
    const ctx = context();
    const fractional = corporateWorkbook(ctx);
    set(fractional, 'O5', 5.123);
    expect(() => previewQuotationEdtWorkbook(fractional, ctx, 'hh.xlsx'))
      .toThrow(/HH inválidas/);
    const zero = corporateWorkbook(ctx);
    set(zero, 'O5', 0);
    expect(() => previewQuotationEdtWorkbook(zero, ctx, 'hh.xlsx'))
      .toThrow(/HH positivas/);
    const formula = corporateWorkbook(ctx);
    sheetOf(formula).O5 = { t: 'n', f: 'SUM(J5:N5)', v: 10 };
    expect(() => previewQuotationEdtWorkbook(formula, ctx, 'hh.xlsx'))
      .toThrow(/fórmula/);
    const partial = corporateWorkbook(ctx);
    delete sheetOf(partial).A5;
    expect(() => previewQuotationEdtWorkbook(partial, ctx, 'hh.xlsx'))
      .toThrow(/incompleta/);
  });

  it('si la última fila falla, no modifica ni una sola tarea en memoria', () => {
    const ctx = context(), book = corporateWorkbook(ctx);
    const original = structuredClone(ctx.version.draft);
    set(book, 'P5', 'Nueva descripción');
    set(book, 'A9', 'T99.99');
    expect(() => previewQuotationEdtWorkbook(book, ctx, 'corrupto.xlsx'))
      .toThrow();
    expect(ctx.version.draft).toEqual(original);
  });

  it('rechaza tareas fijas y reasignaciones a equipos desconocidos', () => {
    const ctx = context();
    ctx.version.draft.edtTaskSettings = [
      { wbs: 'T01.01', role: 'QA', fixed: true },
    ];
    const fixed = corporateWorkbook(ctx);
    set(fixed, 'O6', 15);
    expect(() => previewQuotationEdtWorkbook(fixed, ctx, 'fija.xlsx'))
      .toThrow(/Fija/);
    const unknown = corporateWorkbook(context());
    set(unknown, 'I5', 'Equipo inventado');
    expect(() => previewQuotationEdtWorkbook(unknown, context(), 'equipo.xlsx'))
      .toThrow(/desconocido|ambiguo/);
  });

  it('no acepta xls, CSV ni un archivo vacío', async () => {
    const ctx = context();
    await expect(readQuotationEdtRoundtripExcel(
      new File(['x'], 'datos.csv'), ctx)).rejects.toThrow(/XLSX/);
    await expect(readQuotationEdtRoundtripExcel(
      new File([], 'datos.xlsx'), ctx)).rejects.toThrow(/10 MB/);
  });

  it('metadatos de versión sobreviven una serialización XLSX normal', () => {
    const ctx = context(), book = corporateWorkbook(ctx);
    const bytes = XLSX.write(book, { bookType: 'xlsx', type: 'array' });
    const reloaded = XLSX.read(bytes, { type: 'array' });
    const name = reloaded.Workbook?.Names?.find((item) =>
      item.Name === KORA_EDT_METADATA_NAMES.schema);
    expect(name?.Ref).toBe('"kora.quotation.edt.roundtrip.v1"');
    expect(previewQuotationEdtWorkbook(reloaded, ctx, 'consolidado.xlsx').changes)
      .toHaveLength(0);
  });
});
