# Plan técnico — PBI-007 Creación de módulos mediante manifiestos, ficha de detalle y compra/activación simulada por sitio

> Plan de arquitectura SOLID, decisiones técnicas, matriz de trazabilidad spec-test y secuencia TDD para `PBI-007` (`#80`).

## Metadatos

| Campo | Valor |
|---|---|
| **PBI** | `PBI-007` (`#80`) |
| **Spec** | `specs/PBI-007-detalle-modulo-compra/spec.md` |
| **Autor** | Jesús Hernández (`@Tarrant15`, Dev B) |
| **Fecha** | 2026-12-14 |
| **Estado** | En progreso — ciclos TDD y documentación implementados localmente; puerta pre-PR pendiente |

---

## 1. Resumen de la solución

Implementar la feature de tienda de módulos y compra simulada siguiendo la arquitectura hexagonal por capas del repositorio (`src/features/modules/`):
1. Una función pura de dominio `validateModuleManifest.ts` que valida estáticamente el esquema declarativo `ModuleManifestDto` (slug, SemVer, precio, lista blanca de permisos y `blockTemplate` seguro sin `eval`/XSS).
2. Un caso de uso en aplicación `useModulePurchase.ts` que coordina la carga de sitios del usuario (`SitesApiPort.getUserSites`), la consulta de titularidad por sitio (`ModulesApiPort.getInstalledModules`) y la activación simulada (`ModulesApiPort.installModule`).
3. Dos modales accesibles en presentación (`CreateModuleModal.tsx` y `ModuleDetailModal.tsx`) integrados limpiamente en `CatalogView.tsx`, `ModuleCard.tsx` y `DashboardPage.tsx`, manteniendo los puertos opcionales para retrocompatibilidad con los tests existentes de `PBI-006`.

---

## 2. Decisiones técnicas

| ID | Decisión | Alternativas | Justificación |
|---|---|---|---|
| **DT-01** | Crear `src/features/modules/` (`domain/`, `application/`, `presentation/`) e integrarlo por props desde `DashboardPage` / `CatalogView`. | Meter toda la lógica de validación y compra dentro de `features/dashboard/`. | SOLID (Single Responsibility & Open/Closed): separa la lógica de tienda/manifiestos/compra del layout general del Dashboard y permite reutilizar y testear de forma aislada. |
| **DT-02** | Validación estática pura con tabla declarativa de permisos permitidos (`ALLOWED_MODULE_PERMISSIONS`) y detección de patrones peligrosos. | Ejecutar esquemas dinámicos o instalar librerías externas de validación (`zod`/`ajv`). | KISS / YAGNI y Seguridad (`profile-uiux.md` §2.6 y §4): cero dependencias nuevas, sin riesgo de ejecución dinámica y fácilmente auditable en pruebas unitarias. |
| **DT-03** | Consultar la titularidad real por sitio mediante `getInstalledModules(siteId)` dentro de `useModulePurchase`, con respaldo de `module.status` si el puerto mock mínimo no implementa el método opcional. | Confiar únicamente en `module.status === 'installed'` global. | Un usuario puede tener múltiples sitios; `LocalStorageMockApiAdapter` guarda `installedModulesBySite[siteId]`, lo que permite activar el mismo módulo en un segundo sitio o mostrar con precisión en cuáles ya está activo. |
| **DT-04** | Mantener `sitesApi` opcional en `CatalogViewProps` y pasarla desde `DashboardPage` (usando `defaultApiAdapter` cuando no se inyecta en composición). | Hacer `sitesApi` obligatorio en `CatalogViewProps`. | Retrocompatibilidad total con los tests existentes de `PBI-006` sin romper contratos previos. |

---

## 3. Arquitectura y capas

- **Dominio (`src/features/modules/domain/`):**
  - `validateModuleManifest.ts`: constantes de categorías y lista blanca de permisos (`ALLOWED_MODULE_PERMISSIONS`), reglas SemVer/slug, sanitización/detección de patrones inseguros (`<script>`, `javascript:`, `on*`, `eval`, `new Function`) y función pura `validateModuleManifest(input)`. Sin dependencias de React ni infraestructura.
- **Aplicación (`src/features/modules/application/`):**
  - `useModulePurchase.ts`: hook/caso de uso que recibe `modulesApi` y `sitesApi`, carga sitios disponibles, verifica qué módulos están instalados en el sitio seleccionado, ejecuta `installModule(siteId, moduleId)` y expone estados observables (`sites`, `selectedSiteId`, `isInstalledOnSelectedSite`, `loadingSites`, `purchasing`, `error`, `successMessage`, `purchaseModule`, `retryLoadSites`).
- **Presentación (`src/features/modules/presentation/` y conexión en `src/features/dashboard/presentation/`):**
  - `CreateModuleModal.tsx` (+ `.css`): asistente accesible para registrar un nuevo módulo mediante formulario estructurado o importación JSON de manifiesto, con validación en línea, foco atrapado y cierre con `Escape`.
  - `ModuleDetailModal.tsx` (+ `.css`): ficha completa de detalle (descripción, versión, precio simulado, permisos, plantilla de bloque, selector de sitio web y botón de compra/activación simulada con reintento ante error).
  - `CatalogView.tsx`, `ModuleCard.tsx` y `DashboardPage.tsx`: incorporan el botón «+ Añadir Módulo a la Tienda», apertura de ficha de detalle/instalación por tarjeta y paso de `sitesApi`.
- **Infraestructura (`src/infrastructure/api/mock/`):**
  - Se reutiliza `LocalStorageMockApiAdapter` (ya implementado en `PBI-003` / `PBI-008`), que ya soporta `registerModule`, `installModule`, `getInstalledModules` y `getUserSites`. Se verificará si requiere algún ajuste menor en `installModule` o `registerModule` (por ejemplo, conservar `blockTemplate` si el editor lo usa).

### Dependencias permitidas

```text
presentación → aplicación → dominio
presentación / aplicación → puertos (src/domain/ports/*)
infraestructura → puertos de dominio
```

Prohibido: `presentación → infraestructura` directa (salvo inyección por defecto en el punto de composición de página como `DashboardPage`/`App`, siguiendo el patrón del repo).

---

## 4. Archivos y estructura prevista

```text
src/
├── features/
│   ├── modules/
│   │   ├── domain/
│   │   │   └── validateModuleManifest.ts
│   │   ├── application/
│   │   │   └── useModulePurchase.ts
│   │   └── presentation/
│   │       ├── CreateModuleModal.tsx
│   │       ├── CreateModuleModal.css
│   │       ├── ModuleDetailModal.tsx
│   │       └── ModuleDetailModal.css
│   └── dashboard/
│       └── presentation/
│           ├── CatalogView.tsx        # + botón "+ Añadir Módulo a la Tienda" y conexión con modales
│           ├── ModuleCard.tsx         # + acceso a ficha de detalle / estado accesible
│           └── DashboardPage.tsx      # + paso de sitesApi a CatalogView
tests/
└── unit/
    └── modules/
        ├── validateModuleManifest.test.ts
        ├── CreateModuleModal.test.tsx
        ├── useModulePurchase.test.tsx
        └── ModuleDetailModal.test.tsx
```

| Archivo / módulo | Responsabilidad |
|---|---|
| `src/features/modules/domain/validateModuleManifest.ts` | Esquema permitido, validación estática SemVer/slug/precio/permisos y rechazo anti-XSS/`eval`. |
| `src/features/modules/application/useModulePurchase.ts` | Orquestación de sitios, comprobación de titularidad por sitio y compra/activación simulada. |
| `src/features/modules/presentation/CreateModuleModal.tsx` | Modal accesible «+ Añadir Módulo a la Tienda» con validación y persistencia vía `registerModule`. |
| `src/features/modules/presentation/ModuleDetailModal.tsx` | Ficha de detalle del módulo, selector de sitio destino y confirmación de compra simulada. |
| `src/features/dashboard/presentation/CatalogView.tsx` | Integración del alta de módulos, detalle de tarjeta y refresco del catálogo. |

---

## 5. Estrategia de pruebas

- **Unitarias (`validateModuleManifest.test.ts`):** Comprobar casos válidos, campos vacíos, `id` inválido, `version` no SemVer, `price` negativo, permisos fuera de lista blanca y rechazo de `eval`, `new Function`, `<script>` y `javascript:`.
- **Componente (`CreateModuleModal.test.tsx`):** Apertura/cierre con `Escape`, foco atrapado, mensajes de error en línea (`aria-describedby`), carga JSON opcional, llamada a `registerModule` y anuncio de éxito.
- **Aplicación / Hook (`useModulePurchase.test.tsx`):** Carga de sitios, detección de sitio sin módulos, detección de módulo ya instalado, flujo de compra con `installModule`, manejo de error y reintento.
- **Componente (`ModuleDetailModal.test.tsx` + integración `CatalogView`):** Renderizado de descripción, versión, precio y permisos; selector de sitio destino; estado vacío sin sitios; estados de carga, éxito y alerta de error con reintento.
- **Accesibilidad:** Consultas por rol, etiqueta (`getByRole`, `getByLabelText`) y verificación de `aria-modal`, `aria-live="polite"`, `role="alert"` y navegación con teclado.
- **Seguridad:** Pruebas explícitas verificando rechazo de payloads XSS/`eval` en manifiestos y verificación de que `src/features/modules/` no usa `eval` ni `new Function`.

### Datos y mocks

- Dobles en memoria deterministas para tests unitarios y de componente (`ModulesApiPort`, `SitesApiPort`) y pruebas de integración contra `LocalStorageMockApiAdapter` con almacenamiento limpio entre tests.
- Sin red real ni credenciales reales.

---

## 6. Matriz de trazabilidad spec-test

| ID | Requerimiento / Criterio | Tipo de prueba | Archivo / Identificador de test | Estado |
|---|---|---|---|---|
| **RF-01 / CA-01** | Validación estática de manifiestos de módulos (SemVer, slug, precio, permisos permitidos, sin `eval`/XSS) | Unitaria | `tests/unit/modules/validateModuleManifest.test.ts` (`[PBI-007][CA-01] module-manifest-validation`) | Verde |
| **RF-02, RF-05 / CA-02** | Modal accesible «+ Añadir Módulo a la Tienda», envío válido a `registerModule`, anuncio y persistencia en catálogo | Componente / Integración | `tests/unit/modules/CreateModuleModal.test.tsx` (`[PBI-007][CA-02] create-store-module-modal`) | Verde |
| **RF-03 / CA-03** | Ficha de detalle de módulo con descripción, versión, precio simulado, permisos y estado de titularidad | Componente | `tests/unit/modules/ModuleDetailModal.test.tsx` (`[PBI-007][CA-03] module-detail-view`) | Verde |
| **RF-04, RF-05 / CA-04** | Compra/activación simulada por sitio con `useModulePurchase`, estados de carga/vacío/error+reintento y persistencia en `installedModulesBySite[siteId]` | Aplicación + Componente + Integración | `tests/unit/modules/useModulePurchase.test.tsx` y `ModuleDetailModal.test.tsx` (`[PBI-007][CA-04] simulated-module-purchase`) | Verde |

---

## 7. Plan TDD por incrementos

| Incremento | Issues | Comportamiento | Test rojo | Implementación mínima | Refactor |
|---|---|---|---|---|---|
| **1 (Ciclo TDD 1)** | `#68` (`T02`) → `#69` (`T03`) | Validación de manifiestos y alta de módulo en la tienda | `validateModuleManifest.test.ts` y `CreateModuleModal.test.tsx` | `validateModuleManifest.ts`, `CreateModuleModal.tsx` e integración en `CatalogView.tsx` | Extraer helpers de validación y estilos con tokens semánticos |
| **2 (Ciclo TDD 2)** | `#70` (`T04`) → `#71` (`T05`) | Ficha de detalle de módulo y compra/activación simulada por sitio | `useModulePurchase.test.tsx` y `ModuleDetailModal.test.tsx` | `useModulePurchase.ts`, `ModuleDetailModal.tsx` y conexión con `CatalogView`/`DashboardPage` | Unificar estilos compartidos de diálogos y accesibilidad de teclado |
| **3 (Cierre y Docs)** | `#72` (`T06`) | Esquema documentado, evidencia TDD y suite completa en verde | Verificación completa (`tsc`, `eslint`, `vitest`, `playwright`) | `evidence.md`, `docs/guia-pruebas-funcionales.md`, actualización de matriz | Limpieza final y `pre-pr-gate.sh` |

---

## 8. Riesgos técnicos

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| `LocalStorageMockApiAdapter.installModule` marca globalmente `status: 'installed'` en `state.modules` | Media | Medio | Hacer que `useModulePurchase` y `ModuleDetailModal` evalúen la titularidad real por sitio con `getInstalledModules(siteId)`, manteniendo intacta la compatibilidad de `ModuleCard` para `PBI-006`. |
| Desajuste de tipos opcionales en `ModulesApiPort` (`registerModule?`, `getInstalledModules?`) | Baja | Bajo | Manejar con guardas seguras en aplicación (`if (!modulesApi.registerModule) ...`) devolviendo un error claro si el adaptador no soporta registro o consulta por sitio. |
| Conflictos de foco o CSS al integrar dos modales en `CatalogView` | Baja | Medio | Controlar estado explícito de modal abierto (`activeModal: 'create' \| 'detail' \| null`), usar tokens CSS semánticos prefijados `.module-modal*` y probar cierre con `Escape`. |

---

## 9. Checklist de aprobación del plan

- [x] La arquitectura respeta SOLID y KISS (`domain` puro, `application` desacoplado, `presentation` vía puertos).
- [x] No se introducen dependencias externas sin justificar.
- [x] La matriz spec-test cubre el 100 % de los RF (`RF-01`–`RF-05`) y CA (`CA-01`–`CA-04`).
- [x] Hay estrategia para estados de carga, vacío, error+reintento, permisos, sin conexión y deshabilitado.
- [x] Hay estrategia explícita de accesibilidad (WCAG 2.1 AA) y seguridad (cero `eval`, lista blanca de permisos, anti-XSS).
- [x] El plan es implementable dentro del Sprint S03 (`26 h`).
