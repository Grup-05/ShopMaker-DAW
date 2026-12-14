# Evidencia TDD y cierre — PBI-007

## 1. Identificación

| Campo | Valor |
|---|---|
| **PBI** | `PBI-007` (`#80`) |
| **Tareas** | `#67`–`#72` (`T01`–`T06`) |
| **Sprint** | `S03` |
| **Rama** | `feature/PBI-007-detalle-modulo-compra` |
| **Base observada** | `ff828e8` (`develop`) |
| **Commits / PR** | Pendientes de autorización humana |

## 2. Evidencia de ciclos TDD

- **T01–T03:** especificación, plan, tareas, validador de manifiestos y modal de alta están presentes en la rama. Al iniciar esta continuación el código ya existía localmente; por eso no se recreó el rojo histórico. Los tests actuales de ambos criterios se ejecutaron en verde.
- **T04–T05:** una prueba de regresión para fallo en `getInstalledModules(siteId)` falló inicialmente al no aparecer el `role="alert"`. Se implementaron estados de consulta/error, bloqueo de compra y reintento de titularidad; la prueba y la suite dirigida quedaron en verde.
- **T06 — importación JSON:** las dos pruebas nuevas fallaron inicialmente porque el control «Manifiesto JSON» no existía. Se añadió importación estática con validación de esquema, mapeo de campos y rechazo de contenido inseguro, sin evaluar el manifiesto.
- **T06 — SemVer:** se añadió el caso de versión `01.0.0`; falló con el validador previo y quedó en verde tras rechazar ceros iniciales en componentes distintos de cero.

## 3. Matriz de cobertura

| Criterio | Evidencia automatizada | Resultado |
|---|---|---|
| **CA-01** — Validar manifiesto, campos, categorías, precio, permisos y contenido seguro | `validateModuleManifest.test.ts` (8 tests) | Verde |
| **CA-02** — Crear módulo por formulario o JSON, validar y persistir en catálogo | `CreateModuleModal.test.tsx` (8 tests), incluida persistencia al recargar | Verde |
| **CA-03** — Mostrar ficha con versión, precio, descripción y permisos | `ModuleDetailModal.test.tsx` (3 tests) | Verde |
| **CA-04** — Compra por sitio, titularidad, estados de error y reintento | `useModulePurchase.test.tsx` (3 tests), `ModuleDetailModal.test.tsx` (4 tests) | Verde |
| **Integración de catálogo** | `CatalogView.test.tsx` (5 tests) | Verde |

**Suite dirigida:** 5 archivos / 31 tests aprobados.  
**Suite completa:** 30 archivos / 155 tests aprobados.

## 4. Puertas locales de calidad

| Comando | Resultado |
|---|---|
| `npx --yes --package=node@22.22.2 node node_modules\vitest\vitest.mjs run tests\unit\modules tests\unit\dashboard\CatalogView.test.tsx` | 5 archivos / 31 tests aprobados |
| `npx --yes --package=node@22.22.2 node node_modules\vitest\vitest.mjs run` | 30 archivos / 155 tests aprobados |
| `npm run typecheck` | Aprobado |
| `npm run lint` | Aprobado |
| TypeScript `--noEmit` y Vite `build` usando Node `22.22.2` | Aprobados; build de producción generado |
| `npm run test:e2e` | 8/8 tests aprobados en Chromium y Firefox; Vite mostró advertencia porque el Node local es `22.11.0` |
| `git diff --check` | Aprobado |

El entorno local usa Node `22.11.0`, inferior al mínimo declarado por algunas dependencias instaladas. Vitest y el build se verificaron también con Node `22.22.2`, sin cambiar manifiestos ni dependencias del proyecto.

## 5. Pendientes de gobernanza y revisión manual

- `bash scripts/github/pre-pr-gate.sh --pre-pr` no se ejecutó: la puerta exige un árbol limpio y su última fase puede reconciliar estados en GitHub Projects. Se debe ejecutar después de la aprobación y los commits, como paso previo a una PR.
- No se creó commit, push ni PR; requieren autorización humana explícita.
- La revisión manual de zoom al 200 % queda pendiente. Los tests automatizados verifican roles accesibles, cierre con `Escape`, estados de carga/vacío/error y reintento.
