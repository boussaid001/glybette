import { getTheme } from "./theme";
import "./bootloader.css";

/**
 * The one app-wide loading screen — same composition everywhere (dashboard,
 * editor boot, route guards), recolored by the user's theme choice.
 */
export function BootLoader({ message = "Preparing your canvas…" }: { message?: string }) {
  return (
    <div className="boot-loader" data-theme={getTheme()} role="status" aria-label={message}>
      <span className="boot-loader-ring" aria-hidden="true">
        <img src="/brand/glybette-app-icon.png" alt="" width={46} height={46} />
      </span>
      <b>Glybette</b>
      <em>{message}</em>
    </div>
  );
}
