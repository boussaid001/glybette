import { useEffect, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ApiError, login, oauthURL, requestCode, verifyCode } from "./api";
import "./auth.css";

type AuthPageProps = {
  mode: "signin" | "signup";
};

const CODE_LENGTH = 6;
const RESEND_COOLDOWN = 60;

function fmtClock(total: number) {
  const m = Math.floor(total / 60);
  const sec = String(total % 60).padStart(2, "0");
  return `${m}:${sec}`;
}

// Only internal paths are honored — open redirects are a phishing vector.
function safeNext(next: string | null): string {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
}

export default function AuthPage({ mode }: AuthPageProps) {
  const signup = mode === "signup";
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [step, setStep] = useState<"email" | "code">("email");
  const [usePassword, setUsePassword] = useState(false);
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState("");
  const [digits, setDigits] = useState<string[]>(Array(CODE_LENGTH).fill(""));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [resendIn, setResendIn] = useState(0);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    document.title = signup
      ? "Create account · Glybette"
      : "Sign in · Glybette";
  }, [signup]);

  useEffect(() => {
    if (step === "code") inputs.current[0]?.focus();
  }, [step]);

  // Live resend cooldown — ticks down one second at a time.
  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setTimeout(() => setResendIn(resendIn - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendIn]);

  const sendCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (usePassword) {
        await login(email, password);
        navigate(safeNext(searchParams.get("next")), { replace: true });
        return;
      }
      await requestCode(email);
      setDigits(Array(CODE_LENGTH).fill(""));
      setResendIn(RESEND_COOLDOWN);
      setStep("code");
    } catch (err) {
      // A cooldown means a code already exists — continue to the code step.
      // A bare 429 from the IP limiter gets the same countdown treatment.
      if (err instanceof ApiError && err.status === 429) {
        setDigits(Array(CODE_LENGTH).fill(""));
        setResendIn(err.retryAfter ?? RESEND_COOLDOWN);
        setStep("code");
      } else {
        setError(err instanceof Error ? err.message : "Could not send the code");
      }
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setBusy(true);
    setError("");
    try {
      await requestCode(email);
      setDigits(Array(CODE_LENGTH).fill(""));
      setResendIn(RESEND_COOLDOWN);
      inputs.current[0]?.focus();
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        setResendIn(err.retryAfter ?? RESEND_COOLDOWN);
      } else {
        setError(err instanceof Error ? err.message : "Could not resend");
      }
    } finally {
      setBusy(false);
    }
  };

  const onVerify = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await verifyCode(email, digits.join(""));
      navigate(safeNext(searchParams.get("next")), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed");
      setBusy(false);
    }
  };

  const setDigit = (index: number, value: string) => {
    const digit = value.replace(/\D/g, "").slice(-1);
    setDigits((prev) => {
      const next = [...prev];
      next[index] = digit;
      return next;
    });
    if (digit && index < CODE_LENGTH - 1) inputs.current[index + 1]?.focus();
  };

  const onDigitKey = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace" && !digits[index] && index > 0) {
      inputs.current[index - 1]?.focus();
    }
  };

  const onPaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, CODE_LENGTH);
    if (!pasted) return;
    event.preventDefault();
    setDigits(pasted.padEnd(CODE_LENGTH, "").split(""));
    inputs.current[Math.min(pasted.length, CODE_LENGTH - 1)]?.focus();
  };

  return (
    <div className="lp-auth">
      <aside className="lp-auth-side" aria-hidden="true">
        <div className="lp-auth-scene">
          <div className="lp-scene-beams" />
          <div className="lp-scene-glow" />
          <svg
            className="lp-text-ring"
            viewBox="0 0 400 400"
            aria-hidden="true"
          >
            <defs>
              <path
                id="lp-ring-path"
                d="M200,200 m-150,0 a150,150 0 1,1 300,0 a150,150 0 1,1 -300,0"
              />
            </defs>
            <text>
              <textPath href="#lp-ring-path">
                GLYBETTE · INFINITE CANVAS · LOCAL FIRST · GLYBETTE · INFINITE
                CANVAS · LOCAL FIRST ·
              </textPath>
            </text>
          </svg>
          <div className="lp-orbit lp-orbit-a">
            <i className="lp-dot lp-dot-lime" />
            <i className="lp-dot lp-dot-sky" />
          </div>
          <div className="lp-orbit lp-orbit-b">
            <i className="lp-dot lp-dot-coral" />
          </div>
          <div className="lp-scene-window">
            <div className="lp-scene-bar">
              <i />
              <i />
              <i />
              <img src="/brand/glybette-symbol-monochrome-white.png" alt="" />
              <span>untitled.gly</span>
              <em>Saved</em>
            </div>
            <div className="lp-scene-body">
              <div className="lp-scene-tools">
                <i className="is-active" />
                <i />
                <i />
                <i />
              </div>
              <div className="lp-scene-canvas">
                <div className="lp-scene-frame lp-scene-poster">
                  <img src="/brand/glybette-logo-horizontal.png" alt="" />
                  <b>Launch day</b>
                  <i />
                  <u />
                </div>
                <div className="lp-scene-frame lp-scene-note">momentum</div>
                <div className="lp-scene-frame lp-scene-tile">
                  <img src="/brand/glybette-app-icon.png" alt="" />
                </div>
                <div className="lp-scene-select" />
                <span className="lp-scene-ping" />
              </div>
              <div className="lp-scene-side">
                <b>Poster</b>
                <i />
                <i />
                <u>Export</u>
              </div>
            </div>
            <div className="lp-scene-status">
              <span>3 objects</span>
              <span>local file</span>
              <span>100%</span>
            </div>
          </div>
          <svg
            className="lp-scene-cursor"
            viewBox="0 0 14 14"
            width="14"
            height="14"
          >
            <path
              d="M2 1.5 11 7.5l-4 .8-2 4z"
              fill="#171821"
              stroke="#f8f7f2"
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <div className="lp-auth-copy">
          <p className="lp-auth-line">
            Design on a canvas built for <em>momentum</em>.
          </p>
          <p className="lp-auth-fine">
            Infinite canvas · Local-first files · Open exports
          </p>
        </div>
      </aside>

      <main className="lp-auth-main">
        <div className="lp-auth-top">
          <Link className="lp-auth-logo" to="/" aria-label="Glybette home">
            <img
              src="/brand/glybette-symbol.png"
              alt=""
              width={26}
              height={26}
            />
            <span>Glybette</span>
          </Link>
        </div>
        <div className="lp-auth-form">
          {step === "email" ? (
            <>
              <h1>{signup ? "Create your account" : "Welcome back"}</h1>
              <p className="lp-auth-sub">
                {signup
                  ? "Start designing on a canvas built for momentum."
                  : "Sign in to open your canvas."}
              </p>
            </>
          ) : (
            <>
              <button
                className="lp-auth-backstep"
                type="button"
                onClick={() => setStep("email")}
              >
                <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                  <path
                    d="M10 3 5 8l5 5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                {email}
              </button>
              <h1>Check your inbox</h1>
              <p className="lp-auth-sub">
                We sent a 6-digit code to your email. Enter it below to{" "}
                {signup ? "create your account" : "sign in"}.
              </p>
            </>
          )}

          {step === "email" ? (
            <>
              <div className="lp-auth-sso">
                <a className="lp-auth-sso-btn" href={oauthURL("google")}>
                  <svg
                    viewBox="0 0 24 24"
                    width="17"
                    height="17"
                    aria-hidden="true"
                  >
                    <path
                      fill="#4285F4"
                      d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A11.99 11.99 0 0 0 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.27 14.29A7.2 7.2 0 0 1 4.89 12c0-.8.14-1.57.38-2.29V6.62H1.29a11.99 11.99 0 0 0 0 10.76l3.98-3.09z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.69 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75z"
                    />
                  </svg>
                  Continue with Google
                </a>
                <a className="lp-auth-sso-btn" href={oauthURL("github")}>
                  <svg
                    viewBox="0 0 24 24"
                    width="17"
                    height="17"
                    aria-hidden="true"
                  >
                    <path
                      fill="currentColor"
                      d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56v-2c-3.2.7-3.87-1.54-3.87-1.54-.53-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.23-1.28-5.23-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.12 3.05.74.81 1.18 1.83 1.18 3.09 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.05.78 2.13v3.16c0 .31.21.68.8.56A11.52 11.52 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z"
                    />
                  </svg>
                  Continue with GitHub
                </a>
              </div>

              <div className="lp-auth-divider">
                <span>or with email</span>
              </div>

              <form onSubmit={sendCode}>
                <div className="lp-auth-field">
                  <label htmlFor="auth-email">Email</label>
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@studio.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                {usePassword && (
                  <div className="lp-auth-field">
                    <label htmlFor="auth-password">Password</label>
                    <input
                      id="auth-password"
                      name="password"
                      type="password"
                      autoComplete="current-password"
                      placeholder="Your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </div>
                )}
                {error ? (
                  <p className="lp-auth-error" role="alert">
                    <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
                      <circle cx="8" cy="8" r="7.2" fill="currentColor" />
                      <path d="M8 4.6v4.1" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
                      <circle cx="8" cy="11.6" r="1.05" fill="#fff" />
                    </svg>
                    <span>{error}</span>
                  </p>
                ) : null}
                <button className="lp-auth-submit" type="submit" disabled={busy}>
                  {busy
                    ? usePassword
                      ? "Signing in…"
                      : "Sending code…"
                    : usePassword
                      ? "Sign in"
                      : "Email me a code"}
                </button>
                <p className="lp-auth-swap">
                  <button
                    className="lp-auth-resend"
                    type="button"
                    onClick={() => {
                      setUsePassword(!usePassword);
                      setError("");
                    }}
                  >
                    {usePassword
                      ? "Use an email code instead"
                      : "Use a password instead"}
                  </button>
                </p>
              </form>

              <p className="lp-auth-swap">
                {signup ? "Already have an account?" : "New to Glybette?"}{" "}
                <Link to={{ pathname: signup ? "/signin" : "/signup", search: location.search }}>
                  {signup ? "Sign in" : "Create one"}
                </Link>
              </p>

              <p className="lp-auth-legal">
                By continuing, you agree to Glybette's{" "}
                <Link to="/terms">Terms of Use</Link>. Read our{" "}
                <Link to="/privacy">Privacy Policy</Link>.
              </p>
            </>
          ) : (
            <form onSubmit={onVerify}>
              <div className="lp-auth-otp" role="group" aria-label="6-digit code">
                {digits.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => {
                      inputs.current[index] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    autoComplete={index === 0 ? "one-time-code" : "off"}
                    maxLength={1}
                    value={digit}
                    aria-label={`Digit ${index + 1}`}
                    onChange={(e) => setDigit(index, e.target.value)}
                    onKeyDown={(e) => onDigitKey(index, e)}
                    onPaste={onPaste}
                    required
                  />
                ))}
              </div>
              {error ? (
                <p className="lp-auth-error" role="alert">
                  <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
                    <circle cx="8" cy="8" r="7.2" fill="currentColor" />
                    <path d="M8 4.6v4.1" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
                    <circle cx="8" cy="11.6" r="1.05" fill="#fff" />
                  </svg>
                  <span>{error}</span>
                </p>
              ) : null}
              <button className="lp-auth-submit" type="submit" disabled={busy}>
                {busy
                  ? "Verifying…"
                  : `Verify and ${signup ? "create account" : "sign in"}`}
              </button>
              <p className="lp-auth-swap">
                No code yet?{" "}
                <button
                  className="lp-auth-resend"
                  type="button"
                  disabled={busy || resendIn > 0}
                  onClick={resend}
                >
                  {resendIn > 0 ? `Resend in ${fmtClock(resendIn)}` : "Resend"}
                </button>{" "}
                · check spam too
              </p>
            </form>
          )}
        </div>
        <Link className="lp-auth-back" to="/">
          Back to glybette.com
        </Link>
      </main>
    </div>
  );
}
