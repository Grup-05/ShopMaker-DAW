import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import type {
  ModuleDto,
  ModuleManifestDto,
} from '../../../domain/ports';
import {
  ALLOWED_MODULE_CATEGORIES,
  ALLOWED_MODULE_PERMISSIONS,
  MODULE_PERMISSION_DESCRIPTIONS,
  validateModuleManifest,
  type AllowedModulePermission,
  type ModuleManifestInput,
} from '../domain/validateModuleManifest';
import './CreateModuleModal.css';

export interface CreateModuleModalProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly onSubmit: (manifest: ModuleManifestDto) => Promise<ModuleDto>;
}

const CATEGORY_LABELS: Record<string, string> = {
  ecommerce: 'E-commerce',
  marketing: 'Marketing',
  contenido: 'Contenido',
  seo: 'SEO',
  general: 'General',
};

const MANIFEST_JSON_FIELDS = new Set([
  'id',
  'name',
  'description',
  'category',
  'version',
  'icon',
  'price',
  'permissions',
  'blockTemplate',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requiredString(
  manifest: Record<string, unknown>,
  field: string,
): string {
  const value = manifest[field];
  if (typeof value !== 'string') {
    throw new Error(`El campo «${field}» del manifiesto debe ser texto.`);
  }
  return value;
}

function parseModuleManifestJson(json: string): ModuleManifestInput {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('El texto introducido no contiene JSON válido.');
  }

  if (!isRecord(parsed)) {
    throw new Error('El manifiesto debe ser un objeto JSON.');
  }

  const unsupportedFields = Object.keys(parsed).filter(
    (field) => !MANIFEST_JSON_FIELDS.has(field),
  );
  if (unsupportedFields.length > 0) {
    throw new Error(
      `El manifiesto contiene campos no permitidos: ${unsupportedFields.join(', ')}.`,
    );
  }

  const input: ModuleManifestInput = {
    id: requiredString(parsed, 'id'),
    name: requiredString(parsed, 'name'),
    description: requiredString(parsed, 'description'),
    category: requiredString(parsed, 'category'),
    version: requiredString(parsed, 'version'),
  };

  let price: number | undefined;
  if (parsed.price !== undefined) {
    if (typeof parsed.price !== 'number') {
      throw new Error('El campo «price» del manifiesto debe ser un número.');
    }
    price = parsed.price;
  }

  let permissions: readonly string[] | undefined;
  if (parsed.permissions !== undefined) {
    if (
      !Array.isArray(parsed.permissions) ||
      !parsed.permissions.every(
        (permission): permission is string =>
          typeof permission === 'string',
      )
    ) {
      throw new Error(
        'El campo «permissions» debe ser una lista de textos.',
      );
    }
    permissions = parsed.permissions;
  }

  let icon: string | undefined;
  if (parsed.icon !== undefined) {
    if (typeof parsed.icon !== 'string') {
      throw new Error('El campo «icon» del manifiesto debe ser texto.');
    }
    icon = parsed.icon;
  }

  let blockTemplate: ModuleManifestInput['blockTemplate'];
  if (parsed.blockTemplate !== undefined) {
    if (!isRecord(parsed.blockTemplate)) {
      throw new Error('El campo «blockTemplate» debe ser un objeto.');
    }
    const unsupportedTemplateFields = Object.keys(
      parsed.blockTemplate,
    ).filter((field) => field !== 'title' && field !== 'content');
    if (unsupportedTemplateFields.length > 0) {
      throw new Error(
        `La plantilla contiene campos no permitidos: ${unsupportedTemplateFields.join(', ')}.`,
      );
    }
    blockTemplate = {
      title: requiredString(parsed.blockTemplate, 'title'),
      content: requiredString(parsed.blockTemplate, 'content'),
    };
  }

  return {
    ...input,
    ...(price === undefined ? {} : { price }),
    ...(permissions === undefined ? {} : { permissions }),
    ...(icon === undefined ? {} : { icon }),
    ...(blockTemplate === undefined ? {} : { blockTemplate }),
  };
}

export function CreateModuleModal({
  isOpen,
  onClose,
  onSubmit,
}: CreateModuleModalProps) {
  const [id, setId] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<string>('ecommerce');
  const [version, setVersion] = useState('1.0.0');
  const [icon, setIcon] = useState('');
  const [priceText, setPriceText] = useState('0');
  const [permissions, setPermissions] = useState<readonly string[]>([]);
  const [blockTitle, setBlockTitle] = useState('');
  const [blockContent, setBlockContent] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [alertMessage, setAlertMessage] = useState<string | null>(null);
  const [manifestJsonText, setManifestJsonText] = useState('');
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const dialogRef = useRef<HTMLDivElement>(null);
  const idInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    setId('');
    setName('');
    setDescription('');
    setCategory('ecommerce');
    setVersion('1.0.0');
    setIcon('');
    setPriceText('0');
    setPermissions([]);
    setBlockTitle('');
    setBlockContent('');
    setFieldErrors({});
    setAlertMessage(null);
    setManifestJsonText('');
    setImportMessage(null);
    setIsSubmitting(false);

    const timer = setTimeout(() => {
      idInputRef.current?.focus();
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

  if (!isOpen) {
    return null;
  }

  const togglePermission = (permission: AllowedModulePermission) => {
    setPermissions((prev) =>
      prev.includes(permission)
        ? prev.filter((item) => item !== permission)
        : [...prev, permission],
    );
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setAlertMessage(null);
    setImportMessage(null);

    const parsedPrice = priceText.trim() === '' ? 0 : Number(priceText);
    const hasTemplate =
      blockTitle.trim().length > 0 || blockContent.trim().length > 0;

    const validation = validateModuleManifest({
      id,
      name,
      description,
      category,
      version,
      ...(icon.trim() ? { icon } : {}),
      price: parsedPrice,
      permissions,
      ...(hasTemplate
        ? { blockTemplate: { title: blockTitle, content: blockContent } }
        : {}),
    });

    if (!validation.valid || !validation.manifest) {
      const errorMap: Record<string, string> = {};
      for (const err of validation.errors) {
        if (!errorMap[err.field]) {
          errorMap[err.field] = err.message;
        }
      }
      setFieldErrors(errorMap);
      setAlertMessage(
        validation.errors.map((err) => err.message).join(' '),
      );
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);
    try {
      await onSubmit(validation.manifest);
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo registrar el módulo en la tienda.';
      setAlertMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleImportManifest = () => {
    setAlertMessage(null);
    setImportMessage(null);

    let input: ModuleManifestInput;
    try {
      input = parseModuleManifestJson(manifestJsonText);
    } catch (err) {
      setFieldErrors({});
      setAlertMessage(
        err instanceof Error
          ? err.message
          : 'No se pudo leer el manifiesto JSON.',
      );
      return;
    }

    setId(input.id);
    setName(input.name);
    setDescription(input.description);
    setCategory(input.category);
    setVersion(input.version);
    setIcon(input.icon ?? '');
    setPriceText(String(input.price ?? 0));
    setPermissions(input.permissions ?? []);
    setBlockTitle(input.blockTemplate?.title ?? '');
    setBlockContent(input.blockTemplate?.content ?? '');

    const validation = validateModuleManifest(input);
    if (!validation.valid) {
      const errorMap: Record<string, string> = {};
      for (const error of validation.errors) {
        if (!errorMap[error.field]) {
          errorMap[error.field] = error.message;
        }
      }
      setFieldErrors(errorMap);
      setAlertMessage(validation.errors.map((error) => error.message).join(' '));
      return;
    }

    setFieldErrors({});
    setImportMessage(
      'Manifiesto JSON válido cargado. Revisa los datos y pulsa «Registrar módulo».',
    );
  };

  return (
    <div
      className="module-modal__backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        className="module-modal__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-module-modal-title"
        onKeyDown={handleKeyDown}
      >
        <div className="module-modal__header">
          <h2 id="create-module-modal-title" className="module-modal__title">
            Añadir Módulo a la Tienda
          </h2>
          <button
            type="button"
            className="module-modal__close-btn"
            aria-label="Cerrar modal"
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <form className="module-modal__form" onSubmit={handleSubmit} noValidate>
          {alertMessage && (
            <div className="module-modal__alert" role="alert">
              {alertMessage}
            </div>
          )}

          <section
            className="module-modal__json-import"
            aria-labelledby="module-json-import-heading"
          >
            <h3
              id="module-json-import-heading"
              className="module-modal__label"
            >
              Importar manifiesto
            </h3>
            <label className="module-modal__label" htmlFor="module-json">
              Manifiesto JSON
            </label>
            <textarea
              id="module-json"
              className="module-modal__textarea"
              rows={5}
              value={manifestJsonText}
              onChange={(e) => setManifestJsonText(e.target.value)}
              aria-describedby="module-json-help"
            />
            <p id="module-json-help" className="module-modal__help">
              Pega un objeto JSON con el esquema declarativo del módulo. Se
              validará sin ejecutar su contenido.
            </p>
            <button
              type="button"
              className="module-modal__import-btn"
              onClick={handleImportManifest}
              disabled={isSubmitting}
            >
              Cargar manifiesto JSON
            </button>
            {importMessage && (
              <p
                className="module-modal__import-status"
                role="status"
                aria-live="polite"
              >
                {importMessage}
              </p>
            )}
          </section>

          <div className="module-modal__row">
            <div className="module-modal__field">
              <label className="module-modal__label" htmlFor="module-id">
                ID del módulo (slug)
              </label>
              <input
                ref={idInputRef}
                id="module-id"
                type="text"
                className="module-modal__input"
                placeholder="mod-reservas-pro"
                value={id}
                aria-invalid={Boolean(fieldErrors.id)}
                aria-describedby={fieldErrors.id ? 'module-id-error' : undefined}
                onChange={(e) => setId(e.target.value)}
              />
              {fieldErrors.id && (
                <p id="module-id-error" className="module-modal__field-error">
                  {fieldErrors.id}
                </p>
              )}
            </div>

            <div className="module-modal__field">
              <label className="module-modal__label" htmlFor="module-version">
                Versión (SemVer)
              </label>
              <input
                id="module-version"
                type="text"
                className="module-modal__input"
                placeholder="1.0.0"
                value={version}
                aria-invalid={Boolean(fieldErrors.version)}
                aria-describedby={
                  fieldErrors.version ? 'module-version-error' : undefined
                }
                onChange={(e) => setVersion(e.target.value)}
              />
              {fieldErrors.version && (
                <p
                  id="module-version-error"
                  className="module-modal__field-error"
                >
                  {fieldErrors.version}
                </p>
              )}
            </div>
          </div>

          <div className="module-modal__field">
            <label className="module-modal__label" htmlFor="module-name">
              Nombre del módulo
            </label>
            <input
              id="module-name"
              type="text"
              className="module-modal__input"
              placeholder="Ej. Sistema de Reservas Online"
              value={name}
              aria-invalid={Boolean(fieldErrors.name)}
              aria-describedby={
                fieldErrors.name ? 'module-name-error' : undefined
              }
              onChange={(e) => setName(e.target.value)}
            />
            {fieldErrors.name && (
              <p id="module-name-error" className="module-modal__field-error">
                {fieldErrors.name}
              </p>
            )}
          </div>

          <div className="module-modal__field">
            <label className="module-modal__label" htmlFor="module-icon">
              Icono (opcional)
            </label>
            <input
              id="module-icon"
              type="text"
              className="module-modal__input"
              value={icon}
              onChange={(e) => setIcon(e.target.value)}
            />
          </div>

          <div className="module-modal__field">
            <label className="module-modal__label" htmlFor="module-description">
              Descripción funcional
            </label>
            <textarea
              id="module-description"
              className="module-modal__textarea"
              rows={3}
              placeholder="Describe qué aporta este módulo al sitio web..."
              value={description}
              aria-invalid={Boolean(fieldErrors.description)}
              aria-describedby={
                fieldErrors.description ? 'module-description-error' : undefined
              }
              onChange={(e) => setDescription(e.target.value)}
            />
            {fieldErrors.description && (
              <p
                id="module-description-error"
                className="module-modal__field-error"
              >
                {fieldErrors.description}
              </p>
            )}
          </div>

          <div className="module-modal__row">
            <div className="module-modal__field">
              <label className="module-modal__label" htmlFor="module-category">
                Categoría
              </label>
              <select
                id="module-category"
                className="module-modal__select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {ALLOWED_MODULE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat] ?? cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="module-modal__field">
              <label className="module-modal__label" htmlFor="module-price">
                Precio simulado (€)
              </label>
              <input
                id="module-price"
                type="number"
                min="0"
                step="0.01"
                className="module-modal__input"
                value={priceText}
                aria-invalid={Boolean(fieldErrors.price)}
                aria-describedby={
                  fieldErrors.price ? 'module-price-error' : undefined
                }
                onChange={(e) => setPriceText(e.target.value)}
              />
              {fieldErrors.price && (
                <p id="module-price-error" className="module-modal__field-error">
                  {fieldErrors.price}
                </p>
              )}
            </div>
          </div>

          <fieldset className="module-modal__fieldset">
            <legend className="module-modal__label">
              Permisos declarados (lista blanca)
            </legend>
            <div className="module-modal__permissions-list">
              {ALLOWED_MODULE_PERMISSIONS.map((perm) => (
                <label key={perm} className="module-modal__checkbox-item">
                  <input
                    type="checkbox"
                    checked={permissions.includes(perm)}
                    onChange={() => togglePermission(perm)}
                  />
                  <span>
                    <strong>{perm}</strong> —{' '}
                    {MODULE_PERMISSION_DESCRIPTIONS[perm]}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="module-modal__row">
            <div className="module-modal__field">
              <label
                className="module-modal__label"
                htmlFor="module-block-title"
              >
                Título de bloque (opcional)
              </label>
              <input
                id="module-block-title"
                type="text"
                className="module-modal__input"
                value={blockTitle}
                onChange={(e) => setBlockTitle(e.target.value)}
              />
            </div>

            <div className="module-modal__field">
              <label
                className="module-modal__label"
                htmlFor="module-block-content"
              >
                Contenido base (opcional)
              </label>
              <input
                id="module-block-content"
                type="text"
                className="module-modal__input"
                value={blockContent}
                onChange={(e) => setBlockContent(e.target.value)}
              />
            </div>
          </div>

          <div className="module-modal__actions">
            <button
              type="button"
              className="module-modal__cancel-btn"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="module-modal__submit-btn"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Registrando...' : 'Registrar módulo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
