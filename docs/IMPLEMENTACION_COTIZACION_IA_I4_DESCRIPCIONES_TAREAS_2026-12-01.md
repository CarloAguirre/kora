# Kora 2.0 — I4: Descripciones editables de tareas EDT

**Fecha:** 2026-12-01  
**Rama:** `feature/calculadora-comisiones`  
**Roadmap:** `docs/ROADMAP_COTIZACIONES_IA_MEJORAS_ITERATIVAS_2026-12-01.md`  
**Estado:** implementado en GitHub, pendiente validar TypeScript, Vitest y compilaciones en local (no se registra CI automático en esta rama).

## Alcance funcional

En el desglose de tareas de cada fase de la cotización IA, se añadió una columna **Descripción detallada** inmediatamente después de **Tarea**. Cada asignación **WBS × perfil** dispone de su propio editor multilínea; su texto viene de `roleEffort.taskDescription` cuando Gemini genera un detalle particular del perfil y, de lo contrario, de `task.description`.

- Se puede leer el texto entero mediante campos multilínea que se amplían y permiten scroll/resize; los enlaces quedan visibles como texto para seleccionar/copiar.
- El texto se modifica localmente mientras se escribe. **Salir del campo** o pulsar **Ctrl/Cmd+Enter** confirma la modificación y actualiza el borrador. **Escape** cancela. Enter normal inserta saltos de línea.
- El editor sigue el modo comercial: si la versión no es editable, se muestra **readonly**, con fondo blanco y texto seleccionable.
- Las ediciones de tareas Gemini se registran como `edtTaskDescriptions: [{ wbs, role, description }]` en el JSON del borrador; el artefacto original `aiPoc.edt` es **inmutable**.
- La descripción de una tarea comercial `KT-` se guarda en su registro opcional `edtCommercialTasks[].description`. Las cotizaciones existentes sin esta propiedad siguen siendo compatibles.
- Los textos pueden quedar vacíos explícitamente (elimina descripción comercial), admiten hasta **4000 caracteres** y mantienen saltos de línea internos. Restaurar el texto original elimina el override específico.
- Los ajustes se validan contra WBS y perfil reales: se rechazan registros huérfanos o duplicados. Al excluir una actividad se eliminan también sus overrides de descripción.
- Las HH, equipos, asignaciones, tareas fijas, fases y fechas no cambian. `reconcilePocCommercialDraft` y las redistribuciones conservan las ediciones descriptivas.
- Tanto la exportación comercial `buildQuotationWorkbook` como el Excel corporativo formateado `EDT_Detalle` consumen `quotationEdtAssignments`; ahora incluyen las descripciones comerciales efectivas, diferenciadas por perfil.

**Fuera de esta iteración:** I7 (importar de vuelta el Excel consolidado, detectar diferencias, eliminaciones de hojas, conflictos y reemplazos atómicos). No se modifica el importador sencillo de tareas por fase.

## Cambios técnicos

### Contratos y persistencia
- `packages/contracts/src/estimation/quotation.contract.ts`: `edtTaskDescriptions` y `description` opcional de tareas comerciales.
- `packages/contracts/src/estimation/quotation-edt-task-planning.ts`: validación de identidades WBS × perfil, proyección efectiva, método `withQuotationTaskDescription`, limpieza de overrides tras exclusión y extensión de `patchQuotationCommercialTask`.
- `packages/contracts/src/estimation/quotation-edt-task-planning.spec.ts`: persistencia Zod/JSON, perfiles distintos, descripciones vacías, restauración, límites, tareas comerciales, exclusión y evidencia Gemini intacta.

### Frontend
- `apps/web/src/modules/estimation/components/QuotationPhaseWorkspace.tsx`: nueva columna y callback `onEditTaskDescription`.
- `apps/web/src/modules/estimation/components/QuotationTaskDescriptionInput.tsx` y test: textarea diferido, teclado, readonly.
- `apps/web/src/modules/estimation/components/QuotationPhaseWorkspace.module.css`: grilla horizontal de seis columnas, textarea blanco multilínea.
- `apps/web/src/modules/estimation/pages/QuotationWorkspacePage.tsx`: invoca el método compartido y reutiliza la conciliación/guardado actuales.
- `apps/web/src/modules/estimation/components/QuotationPhaseWorkspace.test.tsx`: nueva columna, interacción y tareas comerciales.
- `apps/web/src/modules/estimation/lib/quotation-export.test.ts`: el Excel conserva las HH y exporta la descripción actualizada en el perfil correcto.

## Matriz mínima de aceptación

1. Abrir cotización IA con 2 perfiles en el mismo WBS, uno de Desarrollo y otro QA: cada fila muestra su descripción generada, aunque compartan actividad.
2. Editar la descripción de QA, escribir un párrafo y una URL; confirmar con blur/Ctrl+Enter. El texto de Desarrollo se conserva. La edición deja el borrador pendiente de guardar.
3. Guardar, salir y volver a la cotización: la descripción editada sigue presente, sin cambiar HH, roles o etapas.
4. Cambiar horas, colaboradores, equipo y duración del proyecto y verificar que la descripción comercial siga intacta.
5. Vaciar completamente la descripción y confirmar: se guarda un texto vacío explícito; copiar exactamente la descripción de Gemini otra vez elimina el override.
6. Crear tarea comercial nueva `KT-`, añadir su descripción, guardar y reabrir: persiste correctamente.
7. Excluir una actividad: sus descripciones editadas se quitan del presupuesto sin mutar Gemini ni dejar registros huérfanos.
8. Exportar el Excel consolidado: la hoja `EDT_Detalle`, columna **Descripción específica**, contiene el texto editado por perfil; las HH siguen iguales.
9. Abrir una versión enviada, aprobada o transferida: descripción legible y seleccionable, pero sin edición.
10. Enviar texto mayor a 4000 caracteres o un perfil/WBS inexistente directamente a contratos/API: se rechaza.

## Integración y validación (PowerShell)

```powershell
cd C:\Users\carlo\Desktop\a\kora2.0
git status --short
git fetch kora
git switch feature/calculadora-comisiones
git merge --ff-only kora/feature/calculadora-comisiones
git rev-parse --short HEAD
git status --short

pnpm --filter @kora/contracts build
pnpm --filter @kora/contracts exec vitest run src/estimation/quotation-edt-task-planning.spec.ts
pnpm --filter @kora/api typecheck
pnpm --filter @kora/web typecheck
pnpm --filter @kora/web exec vitest run src/modules/estimation/components/QuotationTaskDescriptionInput.test.tsx src/modules/estimation/components/QuotationPhaseWorkspace.test.tsx src/modules/estimation/lib/quotation-export.test.ts

pnpm --filter "@kora/api..." build
pnpm --filter "@kora/web..." build
```

## Implementación y despliegue

No hay **migración SQL**: la tabla de cotizaciones ya guarda un JSON validado por Zod. **Sí deben compilarse y desplegarse API + frontend**, ya que el esquema compartido cambia y el backend debe aceptar el nuevo campo durante el guardado.

No se modifican cotizaciones que ya estén enviadas, aprobadas o transferidas; el modo de edición existente permanece restringido a borradores aptos. No realizar pruebas de traspaso o envío en producción.
