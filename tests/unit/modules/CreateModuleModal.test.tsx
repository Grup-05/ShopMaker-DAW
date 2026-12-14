import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CatalogView } from '../../../src/features/dashboard/presentation/CatalogView';
import { CreateModuleModal } from '../../../src/features/modules/presentation/CreateModuleModal';
import { LocalStorageMockApiAdapter } from '../../../src/infrastructure/api/mock/LocalStorageMockApiAdapter';

describe('[PBI-007][CA-02] create-store-module-modal', () => {
  const defaultProps = {
    isOpen: true,
    onClose: vi.fn(),
    onSubmit: vi.fn().mockResolvedValue({
      id: 'mod-faq-accordion',
      name: 'Acordeón FAQ',
      description: 'Preguntas frecuentes desplegables con soporte de teclado.',
      category: 'contenido',
      version: '1.0.0',
      price: 9.99,
      permissions: ['read:site', 'write:blocks'],
      status: 'available' as const,
    }),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('debe renderizarse como diálogo modal accesible con role="dialog" y aria-modal="true"', () => {
    render(<CreateModuleModal {...defaultProps} />);

    const dialog = screen.getByRole('dialog', {
      name: /añadir módulo a la tienda/i,
    });
    expect(dialog).toBeVisible();
    expect(dialog).toHaveAttribute('aria-modal', 'true');

    expect(screen.getByLabelText(/identificador|id del módulo/i)).toBeVisible();
    expect(screen.getByLabelText(/nombre del módulo/i)).toBeVisible();
    expect(screen.getByLabelText(/descripción/i)).toBeVisible();
    expect(screen.getByLabelText(/versión/i)).toBeVisible();
    expect(screen.getByLabelText(/categoría/i)).toBeVisible();
    expect(screen.getByLabelText(/precio/i)).toBeVisible();

    expect(
      screen.getByRole('button', { name: /registrar módulo|añadir módulo/i }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: /cancelar/i })).toBeVisible();
  });

  it('no debe renderizar nada cuando isOpen es false', () => {
    render(<CreateModuleModal {...defaultProps} isOpen={false} />);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('debe cerrar el modal al pulsar Escape', async () => {
    const user = userEvent.setup();
    render(<CreateModuleModal {...defaultProps} />);

    await user.keyboard('{Escape}');
    expect(defaultProps.onClose).toHaveBeenCalledTimes(1);
  });

  it('debe mostrar errores accesibles en línea y bloquear el envío si el manifiesto es inválido', async () => {
    const user = userEvent.setup();
    render(<CreateModuleModal {...defaultProps} />);

    const submitBtn = screen.getByRole('button', {
      name: /registrar módulo|añadir módulo/i,
    });
    await user.click(submitBtn);

    expect(defaultProps.onSubmit).not.toHaveBeenCalled();
    const alert = await screen.findByRole('alert');
    expect(alert).toBeVisible();
  });

  it('debe validar, enviar un manifiesto válido y cerrar el modal', async () => {
    const user = userEvent.setup();
    render(<CreateModuleModal {...defaultProps} />);

    await user.type(
      screen.getByLabelText(/identificador|id del módulo/i),
      'mod-faq-accordion',
    );
    await user.type(
      screen.getByLabelText(/nombre del módulo/i),
      'Acordeón FAQ',
    );
    await user.type(
      screen.getByLabelText(/descripción/i),
      'Preguntas frecuentes desplegables con soporte de teclado.',
    );

    const versionInput = screen.getByLabelText(/versión/i);
    await user.clear(versionInput);
    await user.type(versionInput, '1.0.0');

    const priceInput = screen.getByLabelText(/precio/i);
    await user.clear(priceInput);
    await user.type(priceInput, '9.99');

    await user.click(screen.getByLabelText(/read:site/i));
    await user.click(screen.getByLabelText(/write:blocks/i));

    const submitBtn = screen.getByRole('button', {
      name: /registrar módulo|añadir módulo/i,
    });
    await user.click(submitBtn);

    await waitFor(() => {
      expect(defaultProps.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'mod-faq-accordion',
          name: 'Acordeón FAQ',
          version: '1.0.0',
          price: 9.99,
          permissions: expect.arrayContaining(['read:site', 'write:blocks']),
        }),
      );
    });
    expect(defaultProps.onClose).toHaveBeenCalled();
  });

  it('debe cargar un manifiesto JSON válido en el formulario y registrarlo', async () => {
    const user = userEvent.setup();
    render(<CreateModuleModal {...defaultProps} />);

    fireEvent.change(screen.getByLabelText(/manifiesto json/i), {
      target: {
        value: JSON.stringify({
          id: 'mod-reservas-json',
          name: 'Reservas JSON',
          description: 'Gestión de reservas importada desde manifiesto.',
          category: 'general',
          version: '2.3.0',
          icon: 'calendar',
          price: 14.5,
          permissions: ['read:site', 'manage:forms'],
          blockTemplate: {
            title: 'Reservar ahora',
            content: 'Completa el formulario de reserva.',
          },
        }),
      },
    });
    await user.click(
      screen.getByRole('button', { name: /cargar manifiesto json/i }),
    );

    expect(
      screen.getByRole('status'),
    ).toHaveTextContent(/manifiesto json válido/i);
    expect(screen.getByLabelText(/id del módulo/i)).toHaveValue(
      'mod-reservas-json',
    );
    expect(screen.getByLabelText(/nombre del módulo/i)).toHaveValue(
      'Reservas JSON',
    );

    await user.click(
      screen.getByRole('button', { name: /^registrar módulo$/i }),
    );

    await waitFor(() => {
      expect(defaultProps.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'mod-reservas-json',
          category: 'general',
          icon: 'calendar',
          price: 14.5,
          permissions: ['read:site', 'manage:forms'],
          blockTemplate: {
            title: 'Reservar ahora',
            content: 'Completa el formulario de reserva.',
          },
        }),
      );
    });
  });

  it('debe rechazar un manifiesto JSON con contenido ejecutable', async () => {
    const user = userEvent.setup();
    render(<CreateModuleModal {...defaultProps} />);

    fireEvent.change(screen.getByLabelText(/manifiesto json/i), {
      target: {
        value: JSON.stringify({
          id: 'mod-inseguro',
          name: 'Módulo inseguro',
          description: '<script>alert(1)</script>',
          category: 'general',
          version: '1.0.0',
        }),
      },
    });
    await user.click(
      screen.getByRole('button', { name: /cargar manifiesto json/i }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /patrones inseguros/i,
    );
    await user.click(
      screen.getByRole('button', { name: /^registrar módulo$/i }),
    );
    expect(defaultProps.onSubmit).not.toHaveBeenCalled();
  });

  it('debe integrarse con CatalogView creando un módulo que persiste tras recargar', async () => {
    const user = userEvent.setup();
    const mockAdapter = new LocalStorageMockApiAdapter({
      minLatencyMs: 0,
      maxLatencyMs: 0,
    });

    const { unmount } = render(<CatalogView modulesApi={mockAdapter} />);

    await screen.findByRole('heading', { name: 'Carrito E-commerce' });

    const openModalBtn = screen.getByRole('button', {
      name: /añadir módulo a la tienda/i,
    });
    await user.click(openModalBtn);

    await user.type(
      screen.getByLabelText(/identificador|id del módulo/i),
      'mod-reservas-citas',
    );
    await user.type(
      screen.getByLabelText(/nombre del módulo/i),
      'Reservas y Citas',
    );
    await user.type(
      screen.getByLabelText(/descripción/i),
      'Calendario accesible para reservar citas online.',
    );

    await user.click(
      screen.getByRole('button', { name: /^registrar módulo$/i }),
    );

    expect(
      await screen.findByRole('heading', { name: 'Reservas y Citas' }),
    ).toBeVisible();

    const status = screen.getByRole('status');
    expect(status).toHaveTextContent(/reservas y citas/i);

    unmount();

    const reloadedAdapter = new LocalStorageMockApiAdapter({
      minLatencyMs: 0,
      maxLatencyMs: 0,
    });
    render(<CatalogView modulesApi={reloadedAdapter} />);

    expect(
      await screen.findByRole('heading', { name: 'Reservas y Citas' }),
    ).toBeVisible();
  });
});
