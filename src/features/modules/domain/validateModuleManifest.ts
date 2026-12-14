import type { ModuleManifestDto } from '../../../domain/ports';

export const ALLOWED_MODULE_CATEGORIES = [
  'ecommerce',
  'marketing',
  'contenido',
  'seo',
  'general',
] as const;

export type AllowedModuleCategory = (typeof ALLOWED_MODULE_CATEGORIES)[number];

export const ALLOWED_MODULE_PERMISSIONS = [
  'read:site',
  'write:blocks',
  'manage:forms',
  'read:catalog',
  'analytics:basic',
] as const;

export type AllowedModulePermission =
  (typeof ALLOWED_MODULE_PERMISSIONS)[number];

export const MODULE_PERMISSION_DESCRIPTIONS: Record<
  AllowedModulePermission,
  string
> = {
  'read:site': 'Leer metadatos y configuración básica del sitio web',
  'write:blocks': 'Insertar y configurar bloques propios en el editor',
  'manage:forms': 'Gestionar envíos y validaciones de formularios',
  'read:catalog': 'Consultar productos o elementos del catálogo',
  'analytics:basic': 'Registrar métricas agregadas de uso sin datos personales',
};

export interface ManifestValidationError {
  readonly field: string;
  readonly message: string;
}

export interface ModuleManifestInput {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly category: string;
  readonly version: string;
  readonly price?: number;
  readonly permissions?: readonly string[];
  readonly icon?: string;
  readonly blockTemplate?: {
    readonly title: string;
    readonly content: string;
  };
}

export interface ManifestValidationResult {
  readonly valid: boolean;
  readonly errors: readonly ManifestValidationError[];
  readonly manifest?: ModuleManifestDto;
}

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SEMVER_REGEX = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const UNSAFE_PATTERNS: readonly RegExp[] = [
  /<\s*script\b/i,
  /javascript\s*:/i,
  /\bon[a-z]+\s*=/i,
  /\beval\s*\(/i,
  /\bnew\s+Function\b/i,
];

function containsUnsafeCode(value: string): boolean {
  return UNSAFE_PATTERNS.some((pattern) => pattern.test(value));
}

function validateSafeTextField(
  field: string,
  label: string,
  value: string,
  minLength: number,
  errors: ManifestValidationError[],
): string {
  const trimmed = value.trim();
  if (!trimmed) {
    errors.push({ field, message: `El campo ${label} es obligatorio.` });
    return trimmed;
  }
  if (trimmed.length < minLength) {
    errors.push({
      field,
      message: `El campo ${label} debe tener al menos ${minLength} caracteres.`,
    });
  }
  if (containsUnsafeCode(trimmed)) {
    errors.push({
      field,
      message: `El campo ${label} contiene patrones inseguros o código ejecutable no permitido.`,
    });
  }
  return trimmed;
}

/**
 * Valida estáticamente un manifiesto declarativo de módulo sin ejecutar código dinámico.
 */
export function validateModuleManifest(
  input: ModuleManifestInput,
): ManifestValidationResult {
  const errors: ManifestValidationError[] = [];

  const id = input.id.trim();
  if (!id) {
    errors.push({
      field: 'id',
      message: 'El identificador del módulo es obligatorio.',
    });
  } else if (!SLUG_REGEX.test(id)) {
    errors.push({
      field: 'id',
      message:
        'El identificador debe ser un slug en minúsculas y guiones (ej. mod-newsletter-pro).',
    });
  }

  const name = validateSafeTextField('name', 'nombre', input.name, 2, errors);
  const description = validateSafeTextField(
    'description',
    'descripción',
    input.description,
    5,
    errors,
  );

  const category = input.category.trim().toLowerCase();
  if (
    !ALLOWED_MODULE_CATEGORIES.includes(category as AllowedModuleCategory)
  ) {
    errors.push({
      field: 'category',
      message: `Categoría no permitida. Usa una de: ${ALLOWED_MODULE_CATEGORIES.join(', ')}.`,
    });
  }

  const version = input.version.trim();
  if (!SEMVER_REGEX.test(version)) {
    errors.push({
      field: 'version',
      message: 'La versión debe seguir formato SemVer estricto (ej. 1.0.0).',
    });
  }

  const rawPrice = input.price ?? 0;
  if (
    typeof rawPrice !== 'number' ||
    !Number.isFinite(rawPrice) ||
    rawPrice < 0
  ) {
    errors.push({
      field: 'price',
      message: 'El precio simulado debe ser un número mayor o igual que 0.',
    });
  }

  const rawPermissions = input.permissions ?? [];
  const uniquePermissions = Array.from(
    new Set(rawPermissions.map((perm) => perm.trim()).filter(Boolean)),
  );
  const invalidPermissions = uniquePermissions.filter(
    (perm) =>
      !ALLOWED_MODULE_PERMISSIONS.includes(perm as AllowedModulePermission),
  );
  if (invalidPermissions.length > 0) {
    errors.push({
      field: 'permissions',
      message: `Permisos fuera de lista blanca: ${invalidPermissions.join(', ')}.`,
    });
  }

  let normalizedBlockTemplate:
    | { readonly title: string; readonly content: string }
    | undefined;
  if (input.blockTemplate) {
    const templateTitle = input.blockTemplate.title.trim();
    const templateContent = input.blockTemplate.content.trim();
    if (
      containsUnsafeCode(templateTitle) ||
      containsUnsafeCode(templateContent)
    ) {
      errors.push({
        field: 'blockTemplate',
        message:
          'La plantilla del bloque contiene código o marcado potencialmente peligroso.',
      });
    } else if (templateTitle || templateContent) {
      normalizedBlockTemplate = {
        title: templateTitle || name,
        content: templateContent || description,
      };
    }
  }

  const normalizedIcon = input.icon?.trim();
  if (normalizedIcon && containsUnsafeCode(normalizedIcon)) {
    errors.push({
      field: 'icon',
      message: 'El icono contiene caracteres o secuencias no permitidas.',
    });
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: [],
    manifest: {
      id,
      name,
      description,
      category,
      version,
      price: Number(rawPrice),
      permissions: uniquePermissions,
      ...(normalizedIcon ? { icon: normalizedIcon } : {}),
      ...(normalizedBlockTemplate
        ? { blockTemplate: normalizedBlockTemplate }
        : {}),
    },
  };
}
