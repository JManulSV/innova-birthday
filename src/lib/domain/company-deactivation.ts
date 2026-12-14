/**
 * BR-12: a company with active clients cannot be deactivated. This file holds
 * the message shown when that happens. Pure function, no I/O.
 *
 * @see BR-12
 */

/**
 * Builds the refusal shown when a company with active clients is deactivated.
 *
 * @param activeClients - Number of active clients linked to the company (at least 1).
 * @returns The Spanish message, with the singular form for one client.
 * @example
 * deactivationRefusal(1) // "No se puede desactivar: tiene 1 cliente activo. Reasígnalos primero."
 * deactivationRefusal(3) // "No se puede desactivar: tiene 3 clientes activos. Reasígnalos primero."
 * @see BR-12
 */
export function deactivationRefusal(activeClients: number): string {
  const clients =
    activeClients === 1
      ? "1 cliente activo"
      : `${activeClients} clientes activos`;
  return `No se puede desactivar: tiene ${clients}. Reasígnalos primero.`;
}
