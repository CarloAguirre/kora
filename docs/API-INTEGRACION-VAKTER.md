# API — Integración con Vakter (`/api/integrations/vakter`)

Vakter es la app de Kabeli que monitorea los robots RPA. Cuando un robot falla, Vakter abre (o vincula) un
**ticket de incidente en Kora** y luego sigue su estado y sus HH. Esta API es la puerta de entrada servidor a
servidor para eso:

- leer el catálogo: clientes, proyectos de desarrollo y contratos de soporte;
- resolver un usuario de Kora por su correo;
- crear un ticket, buscarlo por su código, consultar varios a la vez y dejar comentarios en su bitácora.

Las escrituras pasan por los **mismos casos de uso que la web** (`CreateTicketUseCase`,
`AddTicketCommentUseCase`): mismas reglas, misma bitácora y misma auditoría. Código en
`apps/api/src/modules/integrations/vakter`; contratos Zod en `packages/contracts/src/integrations/vakter.contract.ts`.
Del lado de Vakter, el cliente es `apps/api/src/modules/cora/http-cora.gateway.ts` (allí Kora se llama «Cora»).

---

## Resumen

| | |
|---|---|
| **Ruta base** | `/api/integrations/vakter` |
| **URL producción** | `https://kora.kabeli.cl/api/integrations/vakter` |
| **URL local** | `http://localhost:3000/api/integrations/vakter` |
| **Autenticación** | API key en el header `X-Api-Key` (ver [Seguridad](#seguridad)) |
| **Formato** | `application/json` en cuerpo y respuesta |

| Método | Ruta | Respuesta |
|---|---|---|
| `GET` | `/clients` | `200` · `VakterClient[]` |
| `GET` | `/clients/:clientId/projects` | `200` · `VakterProject[]` |
| `GET` | `/clients/:clientId/contracts` | `200` · `VakterContract[]` |
| `GET` | `/users/by-email?email=` | `200` · `VakterUser` · `404` si no existe |
| `POST` | `/tickets` | `201` · `VakterTicket` |
| `GET` | `/tickets/by-code/:code` | `200` · `VakterTicket` · `404` si no existe |
| `POST` | `/tickets/lookup` | `200` · `VakterTicket[]` |
| `POST` | `/tickets/:id/comments` | `204` sin cuerpo |

---

## Seguridad

- Todas las rutas son públicas para el JWT de sesión (`@Public()`) pero exigen `X-Api-Key` (`VakterApiKeyGuard`).
- La clave se configura en el backend de Kora con la variable **`VAKTER_API_KEY`** (mínimo 32 caracteres) y en
  Vakter como `CORA_API_KEY`. Es **distinta** de `EXPORT_API_KEY`: revocar una integración no corta la otra.
- Se compara el hash SHA-256 de ambas claves con `timingSafeEqual` (sin filtrar por tiempo cuántos caracteres coinciden).
- Generar una clave:

  ```bash
  node -e "console.log('kora_vkt_' + require('crypto').randomBytes(32).toString('base64url'))"
  ```

| Situación | Status | `code` |
|---|---|---|
| El servidor no tiene `VAKTER_API_KEY` | `403` | `INTEGRATION_DISABLED` |
| Falta el header `X-Api-Key` | `401` | `INTEGRATION_MISSING_API_KEY` |
| La clave no coincide | `401` | `INTEGRATION_INVALID_API_KEY` |

La clave da acceso a los clientes y tickets de **todos** los clientes: no se comparte fuera del equipo.

---

## Errores

Mismo formato que el resto de la API de Kora:

```json
{ "code": "VAKTER_USER_NOT_FOUND", "kind": "not_found", "message": "Usuario de Kora no encontrado: ana@kabeli.cl.", "requestId": "…" }
```

`message` siempre viene en español y se puede mostrar tal cual a la persona (Vakter lo hace). Un cuerpo inválido
responde `400 VALIDATION_ERROR` con `details.issues`.

| Status | `kind` | Cuándo |
|---|---|---|
| `400` | `validation` | El cuerpo/parámetros no cumplen el contrato (UUID inválido, prioridad desconocida, > 200 ids…) |
| `404` | `not_found` | Usuario, ticket, cliente o proyecto inexistente |
| `409` | `conflict` | Una regla de tickets lo impide (p. ej. sin plan de soporte usable hoy, proyecto de desarrollo no finalizado) |
| `422` | `unprocessable` | El usuario no puede crear tickets, o el contrato/proyecto no es de ese cliente |

---

## Tipos

```ts
interface VakterClient   { id: string; name: string }
interface VakterProject  { id: string; name: string }
interface VakterContract { id: string; name: string; supportLeaderName: string | null }
interface VakterUser     { id: string; fullName: string; email: string }

interface VakterTicket {
  id: string;                    // UUID del ticket en Kora: es el que se usa en /lookup y /comments
  code: string;                  // código visible: "IN0948" (incidente), "ME…" (mejora), "OP…" (operativo)
  title: string;
  status: 'pending' | 'in_progress' | 'in_testing' | 'done' | 'closed';
  priority: 'critical' | 'high' | 'medium' | 'low' | null;
  clientId: string;
  estimatedHours: number | null;
  usedHours: number | null;      // HH consumidas (aprobadas)
  url: string | null;            // ficha en la web: `${WEB_APP_URL}/tickets/TK-0948`
}
```

---

## Endpoints

### `GET /clients`

Clientes no eliminados (activos e inactivos), ordenados por nombre. `name` es el nombre de fantasía (`company_name`).

```json
[{ "id": "8f0c…", "name": "Medipas" }]
```

### `GET /clients/:clientId/projects`

Proyectos de **desarrollo** del cliente en estado **finalizado** (el soporte se da sobre lo ya entregado), no
eliminados, por nombre. Un cliente inexistente devuelve `[]`.

### `GET /clients/:clientId/contracts`

Proyectos de **soporte** (contratos) del cliente, no eliminados, por nombre, con el nombre completo del líder del
proyecto (líder de soporte). Igual que el selector «Contrato» del ticket en la web: no se filtran por estado.
Un cliente inexistente devuelve `[]`.

```json
[{ "id": "3a1d…", "name": "Soporte RPA 2026", "supportLeaderName": "Jorge Saavedra" }]
```

### `GET /users/by-email?email=ana.perez@kabeli.cl`

Usuario vigente de Kora con ese correo (sin distinguir mayúsculas). Un usuario eliminado o deshabilitado responde
`404 VAKTER_USER_NOT_FOUND`.

```json
{ "id": "6c2e…", "fullName": "Ana Pérez", "email": "ana.perez@kabeli.cl" }
```

### `POST /tickets`

Crea un ticket de tipo **incidente** (`serviceType: 'incident'`).

```json
{
  "clientId": "8f0c…",
  "contractId": "3a1d…",
  "developmentProjectId": "b77e…",
  "title": "Robot de conciliación caído",
  "priority": "high",
  "estimatedHours": 4,
  "description": "Timeout al abrir el portal del banco",
  "requestedByEmail": "ana.perez@kabeli.cl"
}
```

| Campo | Tipo | Reglas |
|---|---|---|
| `clientId` | UUID | Obligatorio |
| `contractId` | UUID | Proyecto de soporte **de ese cliente** (si no: `422 VAKTER_CONTRACT_NOT_ELIGIBLE`) |
| `developmentProjectId` | UUID \| `null` | Opcional. Si viene: de ese cliente (`422 VAKTER_DEVELOPMENT_PROJECT_NOT_ELIGIBLE`) y finalizado (`409 TICKET_DEVELOPMENT_PROJECT_NOT_ELIGIBLE`) |
| `title` | texto | 1 – 300 caracteres |
| `priority` | `critical` \| `high` \| `medium` \| `low` | Obligatorio |
| `estimatedHours` | entero ≥ 0 \| `null` | Opcional |
| `description` | texto | Hasta 4000 caracteres (ver abajo) |
| `requestedByEmail` | correo | Usuario de Kora en cuyo nombre se crea el ticket |

Qué hace Kora:

1. Resuelve `requestedByEmail` a un usuario vigente. Si no existe: `404 VAKTER_USER_NOT_FOUND`. Si está
   deshabilitado o no tiene el permiso `tickets:create`: `422 VAKTER_USER_CANNOT_CREATE_TICKETS`.
2. Crea el ticket **actuando como ese usuario** (queda como autor en la bitácora y la auditoría) y con su rol: a un
   colaborador le aplica el mismo control que en la web — el contrato debe tener un plan de soporte activo y usable
   hoy (`409 TICKET_NO_USABLE_SUPPORT_PLAN`).
3. **Responsable**: quien lo pide, si es líder o colaborador vigente; si no, el líder de soporte del contrato; si
   tampoco puede recibirlo, queda sin responsable.
4. **Descripción**: se antepone «Creado desde Vakter.» y se recorta a 400 caracteres (el tope de la ficha en la web,
   que si no dejaría de ser editable), terminando en «…» si se recortó.

Respuesta `201` con el `VakterTicket` creado (`status: "pending"`, `usedHours: 0`).

### `GET /tickets/by-code/:code`

Busca un ticket existente para vincularlo a un incidente. Acepta:

- el **código visible** que ve la gente en Kora: `IN0948`, `ME0886`, `OP0012` (también `in0948`, `IN-0948`). El
  prefijo debe calzar con el tipo de servicio: `ME0948` no encuentra al incidente `IN0948`;
- el **código interno** `TK-0948` (cualquier tipo de servicio).

Tickets eliminados no se encuentran. Si no hay ninguno: `404 VAKTER_TICKET_NOT_FOUND`. Vakter valida después que
`clientId` sea el del robot.

### `POST /tickets/lookup`

Estado y HH de varios tickets a la vez (sondeo periódico de Vakter). Es `POST` porque los ids no caben en una URL.

```json
{ "ids": ["11111111-1111-4111-8111-111111111111", "…"] }
```

- Máximo **200** ids por llamada (UUID); con más, `400`.
- Los ids que no existen o fueron eliminados simplemente no vienen. El orden de la respuesta no está garantizado.

### `POST /tickets/:id/comments`

Agrega una entrada a la bitácora del ticket (`eventType: 'comment'`), p. ej. «el robot volvió a funcionar».
`:id` es el UUID del ticket (también acepta `TK-0948`).

```json
{ "text": "El robot volvió a funcionar a las 10:42.", "authorEmail": null }
```

- `text`: 1 – 4000 caracteres. En la bitácora queda como «Desde Vakter: …».
- `authorEmail`: opcional. Si corresponde a un usuario vigente de Kora, queda como autor; si no (o si es `null`), la
  entrada queda sin autor, como un evento del sistema. El correo se guarda en `metadata` junto a `source: 'vakter'`.
- Respuesta `204` sin cuerpo; ticket inexistente o eliminado: `404 TICKET_NOT_FOUND`.

---

## Ejemplo

```bash
curl -s https://kora.kabeli.cl/api/integrations/vakter/tickets/by-code/IN0948 \
  -H "X-Api-Key: $VAKTER_API_KEY"
```

---

## Configuración

| Variable (backend Kora) | Uso |
|---|---|
| `VAKTER_API_KEY` | Clave que exige la integración. Sin ella, todo responde `403 INTEGRATION_DISABLED`. |
| `WEB_APP_URL` | URL pública del front; arma `VakterTicket.url`. |

En Vakter: `CORA_MODE=http`, `CORA_BASE_URL=https://kora.kabeli.cl/api` y `CORA_API_KEY=<la misma VAKTER_API_KEY>`.
