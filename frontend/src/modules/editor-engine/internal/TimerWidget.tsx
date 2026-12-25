import { useEffect, useState } from "react";

function fmt(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/**
 * Presentation timer — counts up while you rehearse. Lives as a small
 * floating chip; pause/resume/reset on click targets.
 */
export function TimerWidget({ onClose }: { onClose: () => void }) {
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(true);

  useEffect(() => {
    if (!running) return;
    const tick = window.setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => window.clearInterval(tick);
  }, [running]);

  return (
    <div className="ed-timer" role="timer" aria-label="Presentation timer">
      <svg viewBox="0 0 16 16" width="13" height="13"><circle cx="8" cy="9" r="5.5" stroke="currentColor" strokeWidth="1.4" fill="none" /><path d="M8 6.5V9l1.8 1.8M6 2h4" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" /></svg>
      <span className="ed-timer-value">{fmt(elapsed)}</span>
      <button
        type="button"
        className="ed-timer-btn"
        onClick={() => setRunning((r) => !r)}
        aria-label={running ? "Pause timer" : "Resume timer"}
        title={running ? "Pause" : "Resume"}
      >
        {running ? (
          <svg viewBox="0 0 10 10" width="9" height="9"><path d="M2.5 1.5v7M7.5 1.5v7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
        ) : (
          <svg viewBox="0 0 10 10" width="9" height="9"><path d="M2.5 1.5v7l6-3.5Z" fill="currentColor" /></svg>
        )}
      </button>
      <button
        type="button"
        className="ed-timer-btn"
        onClick={() => setElapsed(0)}
        aria-label="Reset timer"
        title="Reset"
      >
        <svg viewBox="0 0 10 10" width="9" height="9"><path d="M8.5 5a3.5 3.5 0 1 1-1-2.5M8 1v2H6" stroke="currentColor" strokeWidth="1.3" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      <button type="button" className="ed-timer-btn" onClick={onClose} aria-label="Close timer" title="Close">
        <svg viewBox="0 0 10 10" width="9" height="9"><path d="m2 2 6 6M8 2l-6 6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
      </button>
    </div>
  );
}
