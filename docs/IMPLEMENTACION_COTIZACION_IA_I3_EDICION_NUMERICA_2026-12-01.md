# Kora — I3: edición natural de números en cotizaciones IA

**Fecha:** 2026-12-01  
**Rama:** `feature/calculadora-comisiones`  
**Roadmap:** `docs/ROADMAP_COTIZACIONES_IA_MEJORAS_ITERATIVAS_2026-12-01.md`  
**Estado:** implementado en GitHub, pendiente pruebas de ejecución local. No se observó ejecución automática de CI para esta rama.

## Objetivo

Eliminar la dependencia de los controles nativos `type="number"` con spinner y los recalculos por cada pulsación en la edición de cotizaciones IA, especialmente en **Equipos → Por equipo / Por fases y módulos** y en el desglose de HH de tareas.

## Cambios implementados

- Nuevo `QuotationNumericInput.tsx`: editor numérico reutilizable con `type="text"`, `inputMode="numeric" / "decimal"`, cadena temporal controlada, confirmación en **blur/Enter**, cancelación en **Escape**, validación min/max y decimales al confirmar. La eliminación temporal mediante **Supr/Backspace**, selección completa y pegado no actualiza la planificación mientras se escribe.
- Colaboradores de equipos activos e inactivos manuales: enteros entre **1 y 100**, sin recálculo en cada tecla.
- Colaboradores de perfiles IA pendientes: mismo comportamiento, conservando su asociación cuando corresponda.
- Duración de equipo con EDT IA: enteros entre **1 y 520**; mantiene la validación de `replanQuotationEdtForWorkforce`.
- Duración de equipo manual: de **0 a 520**, con hasta 2 decimales; sin nueva lógica de replanificación.
- Capacidad semanal y dedicación: `QuotationCapacityInput.tsx` ahora reutiliza el editor nuevo, preservando el vínculo 40 HH = 100 % y el flujo de confirmación por WBS×perfil.
- HH totales de equipo/fase: `QuotationGroupHoursInput.tsx` ahora no muestra spinner ni recalcula en valores intermedios; confirma totales de 0 a 1.000.000 HH y hasta 2 decimales.
- HH de tareas WBS×perfil: `QuotationPhaseWorkspace.tsx` utiliza el mismo editor, aceptando coma decimal (p. ej. `15,5`), con mínimo **0,01 HH** y respetando tareas `Fija` deshabilitadas.
- `Valor HH` comercial: nuevo `QuotationHourlyRateInput.tsx`, de 0 a 1.000.000.000 y hasta 4 decimales. **Solo este campo** permite confirmar un valor vacío como `null` (tarifa comercial pendiente). Se elimina el spinner.
- Si la edición dispara un diálogo de redistribución, el campo sigue mostrando el número realmente aplicado. Cancelar el diálogo no deja un valor visual ficticio.
- Datos legados con más precisión que la nueva entrada se conservan al abrir y cerrar un campo sin modificarlo.
- Fase 0 de levantamiento, cálculos de EDT, reglas de distribución, snapshots originales IA y modelos de datos **no** fueron cambiados.

### Pruebas agregadas/actualizadas

- `QuotationNumericInput.test.tsx`: Supr, entrada temporal vacía, coma decimal, enteros, límites, notación exponencial inválida, Enter/Escape y actualización externa.
- `QuotationHourlyRateInput.test.tsx`: decimales con coma, borrado válido a `null`, valores inválidos y Escape.
- `QuotationTeamsWorkspace.test.tsx`: colaboradores y duración se confirman únicamente al salir; equipos manuales inactivos pueden editarse; se actualizan consultas de `spinbutton` a `textbox`.
- `QuotationGroupHoursInput.test.tsx`: totales de HH con callback atómico, con Enter/Escape.
- `QuotationPhaseWorkspace.test.tsx`: horas de tarea permiten vaciar temporalmente y escribir `15,5` antes de confirmar.

## Validación local (PowerShell)

```powershell
cd C:\Users\carlo\Desktop\a\kora2.0
git status --short
git fetch kora
git switch feature/calculadora-comisiones
git merge --ff-only kora/feature/calculadora-comisiones
git rev-parse --short HEAD
git status --short

pnpm --filter @kora/contracts build
pnpm --filter @kora/web typecheck
pnpm --filter @kora/web exec vitest run src/modules/estimation/components/QuotationNumericInput.test.tsx src/modules/estimation/components/QuotationHourlyRateInput.test.tsx src/modules/estimation/components/QuotationTeamsWorkspace.test.tsx src/modules/estimation/components/QuotationGroupHoursInput.test.tsx src/modules/estimation/components/QuotationPhaseWorkspace.test.tsx
pnpm --filter "@kora/web..." build
```

**Verificación funcional mínima:**

1. Abrir una cotización editable en `Por equipo`. En colaboradores de Desarrollo, seleccionar `2`, borrar con Supr y escribir `12`. Mientras el control conserva foco NO debe replanificarse la EDT; al perder foco, sí debe replanificarse.
2. Cambiar duración de un equipo IA, borrar el valor, introducir `15`, confirmar; un `0` o `1,5` en plazo IA se rechaza y vuelve al valor anterior.
3. En `Por fases y módulos`, borrar y escribir colaboradores con el mismo comportamiento. Una tarea de 15 HH acepta `15,5` y no actualiza el desglose hasta salir del campo; una tarea `Fija` sigue bloqueada.
4. Cambiar HH totales de equipo: se abre la confirmación de redistribución si corresponde. Cancelar debe mostrar exactamente las HH anteriores.
5. En una cotización manual, capacidad 40 HH/sem acepta `35,5` y dedicación acepta `75,5` conforme a validaciones actuales. Los campos muestran bordes/errores en entradas inválidas.
6. En `Valor HH`, `0,62` y `0,6255` son válidos; borrar el campo y confirmar deja la tarifa pendiente. El precio comercial sólo se recalcula después del commit.
7. Confirmar que guardar y recargar conserva los cambios y no altera las HH de Fase 0 o snapshots Gemini.

**Impacto de despliegue:** solo frontend (sin migración de BD ni reinicio de API).

**Alcance:** enfocado en los números del editor superior de equipo, módulos, tareas y tarifa HH. Los controles de costos externos y porcentajes del plan comercial se conservan, al tratarse de otra sección con reglas propias.
