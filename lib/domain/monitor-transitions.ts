// Pure monitor state machine: given the previous state and one check result,
// compute the next state and which transitions fired. No I/O — trivially testable.

export interface MonitorState {
  status: string; // 'up' | 'down' | 'pending'
  failCount: number;
}

export interface MonitorTransition extends MonitorState {
  wentDown: boolean;
  recovered: boolean;
}

export function nextMonitorState(
  prev: MonitorState,
  ok: boolean,
  failThreshold: number,
): MonitorTransition {
  const failCount = ok ? 0 : prev.failCount + 1;
  let status = prev.status;
  if (ok) {
    status = "up";
  } else if (failCount >= failThreshold) {
    status = "down";
  }
  return {
    status,
    failCount,
    wentDown: status === "down" && prev.status !== "down",
    recovered: status === "up" && prev.status === "down",
  };
}
