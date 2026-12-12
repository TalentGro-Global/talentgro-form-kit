/**
 * Round 19 kit rules: the kit confetti (the "Realistic" burst in brand
 * colours, nothing with reduced motion), date range states, the step header
 * and the segmented keys. Fake data only, no network.
 */
import { useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { KIT_CONFETTI_COLOURS, KIT_CONFETTI_COUNT, KIT_CONFETTI_LAYERS, fireKitConfetti, kitConfettiBursts, originFromElement } from "./kit-confetti.js";
import { KitDateRange, pickRangeDay, rangeDayRole, rangeEditing, rangeSummary, shortKitDate, type KitDateRangeValue } from "./kit-date.js";
import { KitStepHeader, stepAnnouncement } from "./kit-steps.js";
import { KitSegmented } from "./kit-choice.js";

const confettiMock = vi.hoisted(() => vi.fn(() => Promise.resolve(undefined)));
vi.mock("canvas-confetti", () => ({ default: confettiMock }));

function setReducedMotion(on: boolean): void {
  window.matchMedia = ((q: string) => ({ matches: on && q.includes("reduce"), media: q, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;
}

describe("kit confetti", () => {
  afterEach(() => {
    setReducedMotion(false);
    confettiMock.mockClear();
  });

  it("is the five-layer Realistic burst, its shares add up to one", () => {
    expect(KIT_CONFETTI_LAYERS).toHaveLength(5);
    expect(KIT_CONFETTI_LAYERS.reduce((sum, l) => sum + l.share, 0)).toBeCloseTo(1);
  });

  it("every layer starts at the origin, in brand colours, and is off for reduced motion", () => {
    const bursts = kitConfettiBursts({ x: 0.4, y: 0.6 });
    expect(bursts.map((b) => b.particleCount)).toEqual([40, 32, 56, 16, 16]);
    for (const b of bursts) {
      expect(b.origin).toEqual({ x: 0.4, y: 0.6 });
      expect(b.colors).toEqual([...KIT_CONFETTI_COLOURS]);
      expect(b.disableForReducedMotion).toBe(true);
    }
    expect(bursts.reduce((n, b) => n + (b.particleCount ?? 0), 0)).toBe(KIT_CONFETTI_COUNT);
  });

  it("fires all five layers once", async () => {
    await fireKitConfetti({ origin: { x: 0.5, y: 0.5 } });
    expect(confettiMock).toHaveBeenCalledTimes(5);
  });

  it("does nothing with reduced motion", async () => {
    setReducedMotion(true);
    await fireKitConfetti();
    expect(confettiMock).not.toHaveBeenCalled();
  });

  it("starts from the middle of the tick and stays on the screen", () => {
    const el = document.createElement("span");
    el.getBoundingClientRect = () => ({ left: 100, top: 300, width: 56, height: 56, right: 156, bottom: 356, x: 100, y: 300, toJSON: () => ({}) });
    Object.assign(window, { innerWidth: 1000, innerHeight: 800 });
    expect(originFromElement(el)).toEqual({ x: 0.128, y: 0.41 });
    el.getBoundingClientRect = () => ({ left: -500, top: 2000, width: 0, height: 0, right: 0, bottom: 0, x: 0, y: 0, toJSON: () => ({}) });
    expect(originFromElement(el)).toEqual({ x: 0.05, y: 0.95 });
    expect(originFromElement(null)).toEqual({ x: 0.5, y: 0.6 });
  });
});

describe("date range states", () => {
  const full = { from: "2027-01-12", to: "2027-01-18" };
  it("marks start, end and the days between as one band", () => {
    expect(rangeDayRole("2027-01-12", full)).toBe("start");
    expect(rangeDayRole("2027-01-18", full)).toBe("end");
    expect(rangeDayRole("2027-01-15", full)).toBe("between");
    expect(rangeDayRole("2027-01-11", full)).toBeNull();
    expect(rangeDayRole("2027-01-19", full)).toBeNull();
    expect(rangeDayRole("2027-01-12", { from: "2027-01-12", to: "2027-01-12" })).toBe("single");
  });
  it("shows a lighter preview band to the day under the pointer or focus", () => {
    const half = { from: "2027-01-12", to: "" };
    expect(rangeDayRole("2027-01-12", half)).toBe("single");
    expect(rangeDayRole("2027-01-12", half, "2027-01-16")).toBe("start");
    expect(rangeDayRole("2027-01-14", half, "2027-01-16")).toBe("preview");
    expect(rangeDayRole("2027-01-16", half, "2027-01-16")).toBe("preview-end");
    expect(rangeDayRole("2027-01-17", half, "2027-01-16")).toBeNull();
    // No preview before the start.
    expect(rangeDayRole("2027-01-10", half, "2027-01-10")).toBeNull();
  });
  it("knows which end is being picked", () => {
    expect(rangeEditing({ from: "", to: "" }, null)).toBe("start");
    expect(rangeEditing({ from: "2027-01-12", to: "" }, null)).toBe("end");
    expect(rangeEditing(full, null)).toBeNull();
    expect(rangeEditing(full, "start")).toBe("start");
  });
  it("an end before the start starts over (round 18 rule); the Start box moves only the start", () => {
    expect(pickRangeDay({ from: "2027-01-12", to: "" }, "2027-01-05", undefined, "end").range).toEqual({ from: "2027-01-05", to: "" });
    expect(pickRangeDay(full, "2027-01-10", undefined, "start")).toEqual({ range: { from: "2027-01-10", to: "2027-01-18" }, done: true, message: null });
    expect(pickRangeDay(full, "2027-01-20", undefined, "start").range).toEqual({ from: "2027-01-20", to: "" });
    expect(pickRangeDay(full, "2027-01-20", undefined, "end").range).toEqual({ from: "2027-01-12", to: "2027-01-20" });
    expect(pickRangeDay(full, "2026-10-01", 90, "start").message).toBe("Pick up to 90 days.");
  });
  it("sums up the range in words", () => {
    expect(rangeSummary(full, 2027)).toBe("12 Jan to 18 Jan · 7 days");
    expect(rangeSummary({ from: "2027-01-12", to: "2027-01-12" }, 2027)).toBe("12 Jan to 12 Jan · 1 day");
    expect(rangeSummary({ from: "2027-01-12", to: "" }, 2027)).toBe("");
    expect(shortKitDate("2028-03-02", 2027)).toBe("2 Mar 2028");
  });
  it("in the calendar: blocked days cannot be picked, ends are marked, Start and End boxes show the state", () => {
    function Harness(): React.JSX.Element {
      const [v, setV] = useState<KitDateRangeValue>({ from: "", to: "" });
      return (
        <>
          <KitDateRange id="r" value={v} onChange={setV} min="2027-01-01" max="2027-03-31" isBlocked={(iso) => iso === "2027-01-14"} />
          <output data-testid="v">{`${v.from}|${v.to}`}</output>
        </>
      );
    }
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: /select start and end dates/i }));
    const day = (iso: string) => document.querySelector<HTMLButtonElement>(`[data-day="${iso}"]`)!;
    expect(screen.getByRole("button", { name: /start/i, pressed: true })).toBeTruthy();
    expect(day("2027-01-14").disabled).toBe(true);
    fireEvent.click(day("2027-01-14"));
    expect(screen.getByTestId("v").textContent).toBe("|");
    fireEvent.click(day("2027-01-12"));
    expect(screen.getByRole("button", { name: /end/i, pressed: true })).toBeTruthy();
    fireEvent.click(day("2027-01-18"));
    expect(screen.getByTestId("v").textContent).toBe("2027-01-12|2027-01-18");
    expect(day("2027-01-12").dataset.role).toBe("start");
    expect(day("2027-01-15").dataset.role).toBe("between");
    expect(day("2027-01-18").dataset.role).toBe("end");
    expect(screen.getByText(/^12 Jan( 2027)? to 18 Jan( 2027)? · 7 days$/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByTestId("v").textContent).toBe("|");
  });
});

describe("step header", () => {
  const steps = ["Your Details", "Education", "Internship", "Review"];
  it("words", () => {
    expect(stepAnnouncement(steps, 1)).toBe("Step 2 of 4, Education");
  });
  it("marks the current step and announces only a change", () => {
    const { rerender, container } = render(<KitStepHeader steps={steps} current={0} />);
    const current = () => container.querySelector('[aria-current="step"]')?.textContent ?? "";
    const said = () => container.querySelector("[data-step-said]")?.textContent ?? "";
    expect(current()).toContain("Your Details");
    expect(container.querySelectorAll('[aria-current="step"]')).toHaveLength(1);
    expect(said()).toBe("");
    rerender(<KitStepHeader steps={steps} current={1} />);
    expect(current()).toContain("Education");
    expect(said()).toBe("Step 2 of 4, Education");
  });
  it("a long step name stops at two lines and keeps the full name", () => {
    const long = "Your Internship Preferences and Project Domain Choices";
    const { container } = render(<KitStepHeader steps={["Your Details", long]} current={1} />);
    const label = container.querySelector<HTMLElement>(`li span[title="${long}"]`)!;
    expect(label.className).toContain("line-clamp-2");
    expect(container.querySelector('[aria-current="step"]')!.textContent).toContain(long);
  });
  it("done steps show a tick and the line before the current step is filled", () => {
    const { container } = render(<KitStepHeader steps={steps} current={2} />);
    expect(container.querySelectorAll("li svg")).toHaveLength(2);
    const lines = [...container.querySelectorAll<HTMLElement>("li > span[aria-hidden] > span")].map((e) => e.style.transform);
    expect(lines).toEqual(["scaleX(1)", "scaleX(1)", "scaleX(0)"]);
  });
});

describe("segmented choice", () => {
  const options = [
    { id: "online", label: "Online" },
    { id: "offline", label: "Offline" },
    { id: "hybrid", label: "Hybrid" },
  ];
  function Seg(): React.JSX.Element {
    const [v, setV] = useState("online");
    return <KitSegmented id="s" options={options} value={v} onChange={setV} ariaLabel="Mode" />;
  }
  it("arrow keys still move and pick; the thumb slides to the pick", () => {
    const { container } = render(<Seg />);
    const thumb = () => container.querySelector<HTMLElement>("[data-seg-thumb]")!.style.transform;
    expect(thumb()).toBe("translateX(calc(0 * (100% + 4px)))");
    fireEvent.keyDown(screen.getByRole("radio", { name: "Online" }), { key: "ArrowRight" });
    expect(screen.getByRole("radio", { name: "Offline" }).getAttribute("aria-checked")).toBe("true");
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: "Offline" }));
    expect(thumb()).toBe("translateX(calc(1 * (100% + 4px)))");
    fireEvent.keyDown(screen.getByRole("radio", { name: "Offline" }), { key: "End" });
    expect(screen.getByRole("radio", { name: "Hybrid" }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getAllByRole("radio").filter((r) => r.tabIndex === 0)).toHaveLength(1);
  });
});

void act;
