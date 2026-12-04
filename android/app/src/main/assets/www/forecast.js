// Quota exhaustion forecast. Formula: rate = used% / elapsed time since the window opened (windowSec - time to reset);
// time to 100% = (100 - used%) / rate. It runs out before the reset only if that is shorter than the time left.
// shortcut: assumes the pace stays constant over the window; fine for a glance, not a prediction of bursts.
export function forecast(percent, windowSec, resetsAt, now) {
  if (!windowSec || !resetsAt) return null;
  const left = resetsAt - now, elapsed = windowSec * 1000 - left;
  if (percent >= 100) return { kind: 'limit' };
  if (percent < 1 || elapsed <= 0) return { kind: 'safe' };
  const msTo100 = (100 - percent) / (percent / elapsed);
  return msTo100 < left ? { kind: 'runout', at: now + msTo100 } : { kind: 'safe' };
}
