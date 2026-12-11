/**
 * Parses the `DEV_ORIGIN` setting into the host names the Next.js dev server
 * allows. Pure: no I/O, so it can be tested without the environment.
 */

/**
 * Splits the `DEV_ORIGIN` value into host names. Empty entries are dropped.
 *
 * @param raw - The raw value, e.g. `"192.168.1.20, 192.168.1.30"`.
 * @returns The host names, or an empty list when the variable is not set.
 */
export function parseDevOrigins(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((host) => host.trim())
    .filter((host) => host.length > 0);
}
