import { describe, expect, it } from 'vitest';
import {
  ALLOWED_MODULE_CATEGORIES,
  ALLOWED_MODULE_PERMISSIONS,
  validateModuleManifest,
} from '../../../src/features/modules/domain/validateModuleManifest';

describe('[PBI-007][CA-01] module-manifest-validation', () => {
  const validInput = {
    id: 'mod-newsletter-pro',
    name: 'Newsletter Pro',
    description: 'Bloque de suscripción a boletín con confirmación accesible.',
    category: 'marketing',
    version: '1.2.0',
    price: 14.99,
    permissions: ['read:site', 'manage:forms'],
    blockTemplate: {
      title: 'Suscríbete al boletín',
      content: 'Recibe novedades semanales directamente en tu correo.',
    },
  };

  it('acepta un manifiesto declarativo válido y normalizado', () => {
    const result = validateModuleManifest(validInput);

    expect(ALLOWED_MODULE_CATEGORIES).toContain('marketing');
    expect(ALLOWED_MODULE_PERMISSIONS).toContain('read:site');
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
    expect(result.manifest).toEqual({
      id: 'mod-newsletter-pro',
      name: 'Newsletter Pro',
      description: 'Bloque de suscripción a boletín con confirmación accesible.',
      category: 'marketing',
      version: '1.2.0',
      price: 14.99,
      permissions: ['read:site', 'manage:forms'],
      blockTemplate: {
        title: 'Suscríbete al boletín',
        content: 'Recibe novedades semanales directamente en tu correo.',
      },
    });
  });

  it('acepta un módulo gratuito (precio 0) sin permisos adicionales', () => {
    const result = validateModuleManifest({
      ...validInput,
      price: 0,
      permissions: [],
    });

    expect(result.valid).toBe(true);
    expect(result.manifest?.price).toBe(0);
    expect(result.manifest?.permissions).toEqual([]);
  });

  it('rechaza campos obligatorios vacíos (id, name, description)', () => {
    const result = validateModuleManifest({
      ...validInput,
      id: '   ',
      name: '',
      description: '',
    });

    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.field === 'id')).toBe(true);
    expect(result.errors.some((e) => e.field === 'name')).toBe(true);
    expect(result.errors.some((e) => e.field === 'description')).toBe(true);
  });

  it('rechaza identificadores que no sean slug kebab-case válido', () => {
    const result = validateModuleManifest({
      ...validInput,
      id: 'Mod Invalido_123!',
    });

    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.field === 'id')).toBe(true);
  });

  it('rechaza versiones que no sigan SemVer estricto X.Y.Z', () => {
    for (const badVersion of [
      '1.0',
      'v1.0.0',
      '1.0.0.1',
      '01.0.0',
      'latest',
    ]) {
      const result = validateModuleManifest({
        ...validInput,
        version: badVersion,
      });

      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.field === 'version')).toBe(true);
    }
  });

  it('rechaza precios negativos o categorías no soportadas', () => {
    const result = validateModuleManifest({
      ...validInput,
      category: 'cripto-hacks',
      price: -10,
    });

    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.field === 'category')).toBe(true);
    expect(result.errors.some((e) => e.field === 'price')).toBe(true);
  });

  it('rechaza permisos fuera de la lista blanca permitida', () => {
    const result = validateModuleManifest({
      ...validInput,
      permissions: ['read:site', 'system:exec', 'admin:root'],
    });

    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.field === 'permissions')).toBe(true);
  });

  it('rechaza payloads inseguros con <script>, javascript:, on* o eval/new Function', () => {
    const payloads = [
      { ...validInput, name: '<script>alert(1)</script>' },
      { ...validInput, description: 'Ir a javascript:alert(1)' },
      {
        ...validInput,
        blockTemplate: {
          title: 'Oferta',
          content: '<img src=x onerror=alert(1)>',
        },
      },
      {
        ...validInput,
        blockTemplate: {
          title: 'eval("alert(1)")',
          content: 'Texto',
        },
      },
      {
        ...validInput,
        description: 'Usa new Function("return 1")',
      },
    ];

    for (const payload of payloads) {
      const result = validateModuleManifest(payload);
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    }
  });
});
