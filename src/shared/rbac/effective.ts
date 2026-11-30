/**
 * Which permissions do a set of roles actually grant in an assembly?
 *
 * For each role × permission, this assembly's override (a row with
 * assembly_id set) wins over the global default (assembly_id null) — so
 * unticking a default in Roles & Permissions really removes it. A person with
 * several roles holds a permission if ANY of their roles grants it.
 *
 * Mirrors auth_has_permission() in the database (migration 0022).
 */
export interface GrantRow {
  role_id: string;
  permission_id: string;
  assembly_id: string | null;
  is_granted: boolean;
}

export function grantedPermissionIds(rows: readonly GrantRow[]): Set<string> {
  const override = new Map<string, boolean>();
  const fallback = new Map<string, boolean>();
  for (const r of rows) {
    const key = `${r.role_id}:${r.permission_id}`;
    const target = r.assembly_id ? override : fallback;
    // Duplicate rows at the same level: granted if any says granted.
    target.set(key, (target.get(key) ?? false) || r.is_granted);
  }

  const granted = new Set<string>();
  for (const key of new Set([...override.keys(), ...fallback.keys()])) {
    const effective = override.has(key) ? override.get(key) : fallback.get(key);
    if (effective) granted.add(key.slice(key.indexOf(":") + 1));
  }
  return granted;
}
