import { useEffect, useRef, type KeyboardEvent } from 'react';
import type {
  ModuleDto,
  ModulesApiPort,
  SitesApiPort,
} from '../../../domain/ports';
import { useModulePurchase } from '../application/useModulePurchase';
import {
  MODULE_PERMISSION_DESCRIPTIONS,
  type AllowedModulePermission,
} from '../domain/validateModuleManifest';
import './ModuleDetailModal.css';

export interface ModuleDetailModalProps {
  readonly module: ModuleDto | null;
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly modulesApi?: ModulesApiPort;
  readonly sitesApi?: SitesApiPort;
  readonly onPurchased?: (siteId: string, moduleId: string) => void;
}

function formatPriceLabel(price?: number): string {
  if (price === undefined || price === 0) {
    return 'Gratis';
  }
  return `${price.toFixed(2).replace('.', ',')} €`;
}

export function ModuleDetailModal({
  module,
  isOpen,
  onClose,
  modulesApi,
  sitesApi,
  onPurchased,
}: ModuleDetailModalProps) {
  const {
    sites,
    selectedSiteId,
    setSelectedSiteId,
    isInstalledOnSelectedSite,
    loadingSites,
    loadingInstallation,
    installationCheckFailed,
    purchasing,
    error,
    successMessage,
    purchaseModule,
    retryLoadSites,
    retryLoadInstallation,
  } = useModulePurchase({
    module,
    isOpen,
    modulesApi,
    sitesApi,
    onPurchased,
  });

  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const timer = setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 50);
    return () => clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handleWindowKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleWindowKeyDown);
    return () => {
      window.removeEventListener('keydown', handleWindowKeyDown);
    };
  }, [isOpen, onClose]);

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab' || !dialogRef.current) return;

    const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    if (focusable.length === 0) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  if (!isOpen || !module) {
    return null;
  }

  const isFree = module.price === undefined || module.price === 0;
  const permissions = module.permissions ?? [];
  const cannotPurchase =
    loadingSites ||
    loadingInstallation ||
    installationCheckFailed ||
    purchasing ||
    sites.length === 0 ||
    isInstalledOnSelectedSite;

  let actionLabel = isFree ? 'Activar gratis' : 'Comprar y activar módulo';
  if (isInstalledOnSelectedSite) {
    actionLabel = 'Ya instalado en este sitio';
  } else if (purchasing) {
    actionLabel = 'Activando...';
  }

  return (
    <div
      className="module-detail__backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        className="module-detail__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="module-detail-title"
        onKeyDown={handleKeyDown}
      >
        <div className="module-detail__header">
          <div className="module-detail__heading-group">
            <h2 id="module-detail-title" className="module-detail__title">
              {module.name}
            </h2>
            <div className="module-detail__meta">
              <span className="module-detail__badge">v{module.version}</span>
              <span className="module-detail__badge">{module.category}</span>
              <span className="module-detail__price">
                {formatPriceLabel(module.price)}
              </span>
            </div>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            className="module-detail__close-btn"
            aria-label="Cerrar ficha de detalle"
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <div className="module-detail__body">
          <p className="module-detail__description">{module.description}</p>

          <section
            className="module-detail__section"
            aria-labelledby="module-permissions-heading"
          >
            <h3
              id="module-permissions-heading"
              className="module-detail__section-title"
            >
              Permisos requeridos
            </h3>
            {permissions.length === 0 ? (
              <p className="module-detail__muted">
                Este módulo no requiere permisos especiales adicionales.
              </p>
            ) : (
              <ul className="module-detail__permissions">
                {permissions.map((perm) => (
                  <li key={perm} className="module-detail__permission-item">
                    <code>{perm}</code>
                    <span>
                      {MODULE_PERMISSION_DESCRIPTIONS[
                        perm as AllowedModulePermission
                      ] ?? 'Permiso declarado en el manifiesto'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section
            className="module-detail__section"
            aria-labelledby="module-checkout-heading"
          >
            <h3
              id="module-checkout-heading"
              className="module-detail__section-title"
            >
              Activación simulada por sitio
            </h3>

            {loadingSites && (
              <p className="module-detail__status" role="status">
                Cargando tus sitios web...
              </p>
            )}

            {!loadingSites && sites.length === 0 && !error && (
              <p className="module-detail__empty">
                No tienes sitios web creados todavía. Crea uno desde «Mis
                Sitios» para activar este módulo.
              </p>
            )}

            {!loadingSites && sites.length > 0 && (
              <div className="module-detail__field">
                <label
                  htmlFor="module-target-site"
                  className="module-detail__label"
                >
                  Sitio web destino
                </label>
                <select
                  id="module-target-site"
                  className="module-detail__select"
                  value={selectedSiteId}
                  onChange={(e) => setSelectedSiteId(e.target.value)}
                  disabled={purchasing}
                >
                  {sites.map((site) => (
                    <option key={site.id} value={site.id}>
                      {site.name} ({site.subdomain})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {loadingInstallation && (
              <p className="module-detail__status" role="status">
                Comprobando si el módulo está instalado en este sitio...
              </p>
            )}

            {error && (
              <div className="module-detail__alert" role="alert">
                <span>{error}</span>
                <button
                  type="button"
                  className="module-detail__retry-btn"
                  onClick={() => {
                    if (sites.length === 0) {
                      void retryLoadSites();
                    } else if (installationCheckFailed) {
                      void retryLoadInstallation();
                    } else {
                      void purchaseModule();
                    }
                  }}
                >
                  Reintentar
                </button>
              </div>
            )}

            {successMessage && (
              <div
                className="module-detail__success"
                role="status"
                aria-live="polite"
              >
                {successMessage}
              </div>
            )}
          </section>
        </div>

        <div className="module-detail__actions">
          <button
            type="button"
            className="module-detail__cancel-btn"
            onClick={onClose}
          >
            Cerrar
          </button>
          <button
            type="button"
            className="module-detail__purchase-btn"
            disabled={cannotPurchase}
            onClick={() => void purchaseModule()}
          >
            {actionLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
