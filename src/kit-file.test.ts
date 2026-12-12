import { checkKitFile, detectKind, kindFromName, KIT_FILE_MAX_BYTES } from "./kit-file.js";

const PDF = [0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0, 0, 0, 0];
const ZIP = [0x50, 0x4b, 0x03, 0x04, 0x14, 0, 0x06, 0, 0, 0, 0, 0];
const OLE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0, 0, 0];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0];
const ascii = (s: string): number[] => Array.from(s, (c) => c.charCodeAt(0));
const HEIC = [0, 0, 0, 0x18, ...ascii("ftypheic")];
const WEBP = [...ascii("RIFF"), 0, 0, 0, 0, ...ascii("WEBP")];

function file(bytes: number[], name: string, size?: number): File {
  const body = new Uint8Array(Math.max(size ?? 0, bytes.length));
  body.set(bytes);
  return new File([body], name);
}

describe("detectKind", () => {
  it("reads PDF, zip Office, old Office and images by their first bytes", () => {
    expect(detectKind(Uint8Array.from(PDF), "resume.pdf")).toBe("pdf");
    expect(detectKind(Uint8Array.from(ZIP), "resume.docx")).toBe("word");
    expect(detectKind(Uint8Array.from(ZIP), "deck.PPTX")).toBe("ppt");
    expect(detectKind(Uint8Array.from(ZIP), "sheet.xlsx")).toBe("excel");
    expect(detectKind(Uint8Array.from(OLE), "old.doc")).toBe("word");
    expect(detectKind(Uint8Array.from(OLE), "old.ppt")).toBe("ppt");
    expect(detectKind(Uint8Array.from(OLE), "old.xls")).toBe("excel");
    expect(detectKind(Uint8Array.from(PNG), "photo.png")).toBe("image");
    expect(detectKind(Uint8Array.from(HEIC), "photo.heic")).toBe("image");
    expect(detectKind(Uint8Array.from(WEBP), "photo.webp")).toBe("image");
  });

  it("rejects a zip that is not Office and an Office ending on the wrong container", () => {
    expect(detectKind(Uint8Array.from(ZIP), "archive.zip")).toBeNull();
    expect(detectKind(Uint8Array.from(OLE), "resume.docx")).toBeNull();
    expect(detectKind(Uint8Array.from(ZIP), "resume.doc")).toBeNull();
    expect(detectKind(Uint8Array.from([0, 0, 0, 0x18, ...ascii("ftypisom")]), "clip.heic")).toBeNull();
  });

  it("names the kind from the file ending", () => {
    expect(kindFromName("Deck.pptx")).toBe("ppt");
    expect(kindFromName("x.JPEG")).toBe("image");
    expect(kindFromName("notes.txt")).toBeNull();
  });
});

describe("checkKitFile", () => {
  it("takes a PDF and a docx for a resume (PDF + Word)", async () => {
    await expect(checkKitFile(file(PDF, "resume.pdf"), ["pdf", "word"])).resolves.toEqual({ ok: true, kind: "pdf" });
    await expect(checkKitFile(file(ZIP, "resume.docx"), ["pdf", "word"])).resolves.toEqual({ ok: true, kind: "word" });
  });

  it("takes a pptx when PowerPoint is allowed", async () => {
    await expect(checkKitFile(file(ZIP, "pitch.pptx"), ["pdf", "ppt"])).resolves.toEqual({ ok: true, kind: "ppt" });
  });

  it("rejects png bytes named .pdf", async () => {
    await expect(checkKitFile(file(PNG, "resume.pdf"), ["pdf", "word"])).resolves.toEqual({ ok: false, message: "Choose a PDF or Word file." });
  });

  it("rejects a pptx when only PDF and Word are allowed", async () => {
    const r = await checkKitFile(file(ZIP, "pitch.pptx"), ["pdf", "word"]);
    expect(r.ok).toBe(false);
  });

  it("rejects a file over the limit", async () => {
    const r = await checkKitFile(file(PDF, "big.pdf", KIT_FILE_MAX_BYTES + 1024 * 1024), ["pdf"]);
    expect(r).toEqual({ ok: false, message: "This file is 3.0 MB. Choose one up to 2 MB." });
  });
});
