/**
 * Accessible wiring for server-side validation errors.
 *
 * Field errors come back from the API keyed by field path (`title`, `tags.2`, …). These helpers map
 * them onto stable element ids so each input gets the right `aria-invalid` and `aria-describedby`.
 */

export type FieldErrors = Record<string, string>;

/** True when `key` is the field itself or one of its nested paths (`tags` matches `tags.2`). */
function belongsTo(key: string, name: string): boolean {
  return key === name || key.startsWith(`${name}.`);
}

/** The first error reported for a field or any of its nested paths. */
export function fieldErrorMessage(errors: FieldErrors, name: string): string | undefined {
  return Object.entries(errors).find(([key]) => belongsTo(key, name))?.[1];
}

export interface FieldA11y {
  /** Stable element id for a field, unique within the form. */
  id: (name: string) => string;
  /** `true` when the field has an error, otherwise `undefined` so the attribute is omitted. */
  invalid: (name: string) => true | undefined;
  /** Space-separated ids of the field's hint and error, or `undefined` when there are none. */
  describedBy: (name: string, hint?: boolean) => string | undefined;
  /** The error message to show under the field, if any. */
  error: (name: string) => string | undefined;
}

export function fieldA11y(formId: string, errors: FieldErrors): FieldA11y {
  const id = (name: string) => `${formId}-${name}`;
  const error = (name: string) => fieldErrorMessage(errors, name);
  const invalid = (name: string) => (error(name) === undefined ? undefined : true);
  const describedBy = (name: string, hint = false) =>
    [hint ? `${id(name)}-hint` : null, invalid(name) ? `${id(name)}-error` : null]
      .filter(Boolean)
      .join(" ") || undefined;
  return { id, invalid, describedBy, error };
}
