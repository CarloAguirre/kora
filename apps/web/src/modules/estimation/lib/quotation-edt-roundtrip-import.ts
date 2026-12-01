import * as XLSX from 'xlsx';
import {
  assertQuotationPhaseCapacity, quotationDraftDataSchema,
  quotationEdtAssignments, reconcilePocCommercialDraft,
  withQuotationTaskDisplayName, withQuotationTaskDescription,
  withQuotationTaskSetting, withoutQuotationEdtTask,
  patchQuotationCommercialTask,
  type QuotationDraftData, type QuotationEdtAssignment,
} from '@kora/contracts';
import { alignQuotationEdtTeamsWithSchedule } from './quotation-fulltime-plan';
import {
  KORA_EDT_COLUMN_COUNT, KORA_EDT_FIRST_DATA_ROW,
  KORA_EDT_HEADER_ROW, KORA_EDT_METADATA_NAMES,
  KORA_EDT_XLSX_SCHEMA, quotationExcelHeaders,
  quotationExcelIdentity, quotationExcelRoleColumn,
  quotationExcelRoleSlots, quotationExcelRowKey,
} from './quotation-excel-roundtrip-layout';
import { quotationCorporateSheetNames } from './quotation-export-template';
import { quotationExportModel, type QuotationExportContext } from './quotation-export';

export type QuotationEdtImportChange = {
  kind: 'hours' | 'name' | 'description' | 'team' | 'remove';
  wbs: string;
  role: string;
  taskName: string;
  before: string;
  after: string;
  rowNumber: number | null;
};
export type QuotationEdtImportPreview = {
  filename: string;
  versionId: string;
  revision: number;
  sourceDraft: QuotationDraftData;
  nextDraft: QuotationDraftData;
  changes: QuotationEdtImportChange[];
};

const MAX_EXCEL_BYTES = 10_000_000;
const MAX_ROWS = 2000;
const label = (value: unknown): string =>
  value === null || value === undefined ? '' : String(value).trim();
/** El exportador protege textos que comienzan con =, +, - o @
 * ante fórmulas en Excel. No interpretar esa protección como edición.
 */
const exportedText = (text: string): string =>
  /^[=+\\-@\\t\\r]/.test(text) ? "'" + text : text;
const inputText = (value: unknown, previous: string): string => {
  const text = label(value);
  return text === exportedText(previous) ? previous : text;
};
const cents = (value: number) => Math.round(value * 100);
const hh = (value: number) => String(Math.round(value * 100) / 100);

function definedName(book: XLSX.WorkBook, name: string): string | null {
  const match = book.Workbook?.Names?.find((item) => item.Name === name);
  const source = match?.Ref?.replace(/^=/, '') ?? '';
  const value = /^"((?:[^"]|"")*)"$/.exec(source);
  return value ? value[1]!.replace(/""/g, '"') : null;
}

function requiredMetadata(book: XLSX.WorkBook) {
  const result: Record<string, string> = {};
  for (const [key, name] of Object.entries(KORA_EDT_METADATA_NAMES)) {
    const value = definedName(book, name);
    if (value === null) {
      throw new Error('Este Excel no fue exportado por la versión de Kora con importación EDT. ' +
        'Exporta nuevamente la cotización y edita ese archivo, sin copiar las hojas a otro libro.');
    }
    result[key] = value;
  }
  return result;
}
function workbookCell(sheet: XLSX.WorkSheet, row: number, col: number): XLSX.CellObject | undefined {
  return sheet[XLSX.utils.encode_cell({ r: row - 1, c: col })] as XLSX.CellObject | undefined;
}
function value(sheet: XLSX.WorkSheet, row: number, col: number) {
  const cell = workbookCell(sheet, row, col);
  if (cell?.f !== undefined) {
    throw new Error('El Excel contiene una fórmula en ' +
      XLSX.utils.encode_cell({ r: row - 1, c: col }) +
      '. Las columnas importables deben contener valores, no fórmulas.');
  }
  return cell?.v ?? '';
}
function numberValue(raw: unknown, row: number, column: string): number {
  const text = label(raw);
  const parsed = typeof raw === 'number' ? raw :
    /^\d+(?:[.,]\d{1,2})?$/.test(text) ? Number(text.replace(',', '.')) : NaN;
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1000000 ||
      Math.abs(parsed * 100 - Math.round(parsed * 100)) > 0.00001) {
    throw new Error('HH inválidas en ' + column + row +
      ': usa un número entre 0 y 1.000.000 con máximo dos decimales.');
  }
  return cents(parsed);
}

function teamForExcelName(
  text: string, previous: QuotationEdtAssignment,
  draft: QuotationDraftData, teamNames: ReadonlyMap<string, string>,
): string {
  const candidates = draft.teams.filter((team) => teamNames.get(team.teamId) === text);
  if (candidates.length !== 1) {
    throw new Error('Equipo Kora desconocido o ambiguo para ' + previous.wbs +
      ' · ' + previous.role + ': «' + text +
      '». Solo se permiten equipos ya incluidos en esta cotización.');
  }
  return candidates[0]!.teamId;
}
function changed(
  kind: QuotationEdtImportChange['kind'], row: QuotationEdtAssignment,
  before: string, after: string, rowNumber: number | null,
): QuotationEdtImportChange {
  return { kind, wbs: row.wbs, role: row.role, taskName: row.name,
    before, after, rowNumber };
}

type Edit = { row: QuotationEdtAssignment; rowNumber: number;
  name: string; description: string; teamId: string | null; hours: number };
/** Validación y comparación sin efectos. Se rechaza TODO el archivo si alguna
 * fila está corrupta o la cotización dejó de coincidir con su revisión.
 */
export function previewQuotationEdtWorkbook(
  book: XLSX.WorkBook, context: QuotationExportContext, filename: string,
): QuotationEdtImportPreview {
  const { version, teamNames } = context;
  if (version.status !== 'draft' || !version.draft.aiPoc?.edt) {
    throw new Error('Solo se puede importar un EDT a una cotización IA en borrador.');
  }
  const model = quotationExportModel(context);
  const details = model.details;
  if (!details.length) {
    throw new Error('La versión no tiene asignaciones EDT para importar.');
  }
  const expectedSheets = quotationCorporateSheetNames(model);
  const identity = quotationExcelIdentity(version, details, expectedSheets);
  const meta = requiredMetadata(book);
  if (meta.schema !== KORA_EDT_XLSX_SCHEMA ||
      meta.versionId !== version.id ||
      meta.revision !== String(version.revision)) {
    throw new Error('El Excel pertenece a otra cotización o a una revisión anterior. ' +
      'Guarda y exporta nuevamente la revisión actual antes de editar.');
  }
  if (meta.fingerprint !== identity.fingerprint ||
      meta.rowCount !== String(identity.rowCount) ||
      meta.sheets !== expectedSheets.join('|')) {
    throw new Error('La identidad o estructura de la EDT exportada no coincide con ' +
      'las tareas de esta revisión. No se aplicó ningún cambio.');
  }
  if (book.SheetNames.length !== expectedSheets.length ||
      expectedSheets.some((sheet) => !book.SheetNames.includes(sheet))) {
    throw new Error('Faltan hojas del Excel corporativo, o se agregaron hojas no compatibles. ' +
      'Conserva todas las hojas originales de la exportación.');
  }
  const sheet = book.Sheets.EDT_Detalle;
  if (!sheet) throw new Error('Falta la hoja EDT_Detalle.');
  const expectedHeaders = quotationExcelHeaders(details);
  for (let col = 0; col < KORA_EDT_COLUMN_COUNT; col++) {
    if (label(value(sheet, KORA_EDT_HEADER_ROW, col)) !== expectedHeaders[col]) {
      throw new Error('Encabezado incompatible en ' +
        XLSX.utils.encode_cell({ r: KORA_EDT_HEADER_ROW - 1, c: col }) +
        '. No cambies nombres, orden ni ubicación de columnas de EDT_Detalle.');
    }
  }
  // Comprobar estructura a partir de celdas reales, no de !ref: la
  // plantilla conserva dimensiones originales aun cuando se borren filas.
  const coords = Object.keys(sheet).filter((ref) => /^[A-Z]+\d+$/.test(ref));
  const active = coords.filter((ref) => {
    const cell = sheet[ref] as XLSX.CellObject | undefined;
    return cell && (cell.v !== undefined || cell.f !== undefined);
  }).map((ref) => XLSX.utils.decode_cell(ref));
  if (active.some((pos) => pos.r >= KORA_EDT_FIRST_DATA_ROW - 1 &&
      pos.c >= KORA_EDT_COLUMN_COUNT)) {
    throw new Error('Se detectaron datos fuera de las 16 columnas del formato corporativo EDT.');
  }
  const last = Math.max(KORA_EDT_HEADER_ROW - 1, ...active.map((pos) => pos.r));
  if (last >= MAX_ROWS + KORA_EDT_FIRST_DATA_ROW - 1) {
    throw new Error('El Excel excede el límite de ' + MAX_ROWS + ' filas EDT.');
  }
  const existing = new Map(details.map((row) => [
    quotationExcelRowKey(row.wbs, row.role), row,
  ]));
  const phaseByCode = new Map(model.phases.map((phase) => [phase.code, phase.name]));
  const roles = [...new Set(details.map((row) => row.role))];
  const slots = quotationExcelRoleSlots(roles);
  const seen = new Set<string>();
  const edits: Edit[] = [];
  const changes: QuotationEdtImportChange[] = [];
  for (let rowNumber = KORA_EDT_FIRST_DATA_ROW; rowNumber <= last + 1; rowNumber++) {
    const cells = Array.from({ length: KORA_EDT_COLUMN_COUNT },
      (_, col) => value(sheet, rowNumber, col));
    const any = cells.some((cell) => label(cell) !== '');
    if (!any) continue;
    const wbs = label(cells[0]), role = label(cells[7]);
    if (!wbs || !role) {
      throw new Error('Fila ' + rowNumber + ' incompleta: WBS y Perfil son obligatorios.');
    }
    const row = existing.get(quotationExcelRowKey(wbs, role));
    if (!row) {
      throw new Error('Fila ' + rowNumber + ' con WBS o perfil desconocido: ' +
        wbs + ' / ' + role + '. No se admiten tareas nuevas desde este importador.');
    }
    const key = quotationExcelRowKey(row.wbs, row.role);
    if (seen.has(key)) {
      throw new Error('La fila WBS × perfil está duplicada: ' + wbs + ' / ' + role);
    }
    seen.add(key);
    const immutable: Array<[number, string]> = [
      [1, row.stageCode ?? ''], [2, phaseByCode.get(row.stageCode ?? '') ?? ''],
      [3, row.module], [4, ''], [6, row.references.join('; ')], [7, row.role],
    ];
    for (const [col, expected] of immutable) {
      if (inputText(cells[col], expected) !== expected) {
        throw new Error('Se modificó una columna estructural de la fila ' +
          rowNumber + ' (' + expectedHeaders[col] + '). ' +
          'Solo se admiten Actividad, Equipo, HH y Descripción específica.');
      }
    }
    const name = inputText(cells[5], row.name);
    if (!name || name.length > 300) {
      throw new Error('Nombre de actividad vacío o mayor de 300 caracteres en F' +
        rowNumber);
    }
    const description = inputText(cells[15], row.description);
    if (description.length > 4000) {
      throw new Error('La descripción supera 4000 caracteres en P' + rowNumber);
    }
    const importedTeam = label(cells[8]);
    const previousTeam = model.team(row.teamId);
    const teamId = importedTeam === previousTeam ? row.teamId
      : teamForExcelName(importedTeam, row, version.draft, teamNames);
    const roleColumn = quotationExcelRoleColumn(row.role, slots);
    const baseCents = cents(row.hours);
    for (let col = 9; col <= 13; col++) {
      if (col === roleColumn) continue;
      if (label(cells[col]) !== '' && numberValue(cells[col], rowNumber,
        XLSX.utils.encode_col(col)) !== 0) {
        throw new Error('HH asignadas a un perfil distinto del de la fila ' +
          rowNumber + '. Verifica las columnas J:N.');
      }
    }
    const colRole = numberValue(cells[roleColumn], rowNumber,
      XLSX.utils.encode_col(roleColumn));
    const colBase = numberValue(cells[14], rowNumber, 'O');
    const baseChanged = colBase !== baseCents;
    const roleChanged = colRole !== baseCents;
    if (baseChanged && roleChanged && colBase !== colRole) {
      throw new Error('Las HH de la columna de perfil y HH base no coinciden en fila ' +
        rowNumber + '. Alinea ambas celdas antes de importar.');
    }
    const targetCents = baseChanged ? colBase : roleChanged ? colRole : baseCents;
    if (targetCents <= 0) {
      throw new Error('Las tareas activas deben tener HH positivas en la fila ' +
        rowNumber + '. Para quitar una actividad elimina todas las filas de su WBS.');
    }
    if (row.fixed && targetCents !== baseCents) {
      throw new Error('La tarea ' + wbs + ' / ' + role +
        ' está marcada Fija. Desmárcala en Kora antes de cambiar sus HH.');
    }
    const hours = targetCents / 100;
    if (name !== row.name) changes.push(changed('name', row, row.name, name, rowNumber));
    if (description !== row.description) changes.push(
      changed('description', row, row.description, description, rowNumber));
    if (teamId !== row.teamId) changes.push(changed('team', row,
      previousTeam, model.team(teamId), rowNumber));
    if (targetCents !== baseCents) changes.push(changed('hours', row,
      hh(row.hours), hh(hours), rowNumber));
    edits.push({ row, rowNumber, name, description, teamId, hours });
  }
  // Sin perder perfiles: una actividad que participa con N roles se quita
  // completa o se conserva con todos ellos. No hay exclusión parcial de WBS.
  const totalPerWbs = new Map<string, number>();
  const seenPerWbs = new Map<string, number>();
  for (const row of details) totalPerWbs.set(row.wbs,
    (totalPerWbs.get(row.wbs) ?? 0) + 1);
  for (const edit of edits) seenPerWbs.set(edit.row.wbs,
    (seenPerWbs.get(edit.row.wbs) ?? 0) + 1);
  const removed: string[] = [];
  for (const [wbs, count] of totalPerWbs) {
    const present = seenPerWbs.get(wbs) ?? 0;
    if (present !== 0 && present !== count) {
      throw new Error('Se eliminó solo un perfil de la actividad ' + wbs +
        '. Borra todas las filas de esa WBS o conserva todos sus perfiles.');
    }
    if (present === 0) {
      removed.push(wbs);
      const row = details.find((item) => item.wbs === wbs)!;
      changes.push(changed('remove', row, 'Actividad completa', 'Excluida del presupuesto', null));
    }
  }
  if (!changes.length) {
    return { filename, versionId: version.id, revision: version.revision,
      sourceDraft: version.draft, nextDraft: version.draft, changes: [] };
  }
  if (removed.length === totalPerWbs.size) {
    throw new Error('No se pueden excluir todas las actividades de la EDT. ' +
      'Conserva al menos una actividad para mantener una cotización estimable.');
  }
  let next = version.draft;
  // Una única transformación en memoria. Si cualquier validación falla,
  // no se devuelve un preview ni se modifica el formulario.
  for (const wbs of removed) next = withoutQuotationEdtTask(next, wbs);
  for (const edit of edits) {
    const { row, name, description, teamId, hours } = edit;
    if (next.edtCommercialTasks?.some((task) => task.wbs === row.wbs)) {
      if (name !== row.name || description !== row.description ||
          teamId !== row.teamId || cents(hours) !== cents(row.hours)) {
        if (!teamId) throw new Error('Las tareas comerciales requieren un equipo Kora.');
        next = patchQuotationCommercialTask(next, row.wbs, {
          name, description, teamId, hours,
        });
      }
      continue;
    }
    if (name !== row.name) next = withQuotationTaskDisplayName(next, row.wbs, name, row.role);
    if (description !== row.description) {
      next = withQuotationTaskDescription(next, row.wbs, row.role, description);
    }
    if (teamId !== row.teamId) {
      if (!teamId) throw new Error('Selecciona un equipo Kora para esta tarea.');
      next = withQuotationTaskSetting(next, row.wbs, row.role, { teamId });
    }
    if (cents(hours) !== cents(row.hours)) {
      const items = (next.edtHourAdjustments ?? []).filter((item) =>
        item.wbs !== row.wbs || item.role !== row.role);
      if (cents(hours) !== cents(row.originalHours)) {
        items.push({ wbs: row.wbs, role: row.role, hours });
      }
      next = { ...next, edtHourAdjustments: items };
    }
  }
  quotationEdtAssignments(next);
  const projected = alignQuotationEdtTeamsWithSchedule(reconcilePocCommercialDraft(next));
  const parsed = quotationDraftDataSchema.parse(projected);
  assertQuotationPhaseCapacity(parsed, (id) => teamNames.get(id) ?? id);
  return { filename, versionId: version.id, revision: version.revision,
    sourceDraft: version.draft, nextDraft: parsed, changes };
}
export async function readQuotationEdtRoundtripExcel(
  file: File, context: QuotationExportContext,
): Promise<QuotationEdtImportPreview> {
  if (!/\.xlsx$/i.test(file.name)) {
    throw new Error('Selecciona un archivo XLSX corporativo exportado desde Kora.');
  }
  if (file.size <= 0 || file.size > MAX_EXCEL_BYTES) {
    throw new Error('El Excel debe tener contenido y pesar como máximo 10 MB.');
  }
  let book: XLSX.WorkBook;
  try {
    book = XLSX.read(await file.arrayBuffer(), {
      type: 'array', cellFormula: true, cellDates: false, WTF: true,
    });
  } catch {
    throw new Error('El archivo XLSX está corrupto o no puede abrirse.');
  }
  return previewQuotationEdtWorkbook(book, context, file.name);
}
