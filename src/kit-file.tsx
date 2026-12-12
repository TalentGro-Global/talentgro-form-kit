"use client";

/**
 * Form Kit file box: shows the file types as icons (PDF, Word, PowerPoint,
 * Excel, Image) before and after choosing, takes files up to 2 MB, and checks
 * the real type (the first bytes), not only the name. Each form picks the
 * kinds it takes (`kinds`, or its alias `accept`); a resume takes PDF and Word.
 * With `upload`, the chosen file shows a progress bar, Cancel, and Retry on failure.
 *
 * @module components/form-kit/kit-file
 */

import { useRef, useState } from "react";
import { useFormKit } from "./kit-provider.js";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { cn } from "./cn.js";

export type KitFileKind = "pdf" | "word" | "ppt" | "excel" | "image";

interface KindInfo {
  /** Colour of the band on the page icon. */
  color: string;
  /** Text on the band. */
  tag: string;
  /** Name people read ("PDF · 120 KB"). */
  label: string;
  ext: readonly string[];
  mime: readonly string[];
}

/** Each kind: band colour (PDF red, Word blue, PowerPoint orange, Excel green, Image green), names, endings and types. */
export const KIT_FILE_KINDS: Record<KitFileKind, KindInfo> = {
  pdf: { color: "#D92D20", tag: "PDF", label: "PDF", ext: ["pdf"], mime: ["application/pdf"] },
  word: {
    color: "#2E6BE6",
    tag: "DOC",
    label: "Word",
    ext: ["doc", "docx"],
    mime: ["application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  },
  ppt: {
    color: "#E04F1A",
    tag: "PPT",
    label: "PowerPoint",
    ext: ["ppt", "pptx"],
    mime: ["application/vnd.ms-powerpoint", "application/vnd.openxmlformats-officedocument.presentationml.presentation"],
  },
  excel: {
    color: "#1D7A46",
    tag: "XLS",
    label: "Excel",
    ext: ["xls", "xlsx"],
    mime: ["application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  },
  image: {
    color: "#079455",
    tag: "IMG",
    label: "Image",
    ext: ["jpg", "jpeg", "png", "webp", "heic"],
    mime: ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"],
  },
};

/** A page with a folded corner and a coloured band naming the file type, as in the approved Form Kit. */
export function FileTypeIcon({ kind, className, style }: { kind: KitFileKind; className?: string; style?: React.CSSProperties }): React.JSX.Element {
  const k = KIT_FILE_KINDS[kind];
  return (
    <svg viewBox="0 0 32 40" className={cn("block h-10 w-8 shrink-0", className)} style={style} aria-hidden="true">
      <path
        d="M5 1.5h15.5l9 9V36a2.5 2.5 0 0 1-2.5 2.5H5A2.5 2.5 0 0 1 2.5 36V4A2.5 2.5 0 0 1 5 1.5z"
        fill="var(--fk-panel)"
        stroke="var(--fk-line)"
        strokeWidth="1.5"
      />
      <path d="M20.5 1.5V8a2.5 2.5 0 0 0 2.5 2.5h6.5" fill="none" stroke="var(--fk-line)" strokeWidth="1.5" />
      <rect x="0" y="19" width="20" height="11" rx="2.5" fill={k.color} />
      <text x="10" y="27.2" textAnchor="middle" fontSize="7.6" fontWeight="500" fill="#fff" letterSpacing=".2" style={{ fontFamily: "inherit" }}>
        {k.tag}
      </text>
    </svg>
  );
}

/** Tilt of each icon in the empty box: left, middle, right. */
const STACK_TILT = ["rotate(-8deg) translateY(2px)", "translateY(-3px)", "rotate(8deg) translateY(2px)"] as const;

export const KIT_FILE_MAX_BYTES = 2 * 1024 * 1024;

/** The file ending in lower case ("pptx"), or "". */
function extOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot < 0 ? "" : name.slice(dot + 1).toLowerCase();
}

/** Which Office kind a file ending names (old or zip-based). */
function officeKindOf(ext: string): KitFileKind | null {
  if (ext === "doc" || ext === "docx") return "word";
  if (ext === "ppt" || ext === "pptx") return "ppt";
  if (ext === "xls" || ext === "xlsx") return "excel";
  return null;
}

/** The kind a file name suggests (used to show a chosen file before its bytes were read). */
export function kindFromName(name: string): KitFileKind | null {
  const ext = extOf(name);
  return (Object.keys(KIT_FILE_KINDS) as KitFileKind[]).find((k) => KIT_FILE_KINDS[k].ext.includes(ext)) ?? null;
}

const HEIC_BRANDS = new Set(["heic", "heix", "mif1"]);

/**
 * Which kind a file really is, from its first bytes (at least 12) and its
 * name. Office files share a container, so the ending picks the kind:
 * zip (`PK\x03\x04`) for docx/pptx/xlsx, OLE (`D0 CF 11 E0`) for doc/ppt/xls.
 */
export function detectKind(head: Uint8Array, name: string): KitFileKind | null {
  const hex = Array.from(head.subarray(0, 12), (b) => b.toString(16).padStart(2, "0")).join("");
  const ascii = (from: number, to: number): string => String.fromCharCode(...head.subarray(from, to));
  const ext = extOf(name);
  if (hex.startsWith("25504446")) return "pdf"; // %PDF
  if (hex.startsWith("504b0304")) return ext.endsWith("x") ? officeKindOf(ext) : null; // zip: docx, pptx, xlsx
  if (hex.startsWith("d0cf11e0")) return ext.endsWith("x") ? null : officeKindOf(ext); // OLE: doc, ppt, xls
  if (hex.startsWith("ffd8ff") || hex.startsWith("89504e47")) return "image"; // jpg, png
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image"; // webp
  if (ascii(4, 8) === "ftyp" && HEIC_BRANDS.has(ascii(8, 12))) return "image"; // heic
  return null;
}

/** Which kind a file really is, from its first bytes. */
export async function sniffKind(file: File): Promise<KitFileKind | null> {
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  return detectKind(head, file.name);
}

/** "120 KB" or "1.4 MB". */
export function kitFileSize(bytes: number): string {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** "PDF or Word", "PDF, Word or Image". */
function orList(names: readonly string[]): string {
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} or ${names.at(-1)}` : (names[0] ?? "");
}

/**
 * Checks a file against the kinds and the size limit. Returns the kind, or
 * the short message to show.
 */
export async function checkKitFile(
  file: File,
  kinds: readonly KitFileKind[],
  maxBytes: number = KIT_FILE_MAX_BYTES,
): Promise<{ ok: true; kind: KitFileKind } | { ok: false; message: string }> {
  const found = await sniffKind(file);
  if (!found || !kinds.includes(found)) {
    return { ok: false, message: `Choose a ${orList(kinds.map((k) => KIT_FILE_KINDS[k].label))} file.` };
  }
  if (file.size > maxBytes) {
    return { ok: false, message: `This file is ${kitFileSize(file.size)}. Choose one up to ${Math.round(maxBytes / 1024 / 1024)} MB.` };
  }
  return { ok: true, kind: found };
}

export interface KitFileProps {
  id: string;
  value: File | null;
  onChange: (file: File | null) => void;
  /** Kinds allowed. Default: PDF and Word. */
  kinds?: readonly KitFileKind[];
  /** Same as `kinds` (wins when both are set). */
  accept?: readonly KitFileKind[];
  maxBytes?: number;
  invalid?: boolean;
  /** Error text from the box itself (wrong type, too big); the caller shows it. */
  onError?: (message: string | null) => void;
  /** Upload in progress for the chosen file (the caller does the upload). */
  upload?: KitUploadState;
}

/** Where an upload is. `progress` is 0 to 1, or null when the size is not known yet. */
export interface KitUploadState {
  status: "uploading" | "failed" | "done";
  progress: number | null;
  onCancel: () => void;
  onRetry: () => void;
  /** Failure line (default "The upload failed. Check your internet, then try again."). */
  message?: string;
}

export function KitFile({ id, value, onChange, kinds: kindsProp = ["pdf", "word"], accept: acceptProp, maxBytes = KIT_FILE_MAX_BYTES, invalid, onError, upload }: KitFileProps): React.JSX.Element {
  const kinds = acceptProp ?? kindsProp;
  const inputRef = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<KitFileKind | null>(null);
  const [drag, setDrag] = useState(false);
  const [reading, setReading] = useState(false);
  const { reportError } = useFormKit();
  const accept = kinds.flatMap((k) => [...KIT_FILE_KINDS[k].ext.map((e) => `.${e}`), ...KIT_FILE_KINDS[k].mime]).join(",");
  const typeLine = `${orList(kinds.map((k) => KIT_FILE_KINDS[k].label))}, up to ${Math.round(maxBytes / 1024 / 1024)} MB. You can also drop it here.`;

  async function take(file: File | undefined): Promise<void> {
    if (!file) return;
    setReading(true);
    try {
      const result = await checkKitFile(file, kinds, maxBytes);
      if (!result.ok) {
        onError?.(result.message);
        if (inputRef.current) inputRef.current.value = "";
        return;
      }
      onError?.(null);
      setKind(result.kind);
      onChange(file);
    } catch (err) {
      onError?.("We could not read this file. Try again.");
      reportError(err, { tags: { component: "kit-file" } });
    } finally {
      setReading(false);
    }
  }

  if (value) {
    const shown = kind ?? kindFromName(value.name) ?? "pdf";
    const uploading = upload?.status === "uploading";
    const failed = upload?.status === "failed";
    const pct = upload?.progress == null ? null : Math.round(Math.min(1, Math.max(0, upload.progress)) * 100);
    return (
      <div data-kit-file-chosen={shown} data-upload={upload?.status}>
        <div
          className={cn(
            "flex items-center gap-3 rounded-[10px] border bg-[var(--fk-field)] py-2.5 pr-2 pl-3 shadow-[var(--fk-shadow-box)]",
            failed ? "border-[var(--fk-rd)]" : "border-[var(--fk-line)]",
          )}
        >
          <FileTypeIcon kind={shown} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-[15px] text-[var(--fk-tx)]">{value.name}</span>
            <span className="text-[13px] text-[var(--fk-tx3)] tabular-nums">
              {KIT_FILE_KINDS[shown].label} · {kitFileSize(value.size)}
              {uploading && ` · Uploading${pct === null ? "" : ` ${pct}%`}`}
              {upload?.status === "done" && " · Uploaded"}
            </span>
            {uploading && (
              <span
                role="progressbar"
                aria-label={`Uploading ${value.name}`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={pct ?? undefined}
                className="relative mt-1.5 block h-1 overflow-hidden rounded-full bg-[var(--fk-rule)]"
              >
                <span
                  className={cn("absolute inset-y-0 left-0 rounded-full bg-[var(--fk-or)] transition-[width] duration-200", pct === null && "w-2/5 motion-safe:animate-[fk-indet_1.2s_linear_infinite]")}
                  style={pct === null ? undefined : { width: `${pct}%` }}
                />
              </span>
            )}
          </span>
          {uploading ? (
            <button
              type="button"
              onClick={upload.onCancel}
              className="h-11 shrink-0 cursor-pointer rounded-lg px-3 text-[15px] text-[var(--fk-tx2)] transition-colors duration-150 hover:bg-[var(--fk-hover)] hover:text-[var(--fk-tx)] focus-visible:outline-2 focus-visible:outline-[var(--fk-or)]"
            >
              Cancel
            </button>
          ) : (
            <>
              {failed && (
                <button
                  type="button"
                  onClick={upload.onRetry}
                  className="h-11 shrink-0 cursor-pointer rounded-lg px-3 text-[15px] font-medium text-[var(--fk-or-ink)] transition-colors duration-150 hover:bg-[var(--fk-or-tint)] focus-visible:outline-2 focus-visible:outline-[var(--fk-or)]"
                >
                  Retry
                </button>
              )}
              <button
                type="button"
                aria-label={`Remove ${value.name}`}
                onClick={() => {
                  onChange(null);
                  setKind(null);
                  if (inputRef.current) inputRef.current.value = "";
                }}
                className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg text-[var(--fk-tx2)] transition-colors duration-150 hover:bg-[var(--fk-hover)] hover:text-[var(--fk-tx)] focus-visible:outline-2 focus-visible:outline-[var(--fk-or)]"
              >
                <HugeiconsIcon icon={Cancel01Icon} className="size-5" strokeWidth={1.8} aria-hidden="true" />
              </button>
            </>
          )}
        </div>
        {failed && (
          <p role="alert" className="mt-1.5 text-sm text-[var(--fk-rd-ink)]">
            {upload.message ?? "The upload failed. Check your internet, then try again."}
          </p>
        )}
      </div>
    );
  }

  return (
    <label
      htmlFor={id}
      data-drag={drag || undefined}
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={(e) => {
        // Moving over a child fires dragleave on the box; only clear when the pointer really left.
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrag(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        void take(e.dataTransfer.files[0]);
      }}
      className={cn(
        "group relative flex cursor-pointer flex-col items-center gap-1.5 overflow-hidden rounded-xl border border-dashed px-4 py-5 text-center transition-[border-color,background-color] duration-150 hover:border-[var(--fk-tx3)] has-[:focus-visible]:border-[var(--fk-or)] has-[:focus-visible]:shadow-[0_0_0_4px_rgba(239,72,7,0.14)]",
        drag ? "border-[var(--fk-or)] bg-[var(--fk-or-tint)] hover:border-[var(--fk-or)]" : invalid ? "border-[var(--fk-rd)] bg-[var(--fk-bg)]" : "border-[var(--fk-line)] bg-[var(--fk-bg)]",
      )}
    >
      <span
        className={cn(
          "flex h-11 items-end justify-center transition-transform duration-200 ease-[var(--fk-ease)] group-hover:-translate-y-1 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0",
          drag && "-translate-y-1 motion-reduce:translate-y-0",
        )}
        aria-hidden="true"
      >
        {kinds.slice(0, 3).map((k, i) => (
          <FileTypeIcon
            key={k}
            kind={k}
            className="-mx-1 h-[38px] w-[30px] drop-shadow-[0_2px_3px_rgba(16,24,40,0.1)]"
            style={{ transform: STACK_TILT[kinds.length === 1 ? 1 : kinds.length === 2 ? i * 2 : i], zIndex: i === 1 ? 1 : 0 }}
          />
        ))}
      </span>
      <span className="text-[15px] font-medium text-[var(--fk-tx)]">{drag ? "Drop it here" : "Choose a file"}</span>
      <span className="text-[13px] text-[var(--fk-tx3)]">{typeLine}</span>
      {reading && (
        <span
          role="progressbar"
          aria-label="Reading the file"
          className="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden bg-[var(--fk-or-tint2)]"
        >
          <span className="block h-full w-2/5 animate-pulse rounded-full bg-[var(--fk-or)] motion-reduce:animate-none" />
        </span>
      )}
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={accept}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? `${id}-error` : undefined}
        aria-busy={reading || undefined}
        onChange={(e) => void take(e.target.files?.[0])}
        className="sr-only"
      />
    </label>
  );
}
