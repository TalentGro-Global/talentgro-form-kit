import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { KitOtp } from "./kit-otp.js";

function Harness({ onComplete }: { onComplete?: (c: string) => void }): React.JSX.Element {
  const [v, setV] = useState("");
  return (
    <>
      <KitOtp id="otp" value={v} onChange={setV} onComplete={onComplete} />
      <output data-testid="value">{v}</output>
    </>
  );
}

const boxes = (): HTMLInputElement[] => screen.getAllByRole("textbox") as HTMLInputElement[];

describe("KitOtp", () => {
  it("has 6 numeric boxes, the first offers the SMS code", () => {
    render(<Harness />);
    expect(boxes()).toHaveLength(6);
    for (const b of boxes()) expect(b).toHaveAttribute("inputmode", "numeric");
    expect(boxes()[0]).toHaveAttribute("autocomplete", "one-time-code");
  });

  it("paste fills every box and calls onComplete once", () => {
    const done = vi.fn();
    render(<Harness onComplete={done} />);
    fireEvent.paste(boxes()[0], { clipboardData: { getData: () => " 12 34-56 " } });
    expect(boxes().map((b) => b.value)).toEqual(["1", "2", "3", "4", "5", "6"]);
    expect(screen.getByTestId("value")).toHaveTextContent("123456");
    expect(done).toHaveBeenCalledWith("123456");
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("typing moves to the next box and Backspace on an empty box goes back", () => {
    render(<Harness />);
    fireEvent.change(boxes()[0], { target: { value: "7" } });
    expect(document.activeElement).toBe(boxes()[1]);
    fireEvent.change(boxes()[1], { target: { value: "8" } });
    expect(document.activeElement).toBe(boxes()[2]);
    fireEvent.keyDown(boxes()[2], { key: "Backspace" });
    expect(screen.getByTestId("value")).toHaveTextContent(/^7$/);
    expect(document.activeElement).toBe(boxes()[1]);
  });

  it("blocks letters with a short note", () => {
    render(<Harness />);
    fireEvent.change(boxes()[0], { target: { value: "a" } });
    expect(boxes()[0].value).toBe("");
    expect(screen.getByText("Numbers only.")).toBeInTheDocument();
  });
});
