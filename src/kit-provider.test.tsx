/**
 * The kit reports its errors and draws its links through FormKitProvider, so
 * it needs nothing from any one app (no Sentry import, no Next Link).
 * With no provider, an error goes to console.error (never swallowed) and a
 * link is a plain <a>.
 */
import { act, fireEvent, render, screen } from "@testing-library/react";
import { KitCoupon } from "./kit-coupon.js";
import { KitConsentText } from "./kit-card.js";
import { FormKitProvider, useFormKit, type FormKitLinkProps, type FormKitReportError } from "./kit-provider.js";

async function failCoupon(): Promise<void> {
  const box = screen.getByRole("textbox");
  fireEvent.change(box, { target: { value: "TG500" } });
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Apply" })));
}

describe("FormKitProvider", () => {
  afterEach(() => vi.restoreAllMocks());

  it("an error inside the kit reaches the provider's reportError, with the same context as before", async () => {
    const reportError = vi.fn();
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const boom = new Error("coupon server down");
    render(
      <FormKitProvider reportError={reportError}>
        <KitCoupon id="c" onApply={() => Promise.reject(boom)} />
      </FormKitProvider>,
    );
    await failCoupon();
    expect(reportError).toHaveBeenCalledTimes(1);
    expect(reportError).toHaveBeenCalledWith(boom, { tags: { component: "kit-coupon" } });
    expect(logged).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("This code is not valid.");
  });

  it("without a provider the error reaches console.error", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const boom = new Error("coupon server down");
    render(<KitCoupon id="c" onApply={() => Promise.reject(boom)} />);
    await failCoupon();
    expect(logged).toHaveBeenCalledWith("[form-kit]", boom, { tags: { component: "kit-coupon" } });
  });

  it("links use the app's link, or a plain <a> without a provider", () => {
    const { unmount } = render(<KitConsentText />);
    const plain = screen.getByRole("link", { name: "Privacy Policy" });
    expect(plain.tagName).toBe("A");
    expect(plain).toHaveAttribute("href", "/privacy-policy");
    unmount();

    function AppLink({ href, children, ...rest }: FormKitLinkProps): React.JSX.Element {
      return (
        <a href={href} data-app-link="yes" {...rest}>
          {children}
        </a>
      );
    }
    render(
      <FormKitProvider linkComponent={AppLink}>
        <KitConsentText />
      </FormKitProvider>,
    );
    expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("data-app-link", "yes");
  });

  it("an inline reportError (a new function each render) keeps one stable reporter that calls the latest one", () => {
    const seen: FormKitReportError[] = [];
    function Probe(): null {
      seen.push(useFormKit().reportError);
      return null;
    }
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = render(
      <FormKitProvider reportError={(e, c) => first(e, c)}>
        <Probe />
      </FormKitProvider>,
    );
    rerender(
      <FormKitProvider reportError={(e, c) => second(e, c)}>
        <Probe />
      </FormKitProvider>,
    );
    expect(seen.length).toBeGreaterThanOrEqual(2);
    expect(new Set(seen).size).toBe(1);
    seen[0]!(new Error("late"), { tags: { component: "probe" } });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});
