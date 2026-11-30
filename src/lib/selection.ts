export function selectionState<T>(available: readonly T[], selected: readonly T[]): boolean | "indeterminate" {
  if (available.length === 0) return false;
  const count = available.filter((id) => selected.includes(id)).length;
  return count === 0 ? false : count === available.length ? true : "indeterminate";
}

export function toggleAll<T>(available: readonly T[], selected: readonly T[]): T[] {
  return selectionState(available, selected) === true ? [] : [...available];
}

export function toggleItem<T>(selected: readonly T[], item: T): T[] {
  return selected.includes(item) ? selected.filter((id) => id !== item) : [...selected, item];
}