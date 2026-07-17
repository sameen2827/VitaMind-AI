export function projectChallengeProgressValue(
  previous: { progress: number; completed: boolean } | null,
  observedProgress: number,
  target: number,
) {
  const progress = Math.min(Math.max(previous?.progress ?? 0, observedProgress), target);
  const completed = progress >= target;
  return {
    progress,
    completed,
    newlyCompleted: completed && !previous?.completed,
  };
}
