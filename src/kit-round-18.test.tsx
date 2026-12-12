/**
 * Round 18 kit rules: amount, link, tags, password, date range, slots,
 * drafts, send guard (offline send-once, double tap), textarea counter,
 * rating keyboard, the policy line, select wrap. Fake data only, no network.
 */
import { useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { amountProblem, checkLink, groupIndian, normalizeLink, parseRupees, snapToStep } from "./kit-number.js";
import { addKitTags, filterKitOptions } from "./kit-multi.js";
import { scorePassword } from "./kit-password.js";
import { checkDateRange, pickRangeDay, rangeDays } from "./kit-date.js";
import { formatSlotIst, openSlots, pickSlot } from "./kit-slots.js";
import { KIT_DRAFT_DAYS, KitSendError, classifySendError, clearKitDraft, createSendGuard, draftSafeValues, loadKitDraft, saveKitDraft, type KitNetwork, type KitStorage } from "./kit-send.js";
import { KitTextarea, counterAnnouncement, counterTone } from "./kit-field.js";
import { KitRating } from "./kit-extra.js";
import { nextRadioIndex } from "./kit-choice.js";

describe("amount (rupees)", () => {
  it("groups the Indian way", () => {
    expect(groupIndian(123456)).toBe("1,23,456");
    expect(groupIndian(12345678)).toBe("1,23,45,678");
    expect(groupIndian(999)).toBe("999");
  });
  it("cleans pasted amounts into whole rupees", () => {
    expect(parseRupees("Rs. 12,000/-")).toBe(12000);
    expect(parseRupees("₹ 1,23,456.75")).toBe(123456);
    expect(parseRupees("INR 5000")).toBe(5000);
    expect(parseRupees("12 000")).toBe(12000);
    expect(parseRupees("abc")).toBeNull();
    expect(parseRupees("")).toBeNull();
  });
  it("says what is wrong outside min and max", () => {
    expect(amountProblem(400, 500, 100000)).toBe("Enter at least ₹500.");
    expect(amountProblem(200000, 500, 100000)).toBe("Enter up to ₹1,00,000.");
    expect(amountProblem(5000, 500, 100000)).toBeNull();
    expect(amountProblem(null, 500)).toBeNull();
  });
});

describe("slider steps", () => {
  it("snaps to the step and stays inside min and max", () => {
    expect(snapToStep(7, 0, 40, 5)).toBe(5);
    expect(snapToStep(8, 0, 40, 5)).toBe(10);
    expect(snapToStep(99, 0, 40, 5)).toBe(40);
    expect(snapToStep(-3, 0, 40, 5)).toBe(0);
    expect(snapToStep(Number.NaN, 2, 40)).toBe(2);
  });
});

describe("link box", () => {
  it("adds https:// when missing", () => {
    expect(normalizeLink("linkedin.com/in/asha")).toBe("https://linkedin.com/in/asha");
    expect(normalizeLink(" http://site.dev ")).toBe("https://site.dev");
    expect(normalizeLink("")).toBe("");
  });
  it("checks it is a real web address", () => {
    expect(checkLink("linkedin.com/in/asha")).toBeNull();
    expect(checkLink("asha")).toBe("Enter a full web address.");
    expect(checkLink("http://localhost:3000")).toBe("Enter a full web address.");
    expect(checkLink("javascript:alert(1)")).toBe("Enter a full web address.");
    expect(checkLink("https://-bad-.com")).toBe("Enter a full web address.");
  });
  it("keeps to the allowed domains, subdomains included", () => {
    const msg = "Kindly enter a LinkedIn profile link.";
    expect(checkLink("www.linkedin.com/in/asha", ["linkedin.com"], msg)).toBeNull();
    expect(checkLink("in.linkedin.com/in/asha", ["linkedin.com"], msg)).toBeNull();
    expect(checkLink("github.com/asha", ["linkedin.com"], msg)).toBe(msg);
    expect(checkLink("linkedin.com.evil.io/x", ["linkedin.com"], msg)).toBe(msg);
  });
});

describe("tag input rules", () => {
  it("trims, skips duplicates in any case, and splits a pasted list", () => {
    expect(addKitTags([], "  React ,  Node, react, , SQL ").tags).toEqual(["React", "Node", "SQL"]);
    const r = addKitTags(["Excel"], "excel");
    expect(r.tags).toEqual(["Excel"]);
    expect(r.note).toBe('"excel" is already added.');
  });
  it("stops at the max count and the max length", () => {
    expect(addKitTags(["a", "b"], "c, d, e", { max: 3 })).toEqual({ tags: ["a", "b", "c"], note: "You can add up to 3." });
    expect(addKitTags([], "x".repeat(31), { maxLength: 30 })).toEqual({ tags: [], note: "Keep each one under 31 letters." });
  });
});

describe("multi-select filter (long lists stay fast)", () => {
  const many = Array.from({ length: 5000 }, (_, i) => ({ id: String(i), label: `Skill ${i}` }));
  it("renders at most the limit and says there are more", () => {
    const r = filterKitOptions(many, "", 50);
    expect(r.rows).toHaveLength(50);
    expect(r.more).toBe(true);
  });
  it("puts labels that start with the query first", () => {
    const r = filterKitOptions([{ id: "a", label: "Data Science" }, { id: "b", label: "Science Writing" }], "sci");
    expect(r.rows.map((x) => x.id)).toEqual(["b", "a"]);
    expect(filterKitOptions(many, "Skill 4999").rows.map((x) => x.id)).toEqual(["4999"]);
    expect(filterKitOptions(many, "zzz")).toEqual({ rows: [], more: false });
  });
});

describe("password strength", () => {
  it("scores from too weak to strong", () => {
    expect(scorePassword("")).toBe(0);
    expect(scorePassword("abc12")).toBe(1);
    expect(scorePassword("Ab1!xyz")).toBe(1);
    expect(scorePassword("password123")).toBe(1);
    expect(scorePassword("aaaaaaaaaaaa")).toBe(1);
    expect(scorePassword("sunflower")).toBe(1);
    expect(scorePassword("Sunflower7")).toBe(2);
    expect(scorePassword("Sunflower7garden")).toBe(3);
    expect(scorePassword("Sunfl0wer!Garden#Rain")).toBe(4);
  });
});

describe("date range", () => {
  it("first tap sets From, second sets To; To is never before From", () => {
    const a = pickRangeDay({ from: "", to: "" }, "2027-01-10");
    expect(a).toEqual({ range: { from: "2027-01-10", to: "" }, done: false, message: null });
    const b = pickRangeDay(a.range, "2027-01-05");
    expect(b.range).toEqual({ from: "2027-01-05", to: "" });
    const c = pickRangeDay(b.range, "2027-01-20");
    expect(c).toEqual({ range: { from: "2027-01-05", to: "2027-01-20" }, done: true, message: null });
    expect(pickRangeDay(c.range, "2027-02-01").range).toEqual({ from: "2027-02-01", to: "" });
  });
  it("keeps to the most days allowed, both ends counted", () => {
    expect(rangeDays("2027-01-01", "2027-01-03")).toBe(3);
    const r = pickRangeDay({ from: "2027-01-01", to: "" }, "2027-04-01", 90);
    expect(r.done).toBe(false);
    expect(r.message).toBe("Pick up to 90 days.");
    expect(pickRangeDay({ from: "2027-01-01", to: "" }, "2027-03-31", 90).done).toBe(true);
    expect(checkDateRange({ from: "2027-02-01", to: "2027-01-01" })).toBe("The end date cannot be before the start date.");
    expect(checkDateRange({ from: "2027-01-01", to: "2027-01-02" }, 90)).toBeNull();
  });
});

describe("time slots", () => {
  const slots = [
    { start: "2027-01-04T10:30:00+05:30" },
    { start: "2027-01-04T14:00:00+05:30", booked: true },
    { start: "2027-01-04T17:15:00+05:30" },
  ];
  it("shows India time, 12-hour", () => {
    expect(formatSlotIst("2027-01-04T10:30:00+05:30")).toBe("10:30 AM");
    expect(formatSlotIst("2027-01-04T11:45:00Z")).toBe("5:15 PM");
    expect(formatSlotIst("nope")).toBe("");
  });
  it("never picks a booked slot", () => {
    expect(pickSlot(slots, slots[1]!.start)).toBeNull();
    expect(pickSlot(slots, slots[0]!.start)).toBe(slots[0]!.start);
    expect(pickSlot(slots, "2027-01-04T09:00:00+05:30")).toBeNull();
  });
  it("knows an empty or fully booked day", () => {
    expect(openSlots([])).toEqual([]);
    expect(openSlots([{ start: slots[1]!.start, booked: true }])).toEqual([]);
    expect(openSlots(slots)).toHaveLength(2);
  });
});

function memoryStorage(): KitStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

describe("drafts", () => {
  const now = Date.UTC(2026, 11, 11);
  it("saves and restores answers, never passwords, OTPs or files", () => {
    const s = memoryStorage();
    saveKitDraft(s, "contact", { name: "Asha", password: "x1!", otp: "123456", resume: new File(["a"], "a.pdf"), topics: ["career"], extra: { nested: 1 } }, [], now);
    expect(loadKitDraft(s, "contact", now)).toEqual({ name: "Asha", topics: ["career"] });
    expect(draftSafeValues({ newPassword: "a", note: "b" }, ["note"])).toEqual({});
  });
  it("forgets a draft after 7 days, and after clear", () => {
    const s = memoryStorage();
    saveKitDraft(s, "contact", { name: "Asha" }, [], now);
    expect(loadKitDraft(s, "contact", now + (KIT_DRAFT_DAYS - 1) * 86_400_000)).toEqual({ name: "Asha" });
    expect(loadKitDraft(s, "contact", now + (KIT_DRAFT_DAYS + 1) * 86_400_000)).toBeNull();
    expect(s.data.size).toBe(0);
    saveKitDraft(s, "contact", { name: "Asha" }, [], now);
    clearKitDraft(s, "contact");
    expect(loadKitDraft(s, "contact", now)).toBeNull();
  });
  it("keeps each form apart, skips empty answers, and survives broken data", () => {
    const s = memoryStorage();
    saveKitDraft(s, "a", { name: "Asha" }, [], now);
    expect(loadKitDraft(s, "b", now)).toBeNull();
    saveKitDraft(s, "c", { name: "  ", agree: false }, [], now);
    expect(s.data.has("fk-draft:c")).toBe(false);
    s.setItem("fk-draft:d", "{not json");
    expect(loadKitDraft(s, "d", now)).toBeNull();
  });
});

function fakeNetwork(online: boolean): KitNetwork & { goOnline: () => void } {
  const listeners = new Set<() => void>();
  return {
    isOnline: () => online,
    onOnline: (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    goOnline: () => {
      online = true;
      [...listeners].forEach((cb) => cb());
    },
  };
}

describe("send guard", () => {
  it("a double tap sends one request", async () => {
    let calls = 0;
    const guard = createSendGuard(async (p: string) => {
      calls++;
      await new Promise((r) => setTimeout(r, 5));
      return `ok ${p}`;
    }, fakeNetwork(true));
    const [a, b] = [guard.submit("x"), guard.submit("x")];
    expect(guard.busy()).toBe(true);
    expect(await a).toBe("ok x");
    expect(await b).toBe("ok x");
    expect(calls).toBe(1);
    // After it finished, a new send goes out again.
    await guard.submit("y");
    expect(calls).toBe(2);
  });
  it("offline: waits, then sends once when back online, never twice", async () => {
    const net = fakeNetwork(false);
    let calls = 0;
    const guard = createSendGuard(async () => {
      calls++;
      return "sent";
    }, net);
    const first = guard.submit("x");
    const tapAgain = guard.submit("x");
    await Promise.resolve();
    expect(calls).toBe(0);
    net.goOnline();
    net.goOnline();
    expect(await first).toBe("sent");
    expect(await tapAgain).toBe("sent");
    expect(calls).toBe(1);
  });
  it("names the problem in plain words", () => {
    expect(classifySendError(new KitSendError(429))).toBe("rate-limited");
    expect(classifySendError(new KitSendError(503))).toBe("server");
    expect(classifySendError(new KitSendError(400))).toBe("rejected");
    expect(classifySendError(new TypeError("Failed to fetch"))).toBe("network");
    expect(classifySendError(new DOMException("Aborted", "AbortError"), true)).toBe("timeout");
  });
});

describe("long answer counter", () => {
  it("turns amber in the last 10 percent and red at the limit", () => {
    expect(counterTone(269, 300)).toBe("calm");
    expect(counterTone(270, 300)).toBe("amber");
    expect(counterTone(300, 300)).toBe("red");
  });
  it("speaks only near the limit, in steps", () => {
    expect(counterAnnouncement(100, 300)).toBe("");
    expect(counterAnnouncement(280, 300)).toBe("20 characters left.");
    expect(counterAnnouncement(281, 300)).toBe("");
    expect(counterAnnouncement(299, 300)).toBe("1 character left.");
    expect(counterAnnouncement(300, 300)).toBe("No characters left.");
  });
  it("shows the count and announces near the limit while typing", () => {
    function Harness(): React.JSX.Element {
      const [v, setV] = useState("");
      return <KitTextarea id="t" value={v} onChange={setV} counterMax={30} />;
    }
    render(<Harness />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "x".repeat(28) } });
    expect(document.getElementById("t-count")?.textContent).toBe("28 / 30");
    expect(document.getElementById("t-count")?.dataset.tone).toBe("amber");
    expect(screen.getByTestId("t-count-live").textContent).toBe("2 characters left.");
  });
});

describe("rating keyboard", () => {
  function Harness(): React.JSX.Element {
    const [v, setV] = useState(0);
    return (
      <>
        <p id="r-label">How was it?</p>
        <KitRating id="r" value={v} onChange={setV} />
      </>
    );
  }
  it("is a radio group of five, picks by keyboard and shows the word", () => {
    render(<Harness />);
    const stars = screen.getAllByRole("radio");
    expect(stars).toHaveLength(5);
    expect(screen.getByRole("radiogroup").getAttribute("aria-labelledby")).toBe("r-label");
    // Native radios: Space or a click on the focused one picks it.
    act(() => stars[3]!.click());
    expect((stars[3] as HTMLInputElement).checked).toBe(true);
    expect(screen.getByText("Very good")).toBeTruthy();
    expect(stars[3]!.getAttribute("aria-label")).toBe("4 of 5, Very good");
  });
});

describe("radio keys for segmented and choice cards", () => {
  it("moves with arrows, wraps, skips disabled, Home and End jump", () => {
    expect(nextRadioIndex("ArrowRight", 0, 3)).toBe(1);
    expect(nextRadioIndex("ArrowRight", 2, 3)).toBe(0);
    expect(nextRadioIndex("ArrowLeft", 0, 3)).toBe(2);
    expect(nextRadioIndex("ArrowDown", 0, 3, (i) => i === 1)).toBe(2);
    expect(nextRadioIndex("End", 0, 3, (i) => i === 2)).toBe(1);
    expect(nextRadioIndex("Home", 2, 3)).toBe(0);
    expect(nextRadioIndex("a", 0, 3)).toBeNull();
  });
});
