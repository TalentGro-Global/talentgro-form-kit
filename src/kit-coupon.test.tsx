import { act, fireEvent, render, screen } from "@testing-library/react";
import { formatInr, KitCoupon, KitCouponBox, type KitCouponResult } from "./kit-coupon.js";

const noop = (): void => undefined;

describe("formatInr", () => {
  it("uses Indian grouping and a real minus", () => {
    expect(formatInr(123456)).toBe("₹1,23,456");
    expect(formatInr(4999)).toBe("₹4,999");
    expect(formatInr(-500)).toBe("−₹500");
  });
});

describe("KitCouponBox states", () => {
  it("applying shows a busy Apply button", () => {
    render(<KitCouponBox id="c" code="TG500" status="applying" onCodeChange={noop} onApply={noop} onRemove={noop} />);
    expect(screen.getByRole("button", { name: "Applying coupon" })).toHaveAttribute("aria-busy", "true");
  });

  it("applied shows the discount and Remove", () => {
    render(<KitCouponBox id="c" code="TG500" status="applied" discount={500} onCodeChange={noop} onApply={noop} onRemove={noop} />);
    expect(screen.getByText("−₹500")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove coupon TG500" })).toHaveTextContent("Remove");
  });

  it("invalid and expired show a short message", () => {
    const { rerender } = render(<KitCouponBox id="c" code="NOPE" status="invalid" onCodeChange={noop} onApply={noop} onRemove={noop} />);
    expect(screen.getByRole("alert")).toHaveTextContent("This code is not valid.");
    rerender(<KitCouponBox id="c" code="OLD100" status="expired" onCodeChange={noop} onApply={noop} onRemove={noop} />);
    expect(screen.getByRole("alert")).toHaveTextContent("This code has expired.");
  });
});

describe("KitCoupon", () => {
  it("types upper case, applies, then removes", async () => {
    let answer!: (r: KitCouponResult) => void;
    const onApply = vi.fn(() => new Promise<KitCouponResult>((r) => (answer = r)));
    const onDiscount = vi.fn();
    render(<KitCoupon id="c" onApply={onApply} onDiscountChange={onDiscount} />);
    const box = screen.getByPlaceholderText("Enter coupon code");
    fireEvent.change(box, { target: { value: "tg 500" } });
    expect(box).toHaveValue("TG500");
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(onApply).toHaveBeenCalledWith("TG500");
    expect(screen.getByRole("button", { name: "Applying coupon" })).toBeInTheDocument();
    await act(async () => answer({ ok: true, discount: 500 }));
    expect(screen.getByText("−₹500")).toBeInTheDocument();
    expect(onDiscount).toHaveBeenLastCalledWith(500, "TG500");
    fireEvent.click(screen.getByRole("button", { name: "Remove coupon TG500" }));
    expect(onDiscount).toHaveBeenLastCalledWith(0, null);
    expect(box).toHaveValue("");
  });

  it("shows expired, and the message clears once the code changes", async () => {
    render(<KitCoupon id="c" onApply={async () => ({ ok: false, reason: "expired" })} />);
    const box = screen.getByPlaceholderText("Enter coupon code");
    fireEvent.change(box, { target: { value: "OLD100" } });
    await act(async () => fireEvent.keyDown(box, { key: "Enter" }));
    expect(screen.getByRole("alert")).toHaveTextContent("This code has expired.");
    fireEvent.change(box, { target: { value: "OLD10" } });
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
