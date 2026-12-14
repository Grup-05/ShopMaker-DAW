import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  ModuleDto,
  ModulesApiPort,
  SitesApiPort,
} from '../../../src/domain/ports';
import { CatalogView } from '../../../src/features/dashboard/presentation/CatalogView';
import { ModuleDetailModal } from '../../../src/features/modules/presentation/ModuleDetailModal';
import { LocalStorageMockApiAdapter } from '../../../src/infrastructure/api/mock/LocalStorageMockApiAdapter';

describe('ModuleDetailModal y flujo de compra simulada por sitio', () => {
  const paidModule: ModuleDto = {
    id: 'mod-analytics-pro',
    name: 'Analítica Avanzada',
    description:
      'Panel de métricas agregadas de tráfico, conversión y rendimiento por página.',
    category: 'marketing',
    status: 'available',
    version: '2.1.0',
    price: 19.5,
    permissions: ['read:site', 'analytics:basic'],
  };

  const freeModule: ModuleDto = {
    ...paidModule,
    id: 'mod-seo-free',
    name: 'SEO Esencial',
    price: 0,
    permissions: ['read:site'],
  };

  let mockAdapter: LocalStorageMockApiAdapter;

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    mockAdapter = new LocalStorageMockApiAdapter({
      minLatencyMs: 0,
      maxLatencyMs: 0,
    });
  });

  describe('[PBI-007][CA-03] module-detail-view', () => {
    it('debe mostrar la ficha completa del módulo con versión, precio simulado, descripción y permisos', async () => {
      render(
        <ModuleDetailModal
          module={paidModule}
          isOpen={true}
          onClose={vi.fn()}
          modulesApi={mockAdapter}
          sitesApi={mockAdapter}
        />,
      );

      const dialog = screen.getByRole('dialog', {
        name: /analítica avanzada/i,
      });
      expect(dialog).toBeVisible();
      expect(dialog).toHaveAttribute('aria-modal', 'true');

      expect(screen.getByText(/v2\.1\.0/i)).toBeVisible();
      expect(screen.getByText(/19[.,]50\s*€/)).toBeVisible();
      expect(
        screen.getByText(/panel de métricas agregadas/i),
      ).toBeVisible();
      expect(screen.getByText(/read:site/i)).toBeVisible();
      expect(screen.getByText(/analytics:basic/i)).toBeVisible();

      expect(
        await screen.findByLabelText(/sitio web destino/i),
      ).toBeVisible();
    });

    it('debe mostrar "Gratis" y botón "Activar gratis" cuando el precio es 0', async () => {
      render(
        <ModuleDetailModal
          module={freeModule}
          isOpen={true}
          onClose={vi.fn()}
          modulesApi={mockAdapter}
          sitesApi={mockAdapter}
        />,
      );

      expect(await screen.findByLabelText(/sitio web destino/i)).toBeVisible();
      expect(screen.getByText('Gratis')).toBeVisible();
      expect(
        await screen.findByRole('button', { name: /activar gratis/i }),
      ).toBeVisible();
    });

    it('debe cerrar la ficha de detalle al pulsar Escape', async () => {
      const onClose = vi.fn();
      const user = userEvent.setup();

      render(
        <ModuleDetailModal
          module={paidModule}
          isOpen={true}
          onClose={onClose}
          modulesApi={mockAdapter}
          sitesApi={mockAdapter}
        />,
      );

      await user.keyboard('{Escape}');
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  describe('[PBI-007][CA-04] simulated-module-purchase', () => {
    it('debe mostrar estado vacío y deshabilitar la compra si el usuario no tiene sitios web', async () => {
      const emptySitesApi: SitesApiPort = {
        getUserSites: vi.fn().mockResolvedValue([]),
        createSite: vi.fn(),
        deleteSite: vi.fn(),
      };

      render(
        <ModuleDetailModal
          module={paidModule}
          isOpen={true}
          onClose={vi.fn()}
          modulesApi={mockAdapter}
          sitesApi={emptySitesApi}
        />,
      );

      expect(
        await screen.findByText(/no tienes sitios web creados/i),
      ).toBeVisible();

      const purchaseBtn = screen.getByRole('button', {
        name: /comprar y activar módulo/i,
      });
      expect(purchaseBtn).toBeDisabled();
    });

    it('debe mostrar alerta de error con botón Reintentar si falla la activación', async () => {
      const failingModulesApi: ModulesApiPort = {
        getCatalog: mockAdapter.getCatalog.bind(mockAdapter),
        getInstalledModules: mockAdapter.getInstalledModules.bind(mockAdapter),
        installModule: vi
          .fn()
          .mockRejectedValueOnce(new Error('Fallo de red 500 simulado'))
          .mockResolvedValueOnce(undefined),
      };

      const user = userEvent.setup();
      render(
        <ModuleDetailModal
          module={paidModule}
          isOpen={true}
          onClose={vi.fn()}
          modulesApi={failingModulesApi}
          sitesApi={mockAdapter}
        />,
      );

      const buyBtn = await screen.findByRole('button', {
        name: /comprar y activar módulo/i,
      });
      await user.click(buyBtn);

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(/fallo de red 500 simulado/i);

      const retryBtn = screen.getByRole('button', { name: /reintentar/i });
      await user.click(retryBtn);

      expect(
        await screen.findByRole('status'),
      ).toHaveTextContent(/activado|instalado/i);
    });

    it('debe reintentar la consulta de titularidad tras un error sin comprar a ciegas', async () => {
      const modulesApi: ModulesApiPort = {
        getCatalog: mockAdapter.getCatalog.bind(mockAdapter),
        getInstalledModules: vi
          .fn()
          .mockRejectedValueOnce(new Error('No se pudo consultar la instalación'))
          .mockResolvedValueOnce([{ ...paidModule, status: 'installed' }]),
        installModule: vi.fn(),
      };

      const user = userEvent.setup();
      render(
        <ModuleDetailModal
          module={paidModule}
          isOpen={true}
          onClose={vi.fn()}
          modulesApi={modulesApi}
          sitesApi={mockAdapter}
        />,
      );

      expect(await screen.findByRole('alert')).toHaveTextContent(
        /no se pudo consultar la instalación/i,
      );

      await user.click(screen.getByRole('button', { name: /reintentar/i }));

      expect(
        await screen.findByRole('button', {
          name: /ya instalado en este sitio/i,
        }),
      ).toBeDisabled();
      expect(modulesApi.installModule).not.toHaveBeenCalled();
    });

    it('debe abrir el detalle desde CatalogView, comprar/activar el módulo para un sitio y persistirlo', async () => {
      const user = userEvent.setup();

      render(
        <CatalogView modulesApi={mockAdapter} sitesApi={mockAdapter} />,
      );

      await screen.findByRole('heading', { name: 'Carrito E-commerce' });

      const detailBtn = screen.getByRole('button', {
        name: /carrito e-commerce/i,
      });
      await user.click(detailBtn);

      const dialog = await screen.findByRole('dialog', {
        name: /carrito e-commerce/i,
      });
      expect(dialog).toBeVisible();

      const siteSelect = await screen.findByLabelText(/sitio web destino/i);
      expect(siteSelect).toHaveValue('site-demo-01');

      const activateBtn = screen.getByRole('button', {
        name: /comprar y activar módulo|activar gratis/i,
      });
      await user.click(activateBtn);

      await waitFor(async () => {
        const installed = await mockAdapter.getInstalledModules('site-demo-01');
        expect(installed.some((mod) => mod.id === 'mod-ecommerce-cart')).toBe(
          true,
        );
      });

      expect(
        await screen.findByRole('button', {
          name: /ya instalado en este sitio/i,
        }),
      ).toBeDisabled();
    });
  });
});
