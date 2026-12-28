/**
 * Rules and texts for physically deleting a company with what it holds (its
 * clients and, for internal companies, its greeting templates).
 * Pure functions: no I/O. Texts are in Spanish because they are shown to users.
 *
 * @see SPEC 05, "Domain functions" and "Interface text"
 * @see SPEC 06, "Domain functions" and "Interface text"
 */

/** What a company holds that its deletion removes, active and inactive. */
export type CompanyContents = { clients: number; templates: number };

/**
 * Decides whether deleting a company needs the typed name confirmation:
 * only when the deletion would remove clients or templates.
 *
 * @param contents - Clients and templates of the company.
 * @returns `true` when the user must type the company name.
 * @see BR-13
 */
export function needsTypedConfirmation(contents: CompanyContents): boolean {
  return contents.clients + contents.templates > 0;
}

/**
 * Checks the name typed in the delete dialog. Surrounding spaces are ignored;
 * case and any other difference must match exactly.
 *
 * @param typed - Text the user typed in the confirmation field.
 * @param name - The company name as stored.
 * @returns `true` when the typed text is the company name.
 * @example
 * isConfirmationMatch("  Empresa interna 01 ", "Empresa interna 01") // true
 * isConfirmationMatch("empresa interna 01", "Empresa interna 01") // false
 * @see SPEC 05, "Dialog behavior"
 */
export function isConfirmationMatch(typed: string, name: string): boolean {
  return typed.trim() === name;
}

/**
 * Builds the warning shown in the dialog of a company that has clients or
 * templates. Call it only when {@link needsTypedConfirmation} is `true`.
 *
 * @param contents - Clients and templates that will be deleted.
 * @returns The Spanish warning text, with the singular form for one item.
 * @example
 * deletionWarning({ clients: 1, templates: 0 }) // "Se eliminarán permanentemente la empresa y su único cliente. También se eliminará el historial de envíos de sus clientes. …"
 * deletionWarning({ clients: 0, templates: 1 }) // "Se eliminarán permanentemente la empresa y su única plantilla. …"
 * @see SPEC 05, "Interface text"
 * @see SPEC 06, "Interface text"
 */
export function deletionWarning(contents: CompanyContents): string {
  const { clients, templates } = contents;
  // The send history of the clients is deleted with them (SPEC 09, BR-13).
  const history =
    clients > 0
      ? "También se eliminará el historial de envíos de sus clientes. "
      : "";
  const end = `${history}Esta acción no se puede deshacer.`;

  if (clients > 0 && templates > 0) {
    const clientText = clients === 1 ? "1 cliente" : `${clients} clientes`;
    const templateText =
      templates === 1 ? "1 plantilla" : `${templates} plantillas`;
    return `Se eliminarán permanentemente la empresa, ${clientText} y ${templateText} (activos e inactivos). ${end}`;
  }

  if (templates > 0) {
    if (templates === 1)
      return `Se eliminarán permanentemente la empresa y su única plantilla. ${end}`;
    return `Se eliminarán permanentemente la empresa y sus ${templates} plantillas (activas e inactivas). ${end}`;
  }

  if (clients === 1)
    return `Se eliminarán permanentemente la empresa y su único cliente. ${end}`;
  return `Se eliminarán permanentemente la empresa y sus ${clients} clientes (activos e inactivos). ${end}`;
}

/**
 * Builds the success toast after deleting a company.
 *
 * @param deleted - Clients and templates deleted together with the company.
 * @returns "Empresa eliminada." when nothing else was deleted; otherwise the
 *   counts joined with "y", in singular or plural.
 * @example
 * companyDeletedMessage({ clients: 20, templates: 1 }) // "Empresa eliminada junto con 20 clientes y 1 plantilla."
 * @see SPEC 05, "Interface text"
 * @see SPEC 06, "Interface text"
 */
export function companyDeletedMessage(deleted: CompanyContents): string {
  const parts: string[] = [];
  if (deleted.clients > 0)
    parts.push(
      deleted.clients === 1 ? "1 cliente" : `${deleted.clients} clientes`,
    );
  if (deleted.templates > 0)
    parts.push(
      deleted.templates === 1
        ? "1 plantilla"
        : `${deleted.templates} plantillas`,
    );

  if (parts.length === 0) return "Empresa eliminada.";
  return `Empresa eliminada junto con ${parts.join(" y ")}.`;
}
