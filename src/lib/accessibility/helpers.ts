export function rovingTabIndex(activeIndex: number, itemCount: number): number[] {
  if (itemCount <= 0) return [];
  const normalized = Math.max(0, Math.min(activeIndex, itemCount - 1));
  return Array.from({ length: itemCount }, (_, index) => (index === normalized ? 0 : -1));
}

export function nextKeyboardIndex(
  key: string,
  currentIndex: number,
  itemCount: number,
  columns = 1,
): number {
  if (itemCount <= 0) return -1;
  const offsets: Record<string, number> = {
    ArrowRight: 1,
    ArrowLeft: -1,
    ArrowDown: columns,
    ArrowUp: -columns,
  };
  if (key === "Home") return 0;
  if (key === "End") return itemCount - 1;
  const offset = offsets[key];
  return offset ? (currentIndex + offset + itemCount) % itemCount : currentIndex;
}

export function chartTextAlternative(
  title: string,
  labels: readonly string[],
  values: readonly number[],
): string {
  if (!values.length) return `${title}: no data.`;
  const maximum = Math.max(...values);
  const minimum = Math.min(...values);
  return `${title}. ${values.length} points. Minimum ${minimum}. Maximum ${maximum}. Latest ${labels.at(-1) ?? "value"}: ${values.at(-1)}.`;
}
