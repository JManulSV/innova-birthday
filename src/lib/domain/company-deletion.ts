/**
 * Rules and texts for physically deleting a company and its clients.
 * Pure functions: no I/O. Texts are in Spanish because they are shown to users.
 *
 * @see SPEC 05, "Domain functions" and "Interface text"
 */

/**
 * Decides whether deleting a company needs the typed name confirmation:
 * only when the company has clients that the deletion would remove.
 *
 * @param clientCount - Active and inactive clients of the company.
 * @returns `true` when the user must type the company name.
 * @see BR-13
 */
export function needsTypedConfirmation(clientCount: number): boolean {
  return clientCount > 0;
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
 * Builds the warning shown in the dialog of a company that has clients.
 * Call it only when `clientCount` is 1 or more.
 *
 * @param clientCount - Active and inactive clients that will be deleted (1 or more).
 * @returns The Spanish warning text, with the singular form for one client.
 * @example
 * deletionWarning(1) // "Se eliminarán permanentemente la empresa y su único cliente. …"
 * @see SPEC 05, "Interface text"
 */
export function deletionWarning(clientCount: number): string {
  if (clientCount === 1) {
    return "Se eliminarán permanentemente la empresa y su único cliente. Esta acción no se puede deshacer.";
  }
  return `Se eliminarán permanentemente la empresa y sus ${clientCount} clientes (activos e inactivos). Esta acción no se puede deshacer.`;
}

/**
 * Builds the success toast after deleting a company.
 *
 * @param deletedClients - Clients deleted together with the company.
 * @returns The Spanish toast text, with the singular form for one client.
 * @example
 * companyDeletedMessage(0) // "Empresa eliminada."
 * @see SPEC 05, "Interface text"
 */
export function companyDeletedMessage(deletedClients: number): string {
  if (deletedClients === 0) return "Empresa eliminada.";
  if (deletedClients === 1) return "Empresa eliminada junto con 1 cliente.";
  return `Empresa eliminada junto con ${deletedClients} clientes.`;
}
