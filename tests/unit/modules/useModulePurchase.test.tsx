import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  ModuleDto,
  ModulesApiPort,
  SiteDto,
  SitesApiPort,
} from '../../../src/domain/ports';
import { useModulePurchase } from '../../../src/features/modules/application/useModulePurchase';

describe('[PBI-007][CA-04] simulated-module-purchase (hook useModulePurchase)', () => {
  const sitesFixture: readonly SiteDto[] = [
    {
      id: 'site-1',
      name: 'Tienda Principal',
      subdomain: 'tienda-principal.shopmaker.local',
      status: 'draft',
      category: 'ecommerce',
      createdAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-01T10:00:00.000Z',
    },
    {
      id: 'site-2',
      name: 'Blog Corporativo',
      subdomain: 'blog-corporativo.shopmaker.local',
      status: 'published',
      category: 'contenido',
      createdAt: '2026-12-02T10:00:00.000Z',
      updatedAt: '2026-12-02T10:00:00.000Z',
    },
  ];

  const moduleFixture: ModuleDto = {
    id: 'mod-ecommerce-cart',
    name: 'Carrito E-commerce',
    description: 'Cesta de compra y flujo de pedido simulado.',
    category: 'ecommerce',
    status: 'available',
    version: '1.2.0',
    price: 29.99,
    permissions: ['read:site', 'read:catalog'],
  };

  let installedBySite: Record<string, ModuleDto[]>;
  let sitesApi: SitesApiPort;
  let modulesApi: ModulesApiPort;

  beforeEach(() => {
    installedBySite = {
      'site-1': [],
      'site-2': [{ ...moduleFixture, status: 'installed' }],
    };

    sitesApi = {
      getUserSites: vi.fn().mockResolvedValue(sitesFixture),
      createSite: vi.fn(),
      deleteSite: vi.fn(),
    };

    modulesApi = {
      getCatalog: vi.fn().mockResolvedValue([moduleFixture]),
      getInstalledModules: vi.fn(async (siteId: string) => {
        return installedBySite[siteId] ?? [];
      }),
      installModule: vi.fn(async (siteId: string, moduleId: string) => {
        const list = installedBySite[siteId] ?? [];
        if (!list.some((m) => m.id === moduleId)) {
          installedBySite[siteId] = [
            ...list,
            { ...moduleFixture, id: moduleId, status: 'installed' },
          ];
        }
      }),
    };
  });

  it('carga los sitios del usuario y detecta si el módulo ya está instalado en el sitio seleccionado', async () => {
    const { result } = renderHook(() =>
      useModulePurchase({
        module: moduleFixture,
        isOpen: true,
        modulesApi,
        sitesApi,
      }),
    );

    await waitFor(() => {
      expect(result.current.loadingSites).toBe(false);
    });

    expect(result.current.sites).toHaveLength(2);
    expect(result.current.selectedSiteId).toBe('site-1');
    expect(result.current.isInstalledOnSelectedSite).toBe(false);

    act(() => {
      result.current.setSelectedSiteId('site-2');
    });

    await waitFor(() => {
      expect(result.current.isInstalledOnSelectedSite).toBe(true);
    });
  });

  it('ejecuta la compra simulada para el sitio seleccionado y actualiza la titularidad', async () => {
    const onPurchased = vi.fn();
    const { result } = renderHook(() =>
      useModulePurchase({
        module: moduleFixture,
        isOpen: true,
        modulesApi,
        sitesApi,
        onPurchased,
      }),
    );

    await waitFor(() => {
      expect(result.current.loadingSites).toBe(false);
    });

    let purchased = false;
    await act(async () => {
      purchased = await result.current.purchaseModule();
    });

    expect(purchased).toBe(true);
    expect(modulesApi.installModule).toHaveBeenCalledWith(
      'site-1',
      'mod-ecommerce-cart',
    );
    expect(result.current.isInstalledOnSelectedSite).toBe(true);
    expect(result.current.successMessage).toMatch(/activado|instalado/i);
    expect(onPurchased).toHaveBeenCalledWith('site-1', 'mod-ecommerce-cart');
  });

  it('expone un error recuperable cuando falla installModule y permite reintentar', async () => {
    vi.mocked(modulesApi.installModule)
      .mockRejectedValueOnce(new Error('Error 500: fallo de red simulado'))
      .mockResolvedValueOnce(undefined);

    const { result } = renderHook(() =>
      useModulePurchase({
        module: moduleFixture,
        isOpen: true,
        modulesApi,
        sitesApi,
      }),
    );

    await waitFor(() => {
      expect(result.current.loadingSites).toBe(false);
    });

    let firstAttempt = true;
    await act(async () => {
      firstAttempt = await result.current.purchaseModule();
    });

    expect(firstAttempt).toBe(false);
    expect(result.current.error).toMatch(/fallo de red simulado/i);

    let retryAttempt = false;
    await act(async () => {
      retryAttempt = await result.current.purchaseModule();
    });

    expect(retryAttempt).toBe(true);
    expect(result.current.error).toBeNull();
  });
});
