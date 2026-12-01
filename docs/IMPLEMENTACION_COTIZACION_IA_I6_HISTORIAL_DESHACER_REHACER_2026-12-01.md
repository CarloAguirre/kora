# Kora 2.0 — I6: historial y restauración exacta de cotizaciones

**Fecha:** 2026-12-01  
**Rama:** `feature/calculadora-comisiones`  
**Roadmap:** `docs/ROADMAP_COTIZACIONES_IA_MEJORAS_ITERATIVAS_2026-12-01.md`  
**Estado:** código y pruebas publicados en GitHub; pendiente TypeScript, Vitest y compilación en el entorno local. No hubo ejecución automática de CI en esta rama.

## Problema resuelto

Al reducir la dotación de un equipo IA (por ejemplo, de 3 a 2 personas), Kora replanifica el calendario y puede modificar ventanas, duraciones, HH de supervisión TL-GOV y otros campos derivados. Si posteriormente se aumenta otra vez la dotación de 2 a 3, **recalcular** no garantiza recuperar exactamente los mismos valores del momento anterior. En cotizaciones manuales, desactivar un equipo además quitaba sus HH por fase y reactivarlo creaba una configuración por defecto.

## Diseño de la solución

### Historial del formulario completo

- Nuevo reducer puro `quotation-edit-history.ts`, integrado mediante `useQuotationEditHistory.ts` en `QuotationWorkspacePage.tsx`.
- **Un snapshot completo del formulario** por cada acción comercial: nombre de versión, tarifa, moneda, impuestos y borrador íntegro (equipos, colaboradores, HH, ventanas, tareas, configuración, descripciones y ajustes).
- Deshacer restaura el snapshot sin llamar al motor de replanificación, sin volver a Gemini y sin reescribir la evidencia inmutable `aiPoc.edt`. Rehacer permite regresar al resultado posterior.
- Los cambios textuales consecutivos con foco en el mismo input se agrupan para no generar una entrada por carácter. Cambiar de foco inicia una nueva entrada.
- Límite conservador de **40 acciones previas**, con sus correspondientes posibilidades de rehacer. Cuando se aplica una edición después de deshacer, la rama de Rehacer se invalida.
- `dirty` se calcula desde **la diferencia real entre el formulario actual y la versión base**, no por el simple hecho de haber disparado un evento. Si se vuelve exactamente al estado guardado, desaparece el guardado pendiente.
- **Guardar** correctamente, **descartar**, **seleccionar otra versión o revisión** y **crear otra versión** sustituyen la línea base y limpian el historial. No se mezclan versiones.
- El historial vive exclusivamente en memoria de la vista: **no sobrevive recargar la página, cerrar la pestaña o cambiar de sesión**. No guarda nada en la API ni exige migración de BD.
- El modo enviado, aprobado o transferido permanece solo lectura. El historial no concede permisos de edición.

### Recuperación automática cuando se vuelve a sumar una persona

Cuando un equipo en la EDT cambia de 3 → 2 → 3 colaboradores:
1. Se busca en el historial el snapshot **más reciente** con esa cantidad de personas para ese equipo.
2. Se comparan los campos **ajenos al cálculo automático**, incluidas ediciones de actividades, exclusiones, descripciones, roles, configuración comercial, equipo y horas manuales de WBS no TL-GOV. Los nombres comerciales de fases y los cambios a calendario de referencia también protegen contra regresiones.
3. Si son compatibles, **se restaura el borrador exacto**, incluidas las ventanas, HH de líder TL-GOV, equipo, carga, fase y todas las demás estructuras, **sin invocar nuevamente el motor de replanificación**.
4. Si hubo cambios posteriores ajenos a la dotación, **no** se pisa el trabajo del usuario; se utiliza la replanificación vigente y se mantiene disponible Deshacer para reconstruir estados anteriores.

### Recuperación al desactivar y reactivar un equipo

- Equipo IA sin tareas: al reactivarlo se intentan recuperar sus colaboradores, duración, jornada y dedicación, respetando la regla vigente de no retirar equipos con tareas.
- Cotización manual: además se recuperan las **HH distribuidas por fase** solo cuando el resto de los equipos y de las fases siguen intactos. Si algo relevante cambió, se recupera la configuración del equipo sin sobrescribir las HH posteriores y se informa que Deshacer permite volver exactamente a una versión anterior.
- Si el equipo no aparece en el historial, mantiene la creación manual estándar.

### Restauración de estados que incumplen reglas

- **Deshacer/Rehacer no ejecutan validación, conciliación ni replanificación**: pueden mostrar un snapshot local que hoy infrinja restricciones.
- La UI informa cuando un estado restaurado no supera las validaciones de contrato, asignaciones WBS × perfil o capacidad que se pueden verificar en la vista.
- **Guardar, aprobar y traspasar siguen pasando por la validación actual**. Un snapshot restaurado no equivale a una versión comercial aprobada ni evade las reglas del backend.
- Se recupera el estado para que el usuario lo vea, corrija o regrese por el historial; no se introducen cambios persistentes inválidos a través de Deshacer.

## Archivos intervenidos

- **Nuevos:** `apps/web/src/modules/estimation/lib/quotation-edit-history.ts` y `useQuotationEditHistory.ts`.
- **Nuevos tests:** `quotation-edit-history.test.ts` y `useQuotationEditHistory.test.tsx`.
- **Modificados:** `apps/web/src/modules/estimation/pages/QuotationWorkspacePage.tsx`, `QuotationWorkspacePage.module.css`.
- **Tests actualizados:** `QuotationWorkspacePage.save-bar.test.ts` y `QuotationWorkspacePage.ai-review.test.ts` para seguir la fuente real del estado y conservar la semántica de Fase 0 de I1.

## Matriz de aceptación manual

1. Borrador IA con Desarrollo **3 personas**. Anotar HH de TL-GOV y semanas por fase. Bajar a **2 personas**: replanificación normal. Subir de nuevo a **3**: debe volver **exactamente** la distribución anterior y las HH TL-GOV anteriores, sin diferencias de centésimos.
2. Bajar de 3 a 2 y pulsar **Deshacer**: vuelve exactamente a 3, incluidas todas las ventanas, HH, ajustes y descripciones. Pulsar **Rehacer**: vuelve exactamente a 2.
3. Editar HH de una tarea después de bajar de 3 a 2. Al volver a 3, **no** debe borrarse la edición nueva de la tarea; se recalcula respetando los valores actuales. Deshacer por pasos permite regresar al snapshot que corresponda.
4. En cotización manual, desactivar un equipo con 3 colaboradores, duración 4 semanas, jornada específica y 32 HH distribuidas en una fase. Activarlo nuevamente sin otros cambios: debe recuperar dotación, duración y HH anteriores.
5. Desactivar un equipo, modificar las HH de otra actividad y activarlo: no reponer silenciosamente las HH antiguas. Mostrar información sobre restauración parcial.
6. Editar nombre de versión con varios caracteres: Deshacer revierte la **sesión de escritura** completa; editar otro campo registra una acción nueva.
7. Deshacer y realizar una nueva edición: Rehacer queda deshabilitado. Volver al estado original hace que `dirty` sea falso.
8. Guardar el borrador: desaparece el historial anterior. Nueva versión, descarte o cambio de revisión también limpian las pilas.
9. Revisar escenario de snapshot incompatible con reglas: puede visualizarse/recuperarse en pantalla, se comunica advertencia y no permite persistir valores contrarios al backend.
10. Versión enviada, aprobada o transferida: no muestra botones activos de edición ni permite Deshacer/Rehacer.
11. El historial tiene como máximo 40 pasos; no aumenta la cantidad de llamadas a Gemini ni modifica el proyecto operativo.

## Integración y validación en PowerShell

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
pnpm --filter @kora/web exec vitest run src/modules/estimation/lib/quotation-edit-history.test.ts src/modules/estimation/lib/useQuotationEditHistory.test.tsx src/modules/estimation/pages/QuotationWorkspacePage.save-bar.test.ts src/modules/estimation/pages/QuotationWorkspacePage.ai-review.test.ts src/modules/estimation/components/QuotationTeamsWorkspace.test.tsx src/modules/estimation/components/QuotationPhaseWorkspace.test.tsx
pnpm --filter "@kora/web..." build
```

**Impacto:** exclusivamente frontend, sin migración ni modificaciones de API. Para ver el cambio fuera del local, desplegar la nueva compilación web. La prueba funcional se debe efectuar con cotización de QA, sin traspasos productivos.

**Siguiente iteración:** I7 — importar el mismo Excel consolidado EDT que se exporta, identificar diferencias, comprobar compatibilidad de hojas y aplicar cambios atómicos.
