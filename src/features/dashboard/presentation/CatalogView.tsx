import { useState } from 'react';
import type {
  ModuleDto,
  ModuleManifestDto,
  ModulesApiPort,
  SitesApiPort,
} from '../../../domain/ports';
import { CreateModuleModal } from '../../modules/presentation/CreateModuleModal';
import { ModuleDetailModal } from '../../modules/presentation/ModuleDetailModal';
import { useCatalog } from '../application/useCatalog';
import { ModuleCard } from './ModuleCard';
import './CatalogView.css';

export interface CatalogViewProps {
  readonly modulesApi?: ModulesApiPort;
  readonly sitesApi?: SitesApiPort;
  readonly onInstallModule?: (module: ModuleDto) => void;
}

const CATEGORIES = [
  { id: 'all', label: 'Todos' },
  { id: 'ecommerce', label: 'E-commerce' },
  { id: 'marketing', label: 'Marketing' },
  { id: 'contenido', label: 'Contenido' },
  { id: 'seo', label: 'SEO' },
] as const;

export function CatalogView({
  modulesApi,
  sitesApi,
  onInstallModule,
}: CatalogViewProps) {
  const {
    filteredModules,
    loading,
    error,
    searchTerm,
    selectedCategory,
    setSearchTerm,
    setSelectedCategory,
    resetFilters,
    reload,
  } = useCatalog(modulesApi);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedModule, setSelectedModule] = useState<ModuleDto | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleRegisterModule = async (
    manifest: ModuleManifestDto,
  ): Promise<ModuleDto> => {
    if (!modulesApi?.registerModule) {
      throw new Error(
        'El adaptador actual de módulos no soporta el registro por manifiesto.',
      );
    }

    const created = await modulesApi.registerModule(manifest);
    await reload();
    setStatusMessage(
      `Módulo "${created.name}" registrado en la tienda correctamente.`,
    );
    return created;
  };

  return (
    <section className="catalog-view" aria-labelledby="catalog-heading">
      <div className="catalog-view__header">
        <div className="catalog-view__header-text">
          <h2 id="catalog-heading" className="catalog-view__title">
            Catálogo de Módulos
          </h2>
          <p className="catalog-view__subtitle">
            Descubre, amplía y potencia tu tienda o sitio web con extensiones oficiales.
          </p>
        </div>

        <button
          type="button"
          className="catalog-view__add-btn"
          onClick={() => setIsCreateModalOpen(true)}
        >
          + Añadir Módulo a la Tienda
        </button>
      </div>

      {statusMessage && (
        <div
          className="catalog-view__status-banner"
          role="status"
          aria-live="polite"
        >
          {statusMessage}
        </div>
      )}

      <div className="catalog-view__toolbar">
        <div className="catalog-view__search-wrapper">
          <input
            type="search"
            className="catalog-view__search-input"
            aria-label="Buscar módulos"
            placeholder="Buscar módulos por nombre o descripción..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div
          className="catalog-view__categories"
          role="group"
          aria-label="Filtrar por categoría"
        >
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className="catalog-view__category-btn"
              aria-pressed={selectedCategory === cat.id}
              onClick={() => setSelectedCategory(cat.id)}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="catalog-view__error-alert" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="catalog-view__reset-btn"
            onClick={() => void reload()}
          >
            Reintentar
          </button>
        </div>
      )}

      {loading && !error && (
        <div className="catalog-view__state-box" role="status">
          <p>Cargando catálogo de extensiones...</p>
        </div>
      )}

      {!loading && !error && filteredModules.length === 0 && (
        <div className="catalog-view__state-box">
          <h3 className="catalog-view__empty-title">
            No se encontraron módulos coincidentes
          </h3>
          <p className="catalog-view__empty-desc">
            Prueba a modificar los términos de búsqueda o cambiar la categoría
            seleccionada.
          </p>
          <button
            type="button"
            className="catalog-view__reset-btn"
            onClick={resetFilters}
          >
            Limpiar filtros
          </button>
        </div>
      )}

      {!loading && !error && filteredModules.length > 0 && (
        <div
          className="catalog-view__grid"
          role="region"
          aria-label="Listado de extensiones disponibles"
        >
          {filteredModules.map((module) => (
            <ModuleCard
              key={module.id}
              module={module}
              onInstall={(mod) => {
                onInstallModule?.(mod);
                setSelectedModule(mod);
              }}
            />
          ))}
        </div>
      )}

      <CreateModuleModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSubmit={handleRegisterModule}
      />

      <ModuleDetailModal
        module={selectedModule}
        isOpen={selectedModule !== null}
        onClose={() => setSelectedModule(null)}
        modulesApi={modulesApi}
        sitesApi={sitesApi}
        onPurchased={(_siteId, moduleId) => {
          const purchasedName =
            selectedModule?.id === moduleId ? selectedModule.name : moduleId;
          setStatusMessage(
            `Módulo "${purchasedName}" activado en el sitio seleccionado.`,
          );
          void reload();
        }}
      />
    </section>
  );
}
