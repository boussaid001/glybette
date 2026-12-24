import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LandingPage } from "@modules/landing";
import AuthPage from "./AuthPage";
import AppPage from "./AppPage";
import NotFound from "./NotFound";
import StaticPage from "./StaticPage";

afterEach(cleanup);

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/auth/otp/request")) {
        return new Response(JSON.stringify({ sent: true }), { status: 202 });
      }
      if (url.endsWith("/auth/otp/verify")) {
        return new Response(
          JSON.stringify({
            token: "tok",
            user: { id: "1", email: "a@b.co", name: "", role: "user", provider: "email" },
          }),
          { status: 200 },
        );
      }
      if (url.endsWith("/me")) {
        return new Response(
          JSON.stringify({
            user: { id: "1", email: "g@b.co", name: "G", role: "user", provider: "google" },
          }),
          { status: 200 },
        );
      }
      return new Response("{}", { status: 404 });
    }),
  );
});

function withRouter(node: React.ReactElement) {
  return render(<MemoryRouter>{node}</MemoryRouter>);
}

describe("LandingPage", () => {
  it("renders headline, nav menus and footer groups", () => {
    withRouter(<LandingPage productPreview={<div data-testid="pv" />} />);
    expect(
      screen.getByRole("heading", {
        name: "Design on a canvas built for momentum.",
      }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Sign in" })).not.toHaveLength(
      0,
    );
    expect(screen.getByRole("link", { name: "Windows app" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Terms" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Privacy" })).toBeInTheDocument();
  });

  it("nav menus toggle and never keep two open", () => {
    withRouter(<LandingPage productPreview={null} />);
    const product = screen.getByRole("button", { name: /Product/ });
    const download = screen.getByRole("button", { name: /Download/ });

    fireEvent.click(product);
    expect(product).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(download);
    expect(download).toHaveAttribute("aria-expanded", "true");
    expect(product).toHaveAttribute("aria-expanded", "false");
  });
});

describe("AuthPage", () => {
  it("starts on the email step with SSO buttons", () => {
    withRouter(<AuthPage mode="signin" />);
    expect(
      screen.getByRole("link", { name: "Continue with Google" }),
    ).toHaveAttribute("href", "/api/v1/auth/oauth/google");
    expect(
      screen.getByRole("link", { name: "Continue with GitHub" }),
    ).toHaveAttribute("href", "/api/v1/auth/oauth/github");
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
  });

  it("moves to the OTP step after email submit", async () => {
    withRouter(<AuthPage mode="signin" />);
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "you@studio.com" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Email me a code" }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("group", { name: "6-digit code" }),
      ).toBeInTheDocument(),
    );
    expect(screen.getAllByRole("textbox")).toHaveLength(6);
    expect(
      screen.getByRole("button", { name: /Verify and sign in/ }),
    ).toBeInTheDocument();
    expect(screen.getByText("you@studio.com")).toBeInTheDocument();
  });

  it("returns to the email step from the back pill", async () => {
    withRouter(<AuthPage mode="signup" />);
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "a@b.co" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Email me a code" }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /a@b.co/ }),
      ).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole("button", { name: /a@b.co/ }));
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
  });
});

describe("StaticPage", () => {
  it("renders the changelog", () => {
    withRouter(<StaticPage page="changelog" />);
    expect(
      screen.getByRole("heading", { name: "Changelog" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/v0\.1/)).toBeInTheDocument();
    expect(document.title).toBe("Changelog · Glybette");
  });

  it("renders the privacy page", () => {
    withRouter(<StaticPage page="privacy" />);
    expect(
      screen.getByRole("heading", { name: "Privacy" }),
    ).toBeInTheDocument();
  });
});

describe("NotFound", () => {
  it("renders the missing-object 404", () => {
    withRouter(<NotFound />);
    expect(
      screen.getByRole("heading", { name: "Object not found." }),
    ).toBeInTheDocument();
    expect(screen.getByText(/emotionally/)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Pan back to the canvas" }),
    ).toHaveAttribute("href", "/");
  });
});

describe("AppPage", () => {
  it("shows the empty workspace when a session exists", () => {
    localStorage.setItem("glybette_token", "tok");
    localStorage.setItem(
      "glybette_user",
      JSON.stringify({ id: "1", email: "a@b.co", name: "", role: "admin", provider: "email" }),
    );
    withRouter(<AppPage />);
    expect(screen.getByText("A blank canvas.")).toBeTruthy();
    expect(screen.getByText("admin")).toBeTruthy();
    expect(screen.getByText("a@b.co")).toBeTruthy();
    localStorage.clear();
  });

  it("captures an oauth fragment and hydrates the session", async () => {
    window.location.hash = "#token=oauth-tok&role=user";
    withRouter(<AppPage />);
    await waitFor(() =>
      expect(localStorage.getItem("glybette_token")).toBe("oauth-tok"),
    );
    expect(screen.getByText("g@b.co")).toBeTruthy();
    window.location.hash = "";
    localStorage.clear();
  });
});
