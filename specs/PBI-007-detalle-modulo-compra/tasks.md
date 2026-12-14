# Tareas TDD — PBI-007 Creación de módulos mediante manifiestos, ficha de detalle y compra/activación simulada por sitio

> Lista ejecutable SDD/TDD vinculada a la issue padre `#80` y las tareas atómicas `#67`–`#72` del Sprint S03.

## Metadatos

| Campo | Valor |
|---|---|
| **PBI** | `PBI-007` (`#80`) |
| **Spec** | `specs/PBI-007-detalle-modulo-compra/spec.md` |
| **Plan** | `specs/PBI-007-detalle-modulo-compra/plan.md` |
| **Responsable** | Jesús Hernández (`@Tarrant15`, Dev B) |
| **Estimación Total** | `26 h` |
| **Estado** | En progreso (`T01`–`T06` implementadas localmente; puerta pre-PR, commits y PR pendientes) |

---

## 0. Preparación (`#67` · `PBI-007-T01` · 4 h)

- [x] Confirmar que la rama `feature/PBI-007-detalle-modulo-compra` está creada desde `develop` (`ff828e8`).
- [x] Leer contratos en `src/domain/ports/ModulesApiPort.ts`, `SitesApiPort.ts` y `LocalStorageMockApiAdapter.ts`.
- [x] Redactar `spec.md`, `plan.md` y `tasks.md` incluyendo la matriz spec-test al 100 % de cobertura (`CA-01`–`CA-04`).
- [ ] Confirmar el commit atómico `docs(spec): definir requerimientos, plan tecnico y tareas para PBI-007`.

---

## 1. Lista de tests contractuales

- [x] `[PBI-007][CA-01] module-manifest-validation`: valida campos obligatorios, slug `id`, versión SemVer, `price >= 0`, lista blanca de permisos y rechazo de `eval` / `<script>` / `javascript:` / `on*`.
- [x] `[PBI-007][CA-02] create-store-module-modal`: abre modal accesible «+ Añadir Módulo a la Tienda», valida en cliente, invoca `registerModule`, anuncia éxito (`aria-live="polite"`) y actualiza el catálogo persistentemente.
- [x] `[PBI-007][CA-03] module-detail-view`: muestra descripción completa, versión, precio simulado, permisos requeridos y estado de instalación según el sitio destino.
- [x] `[PBI-007][CA-04] simulated-module-purchase`: selecciona sitio destino, gestiona estados de carga/vacío/ya instalado/error con reintento e invoca `installModule(siteId, moduleId)` persistiendo en `installedModulesBySite[siteId]`.

---

## 2. Ciclos TDD

### Ciclo TDD 1 — Validador de manifiestos y modal de creación para la tienda (`#68` T02: 4 h + `#69` T03: 5 h)

- [x] **Rojo (`#68` · `PBI-007-T02`):** Escribir pruebas en `tests/unit/modules/validateModuleManifest.test.ts` y `tests/unit/modules/CreateModuleModal.test.tsx`; verificar que fallan por ausencia del validador y del componente modal.
- [ ] **Commit rojo:** `test(modules): anadir pruebas rojas de validador de manifiestos y modal de creacion`
- [x] **Verde (`#69` · `PBI-007-T03`):** Implementar `src/features/modules/domain/validateModuleManifest.ts`, `src/features/modules/presentation/CreateModuleModal.tsx` (+ `.css`) y el disparador «+ Añadir Módulo a la Tienda» en `CatalogView.tsx`.
- [x] **Refactor:** Revisar contraste, foco atrapado y limpieza de helpers sin romper el verde.
- [x] Actualizar la matriz spec-test para `CA-01` y `CA-02` a `Verde`.
- [ ] **Commit verde:** `feat(modules): implementar validador de manifiestos y modal crear modulo en tienda`

### Ciclo TDD 2 — Ficha de detalle de módulo y compra/activación simulada por sitio (`#70` T04: 4 h + `#71` T05: 6 h)

- [x] **Rojo (`#70` · `PBI-007-T04`):** Escribir pruebas en `tests/unit/modules/useModulePurchase.test.tsx` y `tests/unit/modules/ModuleDetailModal.test.tsx`; la prueba de regresión de reintento de titularidad falló antes de corregir el caso.
- [ ] **Commit rojo:** `test(modules): anadir pruebas rojas de ficha de detalle y compra simulada por sitio`
- [x] **Verde (`#71` · `PBI-007-T05`):** Implementar `src/features/modules/application/useModulePurchase.ts`, `src/features/modules/presentation/ModuleDetailModal.tsx` (+ `.css`) y conectar `CatalogView.tsx`, `ModuleCard.tsx` y `DashboardPage.tsx`.
- [x] **Refactor:** Unificar estilos modales con tokens CSS y comprobar navegación completa por teclado.
- [x] Actualizar la matriz spec-test para `CA-03` y `CA-04` a `Verde`.
- [ ] **Commit verde:** `feat(modules): implementar ficha de detalle, selector de sitio y compra simulada`

---

## 3. Estados y calidad transversal

- [ ] Carga (indicador `role="status"` al cargar sitios/titularidad y durante compra/registro).
- [ ] Vacío (estado guiado cuando el usuario no tiene sitios web en `getUserSites()`).
- [ ] Error con reintento (`role="alert"` y botón «Reintentar» sin perder datos).
- [ ] Sin permisos (rechazo explícito de permisos fuera de lista blanca).
- [ ] Sin conexión / modo degradado (`500 NETWORK_ERROR` manejado limpiamente).
- [ ] Contenido largo (descripciones extensas y múltiples permisos con scroll accesible en modal).
- [ ] Navegación por teclado, foco atrapado (`Tab` / `Shift+Tab` / `Escape`) y foco visible.
- [ ] Contraste WCAG 2.1 AA y zoom al 200 % sin desbordamiento.
- [ ] Sanitización, cero `eval` / `new Function` y cero secretos.

---

## 4. Documentación y Cierre (`#72` · `PBI-007-T06` · 3 h)

- [x] Documentar el esquema de manifiestos declarativos y registrar `specs/PBI-007-detalle-modulo-compra/evidence.md`.
- [x] Actualizar `docs/guia-pruebas-funcionales.md` con el recorrido de pruebas funcionales de `PBI-007` (`ADR-013`).
- [x] Verificar suite completa en verde (`npm test`, `npm run typecheck`, `npm run lint`, `npm run build` y `npm run test:e2e`).
- [ ] Ejecutar puerta estática `bash scripts/github/pre-pr-gate.sh --pre-pr` (incluye transición a `En progreso` en el tablón Scrum según `ADR-015`).
- [x] Actualizar `CHANGELOG.md` y `docs/scrum/sprints/S03/sprint-backlog.md`.
- [ ] Abrir PR hacia `develop` (`Closes #80, Closes #67, Closes #68, Closes #69, Closes #70, Closes #71, Closes #72`) tras autorización humana y superar la puerta pre-PR.

---

## 5. Evidencia

| Elemento | Enlace / resultado |
|---|---|
| Comando de pruebas dirigido | `npx --yes --package=node@22.22.2 node node_modules\vitest\vitest.mjs run tests\unit\modules tests\unit\dashboard\CatalogView.test.tsx` |
| Resultado dirigido | 5 archivos / 31 pruebas aprobadas |
| Suite completa | `npx --yes --package=node@22.22.2 node node_modules\vitest\vitest.mjs run`: 30 archivos / 155 pruebas aprobadas |
| Calidad | `npm run lint`: aprobado; `tsc --noEmit` y `vite build` con Node 22.22.2: aprobados |
| E2E | `npm run test:e2e`: 8 pruebas aprobadas; Vite advirtió que el Node local 22.11.0 es inferior al mínimo 22.12.0 |
| Puerta pre-PR | Pendiente: exige árbol limpio y puede reconciliar estados en GitHub Projects; no se ejecutó sin commits/autorización |
| PR / commits | Pendientes de autorización humana |
| Accesibilidad | Pruebas automatizadas de diálogo, Escape, carga/vacío/error y anuncios; zoom 200 % no verificado manualmente |
| Seguridad | Validador estático y lista blanca de permisos; JSON mal formado, campos desconocidos y patrones ejecutables rechazados sin evaluar contenido |
