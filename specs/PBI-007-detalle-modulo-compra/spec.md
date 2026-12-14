# Spec — PBI-007 Creación de módulos mediante manifiestos para la tienda, ficha de detalle y compra/activación simulada por sitio

> Especificación SDD (Specification Driven Development) para el registro declarativo de módulos en la tienda mediante manifiestos validados, consulta de ficha de detalle y flujo de compra/activación simulada por sitio web en el CMS ShopMaker.

## Metadatos

| Campo | Valor |
|---|---|
| **PBI** | `PBI-007` (`#80`) |
| **Tareas GitHub** | `#67` (`T01`), `#68` (`T02`), `#69` (`T03`), `#70` (`T04`), `#71` (`T05`), `#72` (`T06`) |
| **Sprint** | `S03` |
| **Prioridad** | Alta |
| **Estimación** | `26 h` |
| **Autor / Responsable** | Jesús Hernández (`@Tarrant15`, Dev B) |
| **Fecha** | 2026-12-14 |
| **Estado** | En progreso — implementación y documentación T01–T06 locales; puerta pre-PR y commits pendientes |
| **Rama** | `feature/PBI-007-detalle-modulo-compra` |

---

## 1. Contexto y problema

En `PBI-006` se implementó el escaparate preliminar de módulos (`CatalogView` y `ModuleCard`) con buscador y filtros por categoría, y en `PBI-008` el editor de webs ya permite insertar módulos instalados en un sitio (`ModulesApiPort.getInstalledModules(siteId)`). Sin embargo, el catálogo todavía carece de tres capacidades clave para materializar el modelo de negocio de módulos comprables y la extensibilidad *Open/Closed* del CMS:

1. **Creación declarativa de módulos en la tienda (`CreateModuleModal` + `validateModuleManifest`):** Actualmente solo existen los módulos de fixture inicial; no hay forma desde la UI de registrar nuevos módulos mediante manifiestos estáticos validados sin modificar el núcleo del CMS.
2. **Ficha de detalle completa (`ModuleDetailModal`):** Las tarjetas del catálogo muestran solo un resumen básico; el usuario necesita consultar la descripción completa, versión, precio simulado, permisos requeridos y estado de instalación antes de adquirir o activar un módulo.
3. **Compra y activación simulada por sitio (`useModulePurchase`):** El botón de instalar en la tarjeta no permite seleccionar en cuál de los sitios web del usuario (`SitesApiPort.getUserSites()`) se desea comprar/activar el módulo, ni persiste dicha titularidad por sitio (`installedModulesBySite[siteId]`).

---

## 2. Historias de usuario y flujos

### Historia principal
**Como** usuario autenticado del CMS,  
**quiero** registrar nuevos módulos en la tienda mediante manifiestos declarativos validados, consultar la ficha de detalle de cualquier módulo y realizar su compra/activación simulada para uno de mis sitios web,  
**para** ampliar las capacidades de mis páginas sin modificar el núcleo del CMS.

### Flujo 1: Creación de un módulo en la tienda mediante manifiesto (`+ Añadir Módulo a la Tienda`)
1. El usuario abre la pestaña «Catálogo de Módulos» en `/dashboard` y pulsa el botón **«+ Añadir Módulo a la Tienda»**.
2. Se abre un diálogo modal accesible (`role="dialog"`, `aria-modal="true"`) con foco atrapado y cierre con `Escape`.
3. El usuario introduce los datos del manifiesto declarativo (ID slug, nombre, descripción, categoría, versión SemVer, precio simulado, permisos seleccionados de la lista blanca y plantilla de bloque opcional `title` / `content`), o pega un manifiesto JSON para autocompletar/validar.
4. Al enviar, `validateModuleManifest` verifica de forma estática y segura todos los campos antes de invocar `ModulesApiPort.registerModule(manifest)`.
5. Si el manifiesto es válido y no existe duplicado, el módulo se persiste en `localStorage`, el modal se cierra, se anuncia el éxito (`role="status"`, `aria-live="polite"`) y el nuevo módulo aparece inmediatamente en el catálogo (sobreviviendo a recargas).

### Flujo 2: Ficha de detalle y compra/activación simulada por sitio
1. Desde cualquier tarjeta de `CatalogView`, el usuario pulsa **«Ver detalle / Instalar»** (o el botón de acción de la tarjeta).
2. Se abre `ModuleDetailModal` mostrando nombre, versión (`vX.Y.Z`), categoría, precio simulado (gratuito o importe formatado), descripción ampliada, permisos solicitados (con descripción legible) y la plantilla de bloque que aporta al editor.
3. El componente carga la lista de sitios del usuario (`SitesApiPort.getUserSites()`) y, para el sitio seleccionado en el selector destino, consulta si el módulo ya está activo (`ModulesApiPort.getInstalledModules(siteId)`).
4. Si el módulo no está instalado en ese sitio, el usuario pulsa **«Comprar y activar módulo»** (o «Activar gratis» si `price === 0`).
5. `useModulePurchase` invoca `ModulesApiPort.installModule(siteId, moduleId)`, actualiza el estado local a «Instalado en este sitio», muestra confirmación accesible (`role="status"`, `aria-live="polite"`) y sincroniza el catálogo para que el módulo quede disponible en `/editor/:siteId` (`PBI-008`).

### Flujos alternativos y de error
- **Manifiesto inválido en cliente:** Si faltan campos obligatorios, el `id` no es slug válido, `version` no sigue SemVer (`X.Y.Z`), `price < 0`, contiene permisos fuera de lista blanca o incluye patrones inseguros (`<script`, `javascript:`, `on*=`, `eval(`, `new Function`), se bloquea el envío y se muestran errores en línea vinculados con `aria-describedby`.
- **Identificador duplicado (`409`):** `ModulesApiPort.registerModule` rechaza el ID existente; el modal mantiene los datos introducidos y muestra un `role="alert"` claro.
- **Usuario sin sitios creados:** Si `getUserSites()` devuelve `[]`, la ficha de detalle muestra un estado vacío orientativo deshabilitando el botón de compra con motivo visible («Crea primero un sitio web en "Mis Sitios" para poder activar este módulo»).
- **Módulo ya instalado en el sitio seleccionado:** El botón pasa a estado deshabilitado («Ya instalado en este sitio») evitando compras duplicadas.
- **Error de red o del puerto (`500` / `404`):** Se muestra una alerta accesible (`role="alert"`) con botón **«Reintentar»** sin cerrar el modal ni perder la selección.

---

## 3. Requerimientos funcionales

| ID | Requerimiento | Prioridad |
|---|---|---|
| **RF-01** | **Validador estático de manifiestos (`validateModuleManifest`):** Validar `id` (slug alfanumérico con guiones), `name`, `description`, `version` (SemVer estricto `MAJOR.MINOR.PATCH`), `category` (`ecommerce`, `marketing`, `contenido`, `seo`, `general`), `price` (número finito `>= 0`), lista blanca de `permissions` y `blockTemplate` seguro sin código ejecutable ni XSS. | Alta |
| **RF-02** | **Asistente modal «+ Añadir Módulo a la Tienda» (`CreateModuleModal`):** Formulario accesible integrado en `CatalogView` con validación en cliente, feedback de errores por campo y registro persistente mediante `ModulesApiPort.registerModule()`. | Alta |
| **RF-03** | **Ficha de detalle de módulo (`ModuleDetailModal`):** Diálogo modal accesible que muestra descripción completa, versión, categoría, precio simulado, lista de permisos requeridos y estado de titularidad por sitio web. | Alta |
| **RF-04** | **Compra y activación simulada por sitio (`useModulePurchase`):** Selector de sitio web destino cargado desde `SitesApiPort.getUserSites()`, verificación de titularidad vía `ModulesApiPort.getInstalledModules(siteId)` y activación persistente mediante `ModulesApiPort.installModule(siteId, moduleId)`. | Alta |
| **RF-05** | **Integración con catálogo y editor:** Refrescar automáticamente `CatalogView` tras registrar o activar módulos y garantizar que los módulos activados aparezcan en `installedModulesBySite[siteId]` para `BlockPalette` (`PBI-008`). | Alta |

---

## 4. Requerimientos no funcionales

| ID | Categoría | Requerimiento |
|---|---|---|
| **RNF-01** | Arquitectura SOLID | `validateModuleManifest` como función pura de dominio sin dependencias de React ni navegador; `useModulePurchase` en capa `application/` consumiendo únicamente puertos (`ModulesApiPort`, `SitesApiPort`); componentes visuales en `presentation/` sin llamadas directas a `localStorage`. |
| **RNF-02** | Accesibilidad WCAG 2.1 AA | Modales con `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, atrapado de foco cíclico (`Tab`/`Shift+Tab`), cierre con `Escape`, retorno de foco o estado claro, mensajes de error en `role="alert"` / `aria-describedby`, regiones vivas `aria-live="polite"` y contraste >= 4.5:1 (texto) y >= 3:1 (controles). |
| **RNF-03** | Seguridad por diseño | Cumplimiento estricto de `profile-uiux.md` §2.6 y §4: prohibido `eval`, `new Function` o ejecución de código remoto; validación por lista blanca de permisos permitidos (`read:site`, `write:blocks`, `manage:forms`, `read:catalog`, `analytics:basic`) y rechazo explícito de etiquetas `<script>`, `javascript:` o manejadores `on*` en manifiestos. |
| **RNF-04** | Sistema visual y compatibilidad | Uso exclusivo de tokens CSS semánticos (`--color-*`, `--spacing-*`, `--radius-*`, `--shadow-*`) compatibles con tema claro y oscuro; soporte en viewports de `1024×720` a `1440×900` y zoom al `200 %` sin scroll horizontal. |

---

## 5. Criterios de aceptación

| ID | Criterio (Dado / Cuando / Entonces) | RF asociado |
|---|---|---|
| **CA-01** | **Dado** un manifiesto de módulo candidato **Cuando** se valida con `validateModuleManifest` **Entonces** acepta manifiestos con `id` slug válido, versión SemVer, categoría válida, precio `>= 0` y permisos de lista blanca, y rechaza manifiestos con campos vacíos, versión no SemVer, permisos no autorizados o código/XSS (`eval`, `<script>`, `javascript:`). | RF-01 |
| **CA-02** | **Dado** el usuario autenticado en el «Catálogo de Módulos» **Cuando** abre el modal «+ Añadir Módulo a la Tienda», completa un manifiesto válido y lo envía **Entonces** el módulo se registra mediante `ModulesApiPort.registerModule`, se cierra el modal con anuncio accesible y el módulo aparece en el catálogo persistiendo tras recargar. | RF-02, RF-05 |
| **CA-03** | **Dado** un módulo listado en el catálogo **Cuando** el usuario pulsa para abrir su ficha de detalle **Entonces** visualiza un modal accesible con descripción completa, versión, precio simulado, permisos requeridos y el selector de sitio web destino con su estado de instalación actual. | RF-03 |
| **CA-04** | **Dado** la ficha de detalle abierta con un sitio web seleccionado **Cuando** el usuario pulsa «Comprar y activar módulo» **Entonces** se muestra el estado de carga, se invoca `ModulesApiPort.installModule(siteId, moduleId)`, ante error del puerto se muestra alerta accesible con «Reintentar», y ante éxito se confirma la activación persistiendo el módulo en `installedModulesBySite[siteId]`. | RF-04, RF-05 |

---

## 6. Estados de interfaz

| Estado | Comportamiento esperado |
|---|---|
| **Carga** | Indicador accesible (`role="status"`) mientras se obtienen los sitios del usuario y los módulos instalados del sitio en la ficha de detalle o durante el envío de registro/compra. |
| **Vacío** | Si el usuario no tiene sitios web en `getUserSites()`, la ficha de detalle muestra guía clara para crear primero un sitio en «Mis Sitios». |
| **Error** | Alerta `role="alert"` dentro del modal correspondiente ante fallo de validación (`400`), conflicto (`409`) o error de red (`500`), con botón **«Reintentar»** en fallos recuperables y conservando los datos del formulario. |
| **Éxito** | Anuncio `role="status"` (`aria-live="polite"`) tras crear un módulo o completar la compra simulada, actualizando la vista del catálogo y el estado del sitio seleccionado. |
| **Sin permisos** | Rechazo explícito en el validador y aviso visible si un manifiesto declara un permiso fuera de la lista blanca autorizada por la plataforma; sin sesión válida, la ruta `/dashboard` permanece protegida por `GuardedRoute`. |
| **Sin conexión / degradado** | Ante error de red simulado (`500 NETWORK_ERROR`), se mantiene la UI operativa con mensaje comprensible y opción de reintento sin perder selecciones. |
| **Deshabilitado** | Botón de compra deshabilitado con motivo visible mientras una petición está en curso, cuando no hay sitios disponibles o cuando el módulo ya figura como instalado en el sitio seleccionado. |

---

## 7. Contrato de API y dependencias

- **Puertos consumidos (ya definidos en `src/domain/ports/`):**
  - `ModulesApiPort` (`src/domain/ports/ModulesApiPort.ts`):
    - `getCatalog(): Promise<readonly ModuleDto[]>`
    - `registerModule(manifest: ModuleManifestDto): Promise<ModuleDto>`
    - `installModule(siteId: string, moduleId: string): Promise<void>`
    - `getInstalledModules(siteId: string): Promise<readonly ModuleDto[]>`
  - `SitesApiPort` (`src/domain/ports/SitesApiPort.ts`):
    - `getUserSites(): Promise<readonly SiteDto[]>`
- **DTOs de frontera:**
  - `ModuleManifestDto`: `{ id, name, description, category, version, icon?, price?, permissions?, blockTemplate?: { title, content } }`.
  - `ModuleDto`: `{ id, name, description, category, version, status, icon?, price?, permissions? }`.
  - `SiteDto`: `{ id, name, subdomain, status, category?, createdAt, updatedAt }`.
- **Esquema de manifiesto JSON admitido por el formulario:**

  ```json
  {
    "id": "mod-reservas-json",
    "name": "Reservas Online",
    "description": "Gestión de reservas para el sitio web.",
    "category": "general",
    "version": "2.3.0",
    "icon": "calendar",
    "price": 14.5,
    "permissions": ["read:site", "manage:forms"],
    "blockTemplate": {
      "title": "Reservar ahora",
      "content": "Completa el formulario de reserva."
    }
  }
  ```

  `id`, `name`, `description`, `category` y `version` son obligatorios; `name` requiere al menos 2 caracteres y `description` al menos 5. La versión se limita a `MAJOR.MINOR.PATCH` numérico, sin ceros iniciales en componentes distintos de cero, pre-release o build metadata. `price` y `permissions` son opcionales y toman los valores `0` y `[]` por defecto; el precio debe ser finito y no negativo. Las categorías permitidas son `ecommerce`, `marketing`, `contenido`, `seo` y `general`; los permisos permitidos son `read:site`, `write:blocks`, `manage:forms`, `read:catalog` y `analytics:basic`. `icon` y `blockTemplate` son opcionales. Si se proporciona `blockTemplate`, debe contener únicamente `title` y `content`, ambos como texto. La importación rechaza JSON mal formado, tipos incorrectos y propiedades desconocidas antes de validar los campos; el contenido nunca se ejecuta.
- **Errores normalizados (`ApiError`):** `400 VALIDATION_ERROR`, `404 NOT_FOUND`, `409 VALIDATION_ERROR` (módulo duplicado), `500 NETWORK_ERROR`.
- **Adaptador mock:** `LocalStorageMockApiAdapter` (`src/infrastructure/api/mock/LocalStorageMockApiAdapter.ts`) persiste `modules` y `installedModulesBySite` en `localStorage` bajo `shopmaker.mock.state.v1`.
- **Dependencias con otros PBIs:**
  - `PBI-003`: Contratos e infraestructura mock (ya integrado).
  - `PBI-006`: `CatalogView`, `ModuleCard` y `DashboardPage` (ya integrado).
  - `PBI-008`: `BlockPalette` consume `getInstalledModules(siteId)` (ya integrado).

---

## 8. Fuera de alcance

- Pasarelas de pago reales, facturación fiscal o procesamiento de tarjetas bancarias.
- Carga o ejecución dinámica de paquetes JS/WASM externos descargados de internet en el cliente.
- Desinstalación o reembolso de módulos ya adquiridos, o gestión de suscripciones recurrentes (previsto para futuros incrementos).

---

## 9. Riesgos y supuestos

| Riesgo / supuesto | Impacto | Mitigación |
|---|---|---|
| Introducción de contenido XSS o código arbitrario en campos del manifiesto o `blockTemplate` | Alto | Lista blanca estricta de permisos y rechazo de patrones peligrosos (`<script>`, `javascript:`, `on*`, `eval`, `new Function`) en `validateModuleManifest.ts`, complementado por `sanitizeSiteContent` de `PBI-009`. |
| Confusión entre estado global de un módulo (`status`) y titularidad por sitio (`installedModulesBySite[siteId]`) | Medio | En la ficha de detalle, consultar `getInstalledModules(siteId)` por sitio seleccionado para determinar si ya está activo en esa web concreta, sin bloquear su activación en otros sitios del usuario. |
| Pérdida de foco o atrapado incorrecto en modales anidados/sucesivos | Medio | Reutilizar el patrón accesible probado de `CreateSiteModal.tsx` (`Escape`, ciclo `Tab`/`Shift+Tab`, foco inicial y retorno de foco al disparador). |

---

## 10. Referencias

- Sprint Backlog S03: `docs/scrum/sprints/S03/sprint-backlog.md`
- Sprint Goal S03: `docs/scrum/sprints/S03/sprint-goal.md`
- Product Backlog: `docs/scrum/product-backlog.md`
- Contratos de dominio: `src/domain/ports/ModulesApiPort.ts`, `src/domain/ports/SitesApiPort.ts`
- Regla UI/UX y seguridad: `.agent/rules/profile-uiux.md`
- Práctica TDD: `.agent/rules/methodology-tdd.md`
