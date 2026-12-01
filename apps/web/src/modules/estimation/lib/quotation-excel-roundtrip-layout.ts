import type { QuotationEdtAssignment } from '@kora/contracts';

export const KORA_EDT_XLSX_SCHEMA = 'kora.quotation.edt.roundtrip.v1';
export const KORA_EDT_HEADERS_START = [
  'WBS', 'Tramo', 'Fase', 'Módulo', 'Submódulo',
  'Actividad / entregable', 'Fuente', 'Perfil', 'Equipo Kora',
] as const;
export const KORA_EDT_HEADERS_END = ['HH base', 'Descripción específica'] as const;
export const KORA_EDT_HEADER_ROW = 4;
export const KORA_EDT_FIRST_DATA_ROW = 5;
export const KORA_EDT_COLUMN_COUNT = 16;

export function quotationExcelRoleSlots(roles: readonly string[]): string[] {
  return roles.length > 5 ? [...roles.slice(0, 4), 'Otros perfiles'] : [...roles];
}

export function quotationExcelHeaders(details: readonly Pick<QuotationEdtAssignment, 'role'>[]): string[] {
  const roles = [...new Set(details.map((row) => row.role))];
  const slots = quotationExcelRoleSlots(roles);
  return [...KORA_EDT_HEADERS_START, ...Array.from(
    { length: 5 }, (_, index) => slots[index] ?? '—',
  ), ...KORA_EDT_HEADERS_END];
}

export function quotationExcelRoleColumn(role: string, slots: readonly string[]): number {
  const index = slots.indexOf(role);
  return index >= 0 ? 9 + index : 13;
}

export function quotationExcelRowKey(wbs: string, role: string): string {
  return JSON.stringify([wbs, role]);
}

/** Checksum de estructura, no firma criptográfica; se combina con
 * identificadores y revisión persistida para detectar exportaciones stale.
 * Nunca se usa para autorizar cambios ni reemplazar validaciones del backend.
 */
export function quotationExcelStructureHash(
  details: readonly Pick<QuotationEdtAssignment, 'wbs' | 'role' | 'stageCode' | 'module'>[],
): string {
  const canonical = details.map((row) => JSON.stringify([
    row.wbs, row.role, row.stageCode ?? '', row.module,
  ])).sort().join('\n');
  let result = 2166136261;
  for (let i = 0; i < canonical.length; i++) {
    result ^= canonical.charCodeAt(i);
    result = Math.imul(result, 16777619);
  }
  return (result >>> 0).toString(16).padStart(8, '0');
}

export type QuotationExcelIdentity = {
  schema: string;
  versionId: string;
  revision: number;
  sheets: string[];
  fingerprint: string;
  rowCount: number;
};

export function quotationExcelIdentity(
  version: { id: string; revision: number },
  details: readonly Pick<QuotationEdtAssignment, 'wbs' | 'role' | 'stageCode' | 'module'>[],
  sheets: Iterable<string>,
): QuotationExcelIdentity {
  return {
    schema: KORA_EDT_XLSX_SCHEMA,
    versionId: version.id,
    revision: version.revision,
    sheets: [...sheets].sort(),
    fingerprint: quotationExcelStructureHash(details),
    rowCount: details.length,
  };
}

/** OOXML defined names are hidden from the worksheet grid. */
export const KORA_EDT_METADATA_NAMES = {
  schema: '_KORA_RT_SCHEMA',
  versionId: '_KORA_RT_VERSION',
  revision: '_KORA_RT_REVISION',
  sheets: '_KORA_RT_SHEETS',
  fingerprint: '_KORA_RT_STRUCTURE',
  rowCount: '_KORA_RT_ROWS',
} as const;
