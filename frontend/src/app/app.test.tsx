import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { LandingPage } from "@modules/landing";
import AuthPage from "./AuthPage";
import NotFound from "./NotFound";
import StaticPage from "./StaticPage";

afterEach(cleanup);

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
      screen.getByRole("button", { name: "Continue with Google" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Continue with GitHub" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
  });

  it("moves to the OTP step after email submit", () => {
    withRouter(<AuthPage mode="signin" />);
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "you@studio.com" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Email me a code" }),
    );
    expect(
      screen.getByRole("group", { name: "6-digit code" }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("textbox")).toHaveLength(6);
    expect(
      screen.getByRole("button", { name: /Verify and sign in/ }),
    ).toBeInTheDocument();
    expect(screen.getByText("you@studio.com")).toBeInTheDocument();
  });

  it("returns to the email step from the back pill", () => {
    withRouter(<AuthPage mode="signup" />);
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "a@b.co" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Email me a code" }),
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
