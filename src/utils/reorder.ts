/** Reorders an array of identifiable items by moving `sourceId` to `targetId`'s index. */
export function reorderById<T extends { id: string }>(
  items: readonly T[],
  sourceId: string,
  targetId: string,
): T[] {
  const fromIdx = items.findIndex((item) => item.id === sourceId);
  const toIdx = items.findIndex((item) => item.id === targetId);
  if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) {
    return [...items];
  }
  const next = [...items];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
}
