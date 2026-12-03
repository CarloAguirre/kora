/**
 * Variación del consumo de levantamiento entre la última revisión comercial
 * guardada y el consumo real aprobado del proyecto.
 * La ausencia de snapshot en versiones legacy equivale a 0 HH.
 */
export function quotationPhaseZeroHasChanged(
  savedHours: number | undefined | null,
  currentApprovedHours: number,
): boolean {
  if (!Number.isFinite(currentApprovedHours) || currentApprovedHours < 0) return true;
  const saved = savedHours ?? 0;
  if (!Number.isFinite(saved) || saved < 0) return true;
  return Math.round((saved + Number.EPSILON) * 100) !==
    Math.round((currentApprovedHours + Number.EPSILON) * 100);
}

/** Solo los borradores no transferidos usan las HH actuales en su preview.
 * Una versión enviada o aprobada mantiene el valor exacto aceptado por el cliente.
 */
export function quotationPhaseZeroForDisplay(input: {
  savedHours: number | undefined | null;
  currentApprovedHours: number | undefined | null;
  status: 'draft' | 'sent' | 'approved';
  transferred: boolean;
}): number {
  if (input.status === 'draft' && !input.transferred &&
      input.currentApprovedHours !== undefined &&
      input.currentApprovedHours !== null &&
      Number.isFinite(input.currentApprovedHours) &&
      input.currentApprovedHours >= 0) return input.currentApprovedHours;
  return input.savedHours ?? 0;
}
