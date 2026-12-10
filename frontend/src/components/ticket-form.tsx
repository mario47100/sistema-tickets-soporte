import { useState, type FormEvent } from "react";
import { ApiError, errorMessage } from "../lib/api";
import type { TicketInput } from "../lib/tickets";
import { LABELS, TICKET_CATEGORIES, TICKET_PRIORITIES } from "../lib/types";
import { Button, ErrorAlert, Field, Input, Select, Textarea } from "./ui";

type Errors = Partial<Record<keyof TicketInput, string>>;

/**
 * Validación en el navegador: da respuesta inmediata al usuario.
 * Usa las mismas reglas que el backend, que vuelve a validar todo
 * (nunca se confía solo en la validación del cliente).
 */
function validate(values: TicketInput): Errors {
  const errors: Errors = {};
  const title = values.title.trim();
  const description = values.description.trim();
  if (title.length < 5) errors.title = "El título debe tener al menos 5 caracteres";
  if (title.length > 150) errors.title = "El título no puede pasar de 150 caracteres";
  if (description.length < 10) errors.description = "Describe el problema con al menos 10 caracteres";
  if (description.length > 5000) errors.description = "La descripción no puede pasar de 5000 caracteres";
  return errors;
}

/** Convierte los errores por campo del API (400) al formato del formulario. */
function serverFieldErrors(error: unknown): Errors {
  if (!(error instanceof ApiError) || !error.details) return {};
  return Object.fromEntries(error.details.map((d) => [d.field, d.message]));
}

type Props = {
  initialValues?: TicketInput;
  submitLabel: string;
  isSubmitting: boolean;
  submitError: unknown;
  onSubmit: (values: TicketInput) => void;
  onCancel: () => void;
};

/** Formulario de ticket reutilizable: se usa para crear y para editar. */
export function TicketForm({ initialValues, submitLabel, isSubmitting, submitError, onSubmit, onCancel }: Props) {
  const [values, setValues] = useState<TicketInput>(
    initialValues ?? { title: "", description: "", category: "hardware", priority: "media" },
  );
  const [errors, setErrors] = useState<Errors>({});

  const set = <K extends keyof TicketInput>(field: K, value: TicketInput[K]) =>
    setValues((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length === 0) {
      onSubmit({ ...values, title: values.title.trim(), description: values.description.trim() });
    }
  };

  const fieldErrors = { ...serverFieldErrors(submitError), ...errors };
  const generalError = Boolean(submitError) && Object.keys(serverFieldErrors(submitError)).length === 0;

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <Field label="Título" error={fieldErrors.title}>
        <Input
          value={values.title}
          maxLength={150}
          placeholder="Ej.: No funciona la impresora del 2do piso"
          onChange={(e) => set("title", e.target.value)}
        />
      </Field>

      <Field label="Descripción del problema" error={fieldErrors.description}>
        <Textarea
          value={values.description}
          maxLength={5000}
          rows={6}
          placeholder="¿Qué pasa? ¿Desde cuándo? ¿Aparece algún mensaje de error?"
          onChange={(e) => set("description", e.target.value)}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Categoría" error={fieldErrors.category}>
          <Select value={values.category} onChange={(e) => set("category", e.target.value as TicketInput["category"])}>
            {TICKET_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {LABELS.category[c]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Prioridad" error={fieldErrors.priority}>
          <Select value={values.priority} onChange={(e) => set("priority", e.target.value as TicketInput["priority"])}>
            {TICKET_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {LABELS.priority[p]}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      {generalError && <ErrorAlert message={errorMessage(submitError)} />}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
