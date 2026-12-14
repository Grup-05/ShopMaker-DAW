import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ModuleDto,
  ModulesApiPort,
  SiteDto,
  SitesApiPort,
} from '../../../domain/ports';

export interface UseModulePurchaseParams {
  readonly module: ModuleDto | null;
  readonly isOpen: boolean;
  readonly modulesApi?: ModulesApiPort;
  readonly sitesApi?: SitesApiPort;
  readonly onPurchased?: (siteId: string, moduleId: string) => void;
}

export interface UseModulePurchaseReturn {
  readonly sites: readonly SiteDto[];
  readonly selectedSiteId: string;
  readonly setSelectedSiteId: (siteId: string) => void;
  readonly isInstalledOnSelectedSite: boolean;
  readonly loadingSites: boolean;
  readonly loadingInstallation: boolean;
  readonly installationCheckFailed: boolean;
  readonly purchasing: boolean;
  readonly error: string | null;
  readonly successMessage: string | null;
  readonly purchaseModule: () => Promise<boolean>;
  readonly retryLoadSites: () => Promise<void>;
  readonly retryLoadInstallation: () => Promise<void>;
}

export function useModulePurchase({
  module,
  isOpen,
  modulesApi,
  sitesApi,
  onPurchased,
}: UseModulePurchaseParams): UseModulePurchaseReturn {
  const [sites, setSites] = useState<readonly SiteDto[]>([]);
  const [selectedSiteId, setSelectedSiteId] = useState('');
  const [installedIds, setInstalledIds] = useState<readonly string[]>([]);
  const [installedSiteId, setInstalledSiteId] = useState('');
  const [loadingSites, setLoadingSites] = useState(false);
  const [loadingInstallation, setLoadingInstallation] = useState(false);
  const [installationCheckFailed, setInstallationCheckFailed] = useState(false);
  const [purchasing, setPurchasing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const installationRequestId = useRef(0);

  const loadSites = useCallback(async () => {
    if (!isOpen || !module) {
      return;
    }
    if (!sitesApi) {
      setSites([]);
      setSelectedSiteId('');
      setLoadingSites(false);
      return;
    }

    setLoadingSites(true);
    setError(null);
    try {
      const userSites = await sitesApi.getUserSites();
      setSites(userSites);
      setSelectedSiteId((prev) =>
        userSites.some((site) => site.id === prev)
          ? prev
          : (userSites[0]?.id ?? ''),
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudieron cargar tus sitios web.';
      setError(msg);
      setSites([]);
      setSelectedSiteId('');
    } finally {
      setLoadingSites(false);
    }
  }, [isOpen, module, sitesApi]);

  const loadInstalledForSite = useCallback(
    async (siteId: string) => {
      const requestId = ++installationRequestId.current;
      if (!isOpen || !module || !siteId) {
        setInstalledIds([]);
        setInstalledSiteId('');
        setLoadingInstallation(false);
        setInstallationCheckFailed(false);
        return;
      }

      setInstalledIds([]);
      setInstalledSiteId('');
      setLoadingInstallation(true);
      setInstallationCheckFailed(false);
      setError(null);

      if (!modulesApi?.getInstalledModules) {
        setInstalledIds(
          module.status === 'installed' ? [module.id] : [],
        );
        setInstalledSiteId(siteId);
        setLoadingInstallation(false);
        return;
      }

      try {
        const installed = await modulesApi.getInstalledModules(siteId);
        if (requestId === installationRequestId.current) {
          setInstalledIds(installed.map((item) => item.id));
          setInstalledSiteId(siteId);
        }
      } catch (err) {
        if (requestId === installationRequestId.current) {
          setError(
            err instanceof Error
              ? err.message
              : 'No se pudo consultar la instalación del módulo.',
          );
          setInstallationCheckFailed(true);
        }
      } finally {
        if (requestId === installationRequestId.current) {
          setLoadingInstallation(false);
        }
      }
    },
    [isOpen, module, modulesApi],
  );

  useEffect(() => {
    if (!isOpen || !module) {
      setError(null);
      setSuccessMessage(null);
      setPurchasing(false);
      setLoadingInstallation(false);
      setInstallationCheckFailed(false);
      return;
    }
    setSuccessMessage(null);
    setError(null);
    void loadSites();
  }, [isOpen, module, loadSites]);

  useEffect(() => {
    if (selectedSiteId) {
      void loadInstalledForSite(selectedSiteId);
    } else {
      setInstalledIds([]);
    }
  }, [selectedSiteId, loadInstalledForSite]);

  const isInstalledOnSelectedSite = Boolean(
    module &&
      installedSiteId === selectedSiteId &&
      installedIds.includes(module.id),
  );

  const handleSelectSite = useCallback((siteId: string) => {
    setSelectedSiteId(siteId);
    setError(null);
    setSuccessMessage(null);
  }, []);

  const purchaseModule = useCallback(async (): Promise<boolean> => {
    if (loadingInstallation || installationCheckFailed) {
      return false;
    }

    if (!module || !selectedSiteId || !modulesApi) {
      setError('Selecciona un sitio web válido para activar este módulo.');
      return false;
    }

    setPurchasing(true);
    setError(null);
    setSuccessMessage(null);

    try {
      await modulesApi.installModule(selectedSiteId, module.id);
      setInstalledIds((prev) =>
        prev.includes(module.id) ? prev : [...prev, module.id],
      );
      setSuccessMessage(
        `Módulo "${module.name}" activado correctamente en el sitio seleccionado.`,
      );
      onPurchased?.(selectedSiteId, module.id);
      return true;
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo completar la compra simulada del módulo.';
      setError(msg);
      return false;
    } finally {
      setPurchasing(false);
    }
  }, [
    loadingInstallation,
    installationCheckFailed,
    module,
    selectedSiteId,
    modulesApi,
    onPurchased,
  ]);

  const retryLoadInstallation = useCallback(async () => {
    if (selectedSiteId) {
      await loadInstalledForSite(selectedSiteId);
    }
  }, [selectedSiteId, loadInstalledForSite]);

  return {
    sites,
    selectedSiteId,
    setSelectedSiteId: handleSelectSite,
    isInstalledOnSelectedSite,
    loadingSites,
    loadingInstallation,
    installationCheckFailed,
    purchasing,
    error,
    successMessage,
    purchaseModule,
    retryLoadSites: loadSites,
    retryLoadInstallation,
  };
}
