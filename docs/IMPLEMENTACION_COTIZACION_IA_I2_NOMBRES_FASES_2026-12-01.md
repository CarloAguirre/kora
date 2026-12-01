# Kora — I2: escritura natural de nombres de fases y módulos

**Fecha:** 2026-12-01  
**Rama:** `feature/calculadora-comisiones`  
**Roadmap:** `docs/ROADMAP_COTIZACIONES_IA_MEJORAS_ITERATIVAS_2026-12-01.md`  
**Estado:** implementado en GitHub; validaciones automatizadas locales pendientes de ejecución (no se registró CI automático de la rama).

## Problema y causa confirmada

En `QuotationPhaseWorkspace.tsx`, el input de "Nombre del módulo" ejecutaba `onEditStage` / `onEditPhase` **en cada `onChange`**. En una cotización IA, el nombre de fase pasa por la proyección y validación del borrador; la normalización del texto recorta espacios al final. Al escribir `Diseño `, el espacio temporal se eliminaba antes de poder ingresar la siguiente palabra.

El mismo patrón se aplicaba a fases comerciales añadidas a la EDT y a fases manuales.

## Solución

- Componente nuevo `QuotationPhaseNameInput.tsx` con valor de texto local, independiente del nombre persistido mientras el control tiene foco.
- Acepta escritura continua, espacios intermedios, acentos y pegado. No recalcula la EDT por pulsación.
- **Blur o Enter:** recorta espacios exteriores, valida que el nombre no esté vacío y envía la edición una sola vez (`onCommit`).
- **Escape:** restaura el nombre confirmado y cancela la edición pendiente sin invocar al callback.
- **Nombre vacío o edición rechazada:** restaura el nombre confirmado y muestra error accesible; no modifica el borrador.
- El control sincroniza actualizaciones externas cuando no se está editando. `QuotationPhaseWorkspace` se monta con `key={selected.id}` para reiniciar los estados temporales al cambiar de versión.
- Se conserva el mapeo de código de fase IA `T01` / `KS-...` / `module:`; la edición no afecta las fechas, HH, asignaciones ni el snapshot inmutable de Gemini.
- Modo de lectura existente permanece deshabilitado.

## Archivos

- Nuevo: `apps/web/src/modules/estimation/components/QuotationPhaseNameInput.tsx`.
- Nuevo: `apps/web/src/modules/estimation/components/QuotationPhaseNameInput.test.tsx`.
- Editados: `apps/web/src/modules/estimation/components/QuotationPhaseWorkspace.tsx`, `QuotationPhaseWorkspace.test.tsx`.
- Editado: `apps/web/src/modules/estimation/pages/QuotationWorkspacePage.tsx`.

## Criterios de aceptación

1. Fase IA `Portal`: tipear `Portal ` mantiene el espacio sin perderlo; seguir con `Portal postventa` y salir del input llama una vez al guardado de fase.
2. Fase comercial agregada `Nueva fase`: escribir `Nueva fase de integración` y confirmar actualiza la fase sin crear otra ni modificar la EDT original.
3. Fase manual `Producción`: `Diseño técnico y pruebas` se puede escribir y confirmar con Enter.
4. Seleccionar todo, borrar y pegar un nombre con tildes funciona sin guardar por pulsación.
5. Escape restaura el valor anterior; un nombre vacío muestra error y no borra la fase.
6. Si el guardado de fase devuelve `false`, se revierte el control e informa error.
7. Cambiar de versión de cotización limpia ediciones temporales, sin copiar un título incompleto a otra versión.
8. Guardar, recargar y verificar persistencia final. No se altera EDT, horas ni semanas salvo cambios independientes del usuario.

## Integración y validación — PowerShell

```powershell
cd C:\Users\carlo\Desktop\a\kora2.0
git status --short
git fetch kora
git switch feature/calculadora-comisiones
git merge --ff-only kora/feature/calculadora-comisiones
git rev-parse --short HEAD

pnpm --filter @kora/contracts build
pnpm --filter @kora/web typecheck

pnpm --filter @kora/web exec vitest run src/modules/estimation/components/QuotationPhaseNameInput.test.tsx src/modules/estimation/components/QuotationPhaseWorkspace.test.tsx

pnpm --filter "@kora/web..." build
git status --short
```

**Impacto:** solo frontend, sin migraciones y sin reinicio de API. Es necesario actualizar el frontend local o desplegado para observar el cambio.  
**Nota:** el acceso GitHub de esta sesión permitió revisar y modificar la rama, pero no ejecutar su entorno pnpm ni disparar CI; no declarar las pruebas como aprobadas hasta contar con sus resultados.
