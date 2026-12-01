# Kora 2.0 — I1: HH dinámicas de levantamiento antes del traspaso
**Fecha:** 2026-12-01  
**Rama:** `feature/calculadora-comisiones`  
**Roadmap:** `docs/ROADMAP_COTIZACIONES_IA_MEJORAS_ITERATIVAS_2026-12-01.md`  
**Estado:** implementado en código, pendiente validación local de usuario y CI (no se registró un run automático de esta rama).

## Regla comercial adoptada

- Mientras la versión está en **borrador** y **sin traspaso**, las HH de Fase 0 visibles provienen del `projects.used_hours` actual (HH aprobadas + ajustes autorizados ya integrados al consumo). No se suman HH pendientes ni rechazadas.
- La vista consulta el dato actual cada 30 segundos y lo muestra en la Fase 0 y el resumen de precio. **Guardar ajustes** incorpora la fotografía vigente y recalcula precios en backend, con una nueva revisión. **Descartar** no puede revertir consumo aprobado del proyecto.
- En la versión **enviada** o **aprobada** se conserva el histórico y el importe efectivamente comunicados al cliente. Si las HH aprobadas cambian después, se muestra una advertencia. Enviar, aprobar o traspasar una versión cuyo Fase 0 no coincide con el proyecto es rechazado en la API.
- Para horas posteriores al envío/aprobación se debe crear, revisar y volver a aprobar una nueva versión. El traspaso nunca cambia de forma silenciosa la cotización aprobada.
- Tras `quotation_transferred`, todas las versiones permanecen históricas. El consumo ya realizado no pasa a formar parte de las tareas nuevas de la EDT: solo suma a HH vendidas en la operación comercial inicial cuando se materializa.
- El snapshot Gemini `aiPoc.edt` no se modifica y las HH futuras siguen igual.

## Implementación

### Contratos compartidos

- `packages/contracts/src/estimation/quotation-phase-zero.ts`: comparación por centésima y valor efectivo para pantalla (borrador abierto vs versión bloqueada). Versiones legacy sin foto se interpretan como 0 hasta guardar.
- `quotation.contract.ts`: campo informativo `ProjectQuotation.currentPhaseZeroHours`, nunca se edita directamente ni cambia el JSON persistido de una versión.
- `packages/contracts/src/index.ts`: exporta las utilidades.

### Backend

`apps/api/src/modules/estimation/infrastructure/persistence/drizzle-quotation.repository.ts`

1. `getByProjectId` consulta `projects.usedHours` como lectura separada del histórico comercial.
2. `createDraft` siempre inicia con el consumo propio actual del proyecto, incluso cuando se copia una versión.
3. `updateDraft` toma `phaseZeroBillableHours` **exclusivamente del servidor** en una transacción bloqueada por proyecto, con precio recalculado mediante `calculateQuotation`.
4. `markSent`, `approveClient` y `transferApproved` comparan snapshot con consumo aprobado actual bajo lock de proyecto: si cambió, rechazan con `ConflictException` y guía de corrección.
5. `quotation-transfer-preview.ts`: hallazgo bloqueante `PHASE_ZERO_HOURS_CHANGED` al detectar una versión desactualizada.

### Frontend

- `QuotationWorkspacePage.tsx`: usa el valor vivo solo en borradores abiertos, calcula el monto previo al guardado sin modificar el `form.draft` de otras ediciones y muestra una acción de guardado. En versiones aprobadas conserva el snapshot.
- `QuotationCommercialSummary.tsx`: alerta visible al tener HH reales pendientes de consolidar.
- `QuotationCommercialLifecycleCard.tsx`: alerta y bloqueo de acciones de una versión enviada/aprobada que ya no concilia.
- `QuotationDraftSaveBar.tsx`: solo se puede descartar una edición del usuario, no las HH aprobadas por otra persona en el proyecto.
- `quotation.queries.ts`: actualización de consulta cotización y previsualización de traspaso cada 30 segundos mientras están activas.

## Escenarios de aceptación

1. Borrador nuevo con 12 HH aprobadas -> Fase 0 = 12, HH futuras EDT intactas.
2. Registrar y aprobar +5 HH en el proyecto: al refrescar/consulta periódica -> Fase 0 = 17; resumen comercial muestra el nuevo total y aviso «pendiente guardar». Si quedan 5 HH pendientes de aprobación, la cifra no cambia aún.
3. Guardar sin tocar ningún otro campo -> revisión +1; `draft.phaseZeroBillableHours` = 17; `netAmount` y `totalAmount` recalculados en API, al recargar persiste.
4. Intentar modificar Fase 0 manualmente mediante una petición de actualización -> servidor sustituye el valor por el consumo real, no acepta manipulaciones del cliente.
5. Marcar enviada y luego aprobar +3 HH adicionales -> versión enviada conserva 17, informa discrepancia y no admite aprobación hasta crear nueva versión.
6. Aprobar la versión con Fase 0 = 17 y luego aprobar +3 HH -> versión aprobada conserva 17; traspaso bloqueado sin mutaciones de equipos, módulos, hitos ni facturación; nueva versión se crea con 20.
7. Sin nuevas HH después de la aprobación -> traspaso utiliza exactamente las HH aprobadas.
8. El proyecto ya traspasado presenta Fase 0 histórica; HH posteriores afectan consumo operativo, no el presupuesto comercial anterior.
9. Revertir aprobación: el consumo vigente puede bajar; se detecta igualmente una diferencia, no se traspasa una versión con foto antigua.
10. Validar dos decimales y casos legacy sin `phaseZeroBillableHours`.

## Validaciones PowerShell

```powershell
cd C:\Users\carlo\Desktop\a\kora2.0
git status --short
git fetch kora
git switch feature/calculadora-comisiones
git merge --ff-only kora/feature/calculadora-comisiones
git rev-parse --short HEAD

pnpm --filter @kora/contracts build
pnpm --filter @kora/contracts exec vitest run src/estimation/quotation-phase-zero.spec.ts

pnpm --filter @kora/api typecheck
pnpm --filter @kora/api exec vitest run src/modules/estimation/domain/quotation-math.spec.ts src/modules/estimation/domain/quotation-transfer-preview.spec.ts

pnpm --filter @kora/web typecheck
pnpm --filter @kora/web exec vitest run src/modules/estimation/components/QuotationCommercialSummary.test.tsx src/modules/estimation/components/QuotationCommercialLifecycleCard.test.tsx src/modules/estimation/components/QuotationDraftSaveBar.test.tsx

pnpm --filter "@kora/api..." build
pnpm --filter "@kora/web..." build
git status --short
```

**Despliegue:** contiene cambios de API y frontend: reconstruir/reiniciar ambos servicios en el entorno destino al integrar. **No hay migración de BD.**

**Nota:** no efectuar pruebas de aprobación/traspaso sobre una cotización con ejecución o facturación productiva. Usar registros de QA.
