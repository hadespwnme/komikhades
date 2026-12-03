export interface PositionSnapshot {
  chapterSlug: string;
  page: number;
}

export function shouldAdvancePosition(
  candidate: PositionSnapshot,
  current: PositionSnapshot,
  chapterOrder: string[]
): boolean {
  const candidateChapter = chapterOrder.indexOf(candidate.chapterSlug);
  const currentChapter = chapterOrder.indexOf(current.chapterSlug);
  if (candidateChapter !== currentChapter) return candidateChapter > currentChapter;
  return candidate.page >= current.page;
}

export function nextSyncDelay(lastSyncedAt: number, now: number, interval = 3000): number {
  if (!lastSyncedAt) return 0;
  return Math.max(0, interval - (now - lastSyncedAt));
}
