# Roadmap — Cotizaciones IA: edición, trazabilidad y reimportación EDT

**Fecha de auditoría:** 2026-12-01  
**Rama:** `feature/calculadora-comisiones`  
**HEAD de referencia:** `30de3154d4621dd9c5384c27ee540deefd7444a3` (puede avanzar)  
**Estado:** I1–I7 validadas por el usuario; I8 implementada en código y pendiente validación local. Roadmap funcional completado en la rama; no se registró CI automático.
**I1 entrega:** `docs/IMPLEMENTACION_COTIZACION_IA_I1_HH_FASE0_DINAMICAS_2026-12-01.md`.
**I2 entrega:** `docs/IMPLEMENTACION_COTIZACION_IA_I2_NOMBRES_FASES_2026-12-01.md`.
**I3 entrega:** `docs/IMPLEMENTACION_COTIZACION_IA_I3_EDICION_NUMERICA_2026-12-01.md`.
**I4 entrega:** `docs/IMPLEMENTACION_COTIZACION_IA_I4_DESCRIPCIONES_TAREAS_2026-12-01.md`.
**I5 entrega:** `docs/IMPLEMENTACION_COTIZACION_IA_I5_ROADMAP_SEMANAS_2026-12-01.md`.
**I6 entrega:** `docs/IMPLEMENTACION_COTIZACION_IA_I6_HISTORIAL_DESHACER_REHACER_2026-12-01.md`.
**I7 entrega:** `docs/IMPLEMENTACION_COTIZACION_IA_I7_IMPORTACION_EDT_XLSX_2026-12-01.md`.
**I8 entrega:** `docs/IMPLEMENTACION_COTIZACION_IA_I8_TOOLTIPS_EXPLICATIVOS_2026-12-01.md`.

## Objetivo y restricciones

Mejorar la cotización IA antes de su traspaso operativo, manteniendo la EDT original de Gemini como evidencia inmutable, separando horas históricas y horas futuras, y preservando la conciliación por WBS × perfil. Los cambios se implementan uno por uno y se validan en la rama indicada.

**Invariantes:**
- No mutar `draft.aiPoc.edt`; registrar ediciones en las capas comerciales del borrador.
- Ningún cambio debe traspasarse al proyecto, modificar facturación o aprobar una cotización automáticamente.
- No crear HH ni duplicar las de Fase 0 dentro de la EDT futura; respetar aprobadas y ajustes históricos según reglas vigentes.
- Una cotización transferida permanece cerrada. Si cambia el importe después de aprobación comercial, exigir nueva revisión/aprobación; jamás revalorizar silenciosamente una versión aprobada.
- Validar igualmente en frontend y backend los casos donde exista persistencia o cambio de precio, y mantener el control de revisión optimista.
- No sortear reglas de negocio para guardar/traspasar: el historial de la UI puede mostrar una versión inválida recuperada, pero guardar o transferir exige validación.
- Reusar los contratos, replanificación de dotación y conciliación actuales; no duplicar motores.

## Hallazgos confirmados en código

1. **Fase 0 congelada:** `drizzle-quotation.repository.ts` al crear un borrador fija `phaseZeroBillableHours` con `projects.usedHours` y al editar preserva el valor previo. `QuotationWorkspacePage.tsx` solo inicializa las versiones antiguas sin foto; `QuotationCommercialSummary.tsx` toma prioritariamente esa foto, por eso no crece aunque se aprueben nuevas HH. `quotation-math.ts` suma el valor fijo al costo; `transferApproved` aplica controles sobre Fase 0. Requiere coherencia de extremo a extremo, no solo cambiar una etiqueta.
2. **Espacios en nombre de fase:** `QuotationPhaseWorkspace.tsx` controla `value={visibleName}` y llama `editStage` en cada `onChange`; el draft pasa por `reconcilePocCommercialDraft` y esquemas `nonEmptyTrimmed`, perdiendo espacios finales intermedios. `withQuotationEdtStageSetting` también valida nombre no vacío. Requiere texto local temporal y commit con blur/Enter.
3. **Roadmap sin semanas intermedias:** `QuotationPhaseWorkspace.tsx` dibuja las barras con `startWeek/durationWeeks`, pero `.axis` solo pinta “Semana 1” y “Semana N”. No cambiar la escala de cálculo ni inventar fechas.
4. **Descripción de tareas disponible pero sin mostrar:** `referenceTasksForPhase` ya produce `description`, heredada de `quotationEdtAssignments` (puede ser específica del perfil). `QuotationPhaseWorkspace` solo presenta nombre/equipo/HH/fija/eliminar. Los contratos `edtTaskNames` y `edtCommercialTasks` no incluyen hoy edición persistible de descripción. Se necesita overlay compatible con WBS × perfil.
5. **Excel consolidado diferente del importador actual:** `QuotationWorkspacePage` exporta XLSX mediante `downloadQuotationExcel`; `quotation-export-template.ts` aplica una plantilla corporativa y hoja `EDT_Detalle` con WBS, Tramo, Fase, Módulo, Actividad, Perfil, Equipo, cinco columnas de roles, HH base y Descripción específica. `readQuotationTaskExcel` solo importa una plantilla sencilla para **agregar** tareas a una fase; no sirve directamente para reconciliar cambios/eliminaciones del archivo corporativo.
6. **Pérdida de estado tras replanificar:** las modificaciones de dotación o duración pasan por `replanQuotationEdtForWorkforce`, `alignQuotationEdtTeamsWithSchedule`, `reconcilePocCommercialDraft`, y se actualiza `form.draft` sin historial de acciones. Reagregar el equipo/colaborador no invierte necesariamente las transformaciones anteriores.
7. **Inputs rígidos:** `QuotationTeamsWorkspace` usa `type="number"` y validación de entero en cada tecla para colaboradores, por lo que el estado intermedio vacío se rechaza. Duración también se recalcula en cada pulsación. `QuotationWeekInput` ya usa el patrón adecuado de texto temporal + commit; `QuotationCapacityInput` todavía usa input numérico.
8. **Ayudas dispersas:** hay `title` en algunos campos, pero no una guía consistente y accesible por columna/acción.

## Orden de ejecución propuesto

| Iteración | Alcance | Prioridad | Esfuerzo orientativo | Dependencias |
|---|---|---|---|---|
| **I1** | HH de levantamiento dinámicas mientras no se traspase; cierre comercial seguro | P0 | 1.5–3 días | API, presupuesto, tests |
| **I2** | Corregir escritura natural de títulos de fases, incluido espacio y pegado | P0 | 0.5–1 día | Ninguna |
| **I3** | Inputs numéricos naturales en equipo y módulos; limpiar, escribir, confirmar | P1 | 1–2 días | Reusar patrón I2 |
| **I4** | Descripción visible y editable de tareas por WBS × perfil; guardar/exportar | P1 | 1.5–3 días | Contratos, conciliación |
| **I5** | Cabecera semanal en Roadmap preliminar, alineada con barras | P1 | 0.5–1 día | Ninguna |
| **I6** | Historial local de cambios, Deshacer/Rehacer y restauración de equipos | P1 | 2–3 días | Capturar cambios I1–I4 |
| **I7** | Importar XLSX consolidado exportado, validar estructura y previsualizar diff atómico | P0 funcional | 3–5 días | I4 e I6; control de revisión |
| **I8** | Tooltips y ayudas consistentes por sección/columna | P2 | 0.5–1.5 días | UI estabilizada |

Estos rangos son estimaciones de ingeniería iniciales, no compromisos de entrega. Revisar cada uno después de las pruebas.

### I1 — Horas de levantamiento hasta traspaso

**Implementación:** definir un valor histórico efectivo de cotización a partir del consumo aprobado actual del proyecto mientras el borrador siga abierto y no se haya traspasado. Alinear Fase 0, resumen comercial, preflight/preview, exportaciones XLSX/PPTX, cálculos backend y persistencia. En cada guardado de borrador, API toma el valor autorizado (no confiar en un número enviado por navegador) y recalcula precios. Al cambiar después de una aprobación o envío, evitar revalorización silenciosa: mostrar diferencia y requerir nueva revisión comercial según estado. Al traspasar, congelar Fase 0. No duplicarla al crear fases operativas.

**Aceptación:** ejemplo 12 HH aprobadas -> otras +5 HH aprobadas -> 17 HH históricas visibles y valor comercial actualizado antes de cerrar; 5 HH pendientes no se cobran mientras sigan pendientes. Guardar/reabrir/exportar/traspasar coherentes. No cambiar futuras HH EDT. Documentar el caso de ajustes históricos y cambios post-aprobación.

**Archivos:** `drizzle-quotation.repository.ts`, `QuotationWorkspacePage.tsx`, `QuotationCommercialSummary.tsx`, `quotation-math.ts`, `quotation-transfer-preview.ts`, contratos/test de cotizaciones.

### I2 — Nombre de fase con espacios

**Implementación:** input local controlado temporalmente; aplicar al salir del campo o Enter y validar nombres al commit, no al pulsar cada espacio. Escape descarta la edición sin replanificar. Distinguir nombres originales Gemini y comerciales.

**Aceptación:** escribir `Diseño de solución e integración`, insertar y borrar espacios, pegar, editar a mitad, usar acentos y conservar el nombre al guardar y recargar. Nombre vacío informa error sin corromper la fase.

### I3 — Entradas numéricas naturales

**Implementación:** campo reutilizable `input type="text" inputMode="numeric/decimal"`, raw string y commit en blur/Enter; no enviar `NaN` ni cero transitorio. Suprimir spinner nativo y mantener límites/incrementos y corrección visual. Aplicar a colaboradores, duraciones, HH de fase/tarea y capacidades donde corresponda.

**Aceptación:** seleccionar el contenido, Backspace/Supr y escribir 12 o 0,5 sin que cada carácter dispare replanificación; valores fuera de rango muestran error/rollback al commit; sin cambios espurios.

### I4 — Descripciones de tarea visibles/editables

**Implementación:** columna `Descripción` en la tabla de asignaciones WBS × perfil, con celda compacta de varias líneas, edición explícita y guardado en overlay comercial (p. ej. `edtTaskDescriptions` por WBS+role y `description` en tarea `KT-`). `quotationEdtAssignments` resolverá el overlay sin mutar el original IA. Mostrar la descripción específica por rol si existe; preservar distintas descripciones de un mismo WBS.

**Aceptación:** ver, editar, guardar, recargar y exportar nueva descripción; conservar original Gemini para trazabilidad; sin pérdida por editar horas/equipo o regenerar planificación.

### I5 — Semanas en cabecera de Roadmap

**Implementación:** eje superior compartido con las barras. Etiquetas `S1`, `S2`, ... en horizontes breves; intervalos `S1`, `S5`, `S9` ... con marcas o grid semanal alineado en horizontes largos; scroll horizontal o etiquetas reducidas en móvil. La escala continúa en semanas relativas, incluidas las medias semanas.

**Aceptación:** si la fase arranca en S3 y dura 4 semanas, la barra comienza bajo S3 y termina en S6; sin desfases al replanificar, añadir, editar o quitar fases.

### I6 — Restauración exacta y Deshacer/Rehacer

**Implementación:** snapshots por acción sobre la forma completa `Form` y `draft`, con `undoStack`/`redoStack` acotados por versión/revisión. No capturar cada tecla (solo commits). Restauración/reselección de equipo con snapshot previo si aún es compatible; cuando no, ofrecer Deshacer explícito. Si restaurar deja el modelo incompatible con validaciones actuales, **permitir visualizar el snapshot y señalar el bloqueo**, pero impedir guardar/traspasar hasta resolverlo. No usar el historial para eludir el backend. Definir comportamiento al guardar, cambiar versión y descartar.

**Aceptación:** partiendo de distribución A, reducir dotación produce B, Deshacer restaura A exactamente (incluidos nombres, HH, asignaciones, ventanas y settings); Rehacer vuelve a B; activar/desactivar equipo sin tareas conserva atributos cuando es compatible. El snapshot de IA no se reescribe.

### I7 — Importación inversa de Excel consolidado

**Implementación:** botón `Importar` junto a `Exportar` (solo borrador editable y no transferido); aceptar exclusivamente `.xlsx` corporativo exportado. Incorporar al exportador una huella/metadata de contrato, versión y revisión para el roundtrip; evaluar compatibilidad con exportaciones anteriores por estructura o exigir reexportación explícitamente. Validar **todas** las hojas esperadas para ese libro, encabezados y columnas críticas, nombres, identificación única WBS×perfil, tipos numéricos, HH positivas, coherencia de filas, tamaño, referencias y version/revision. Una hoja opcional solo es omitible si el exportador de esa versión no la generaba. Tratar un WBS ausente de todas sus filas como exclusión de actividad; una fila de perfil ausente se reporta como conflicto o requiere regla explícita, nunca se elimina de forma ambigua. Producir preview de altas/bajas, HH, equipo, nombre y descripción; aceptar explícitamente **una sola transacción lógica** en `form.draft`, validando y conciliando completo antes de habilitar guardar. `aiPoc.edt` intacto.

**Aceptación:** exportar -> editar nombre/descripcion/HH/eliminar actividad completa -> reimportar -> revisar diff -> aceptar -> guardar -> reexportar reproduce los cambios. Hoja eliminada, orden incompatible, WBS duplicado, celda corrupta, versión ajena, revision desactualizada o HH inválidas = rechazo explicativo y **cero** cambios en el borrador. No importar datos de las hojas informativas como si fueran fuente operativa.

### I8 — Tooltips

**Implementación:** icono de ayuda accesible junto a títulos/encabezados y ayuda contextual reutilizable. Priorización: “Colaboradores (incluye líder solo cuando corresponda a la dotación definida)”, HH de referencia vs HH EDT, % dedicación, capacidad 40HH/semana, Fase 0, semanas relativas, Fija, traspaso, aceptación IA, actividades multi-perfil, Importar/Exportar. Confirmar reglas antes de prometer que una dotación incluye al líder; los tooltip deben describir lo que efectivamente calcula Kora.

**Aceptación:** accesible con hover, foco/teclado, consistente en escritorio/móvil, sin tapar inputs ni representar reglas distintas del backend.

## Estrategia por iteración

1. Registrar baseline de rama y estado Git limpio, comparar comportamiento con tests ya existentes.
2. Implementar **solo una iteración** en `feature/calculadora-comisiones`; no tocar otros módulos salvo contratos/API involucrados.
3. Añadir tests unitarios y de integración de la iteración; compilar contratos; correr typecheck Web/API si aplica; ejecutar pruebas específicas.
4. Registrar commit(s) y resultado real de CI (distinguir fallos previos de regresiones); entregar comandos `git fetch kora`, `git switch`, `git merge --ff-only` y comandos focalizados de validación PowerShell.
5. Probar manualmente con borrador de QA, sin transferir a proyecto productivo. Pasar a la siguiente iteración tras la revisión funcional.

## Decisión inicial

**Primera iteración propuesta: I1 — horas de levantamiento dinámicas**, por ser una inconsistencia de presupuesto y monto. I2 y I3 son fixes de UX más pequeños y pueden adelantarse si se prefiere validar la interfaz antes de la regla comercial.

## Referencias auditadas

- `apps/web/src/modules/estimation/pages/QuotationWorkspacePage.tsx`
- `apps/web/src/modules/estimation/components/QuotationPhaseWorkspace.tsx` y `.module.css`
- `apps/web/src/modules/estimation/components/QuotationTeamsWorkspace.tsx`
- `apps/web/src/modules/estimation/components/QuotationCommercialSummary.tsx`
- `apps/web/src/modules/estimation/components/QuotationWeekInput.tsx`, `QuotationCapacityInput.tsx`
- `apps/web/src/modules/estimation/lib/quotation-task-excel.ts`, `quotation-export.ts`, `quotation-export-template.ts`
- `packages/contracts/src/estimation/quotation.contract.ts`, `quotation-edt-task-planning.ts`, `quotation-edt-adjustments.ts`
- `apps/api/src/modules/estimation/infrastructure/persistence/drizzle-quotation.repository.ts`
- `apps/api/src/modules/estimation/domain/quotation-math.ts`, `quotation-transfer-preview.ts`
- `docs/KORA_COTIZACIONES_CIERRE_Y_TRASPASO_SEGURO_2026-11-09.md`

**Sin migraciones en esta entrega de documentación.** Las necesidades de migración de código o BD se determinan en cada implementación; hay capacidad de extender JSON de borrador sin nueva tabla para overlays e historial no persistido.
