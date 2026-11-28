import "server-only";
import { extractLinks, extractText, getDocumentProxy } from "unpdf";

export interface PdfExtractionOptions {
  layout?: boolean;
  firstPage?: number;
  lastPage?: number;
  timeoutMs?: number;
  // Controls whether link annotations are parsed and appended to extracted text
  extractLinks?: boolean;
}

function toBuffer(input: Buffer | Uint8Array | ArrayBuffer): Buffer {
  if (Buffer.isBuffer(input)) {
    return input;
  }
  if (input instanceof Uint8Array) {
    return Buffer.from(input.buffer, input.byteOffset, input.byteLength);
  }
  if (input instanceof ArrayBuffer) {
    return Buffer.from(input);
  }
  throw new Error("Invalid PDF input: expected Buffer, Uint8Array, or ArrayBuffer");
}

// PDF.js rejects Node Buffer instances in some paths, so wrap as a plain Uint8Array view
function toPlainUint8Array(buffer: Buffer): Uint8Array {
  return new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
}

// Checks if the buffer contains a PDF header signature (%PDF-)
export function isPdfBuffer(input: Buffer | Uint8Array | ArrayBuffer): boolean {
  let buf: Buffer;
  try {
    buf = toBuffer(input);
  } catch {
    return false;
  }

  if (buf.length < 5) return false;
  const header = buf.subarray(0, Math.min(buf.length, 1024)).toString("latin1");
  return header.includes("%PDF-");
}

// Parses a PDF string token starting at startIdx, supporting literal parentheses or hex format
function parsePdfString(str: string, startIdx: number): string | null {
  if (str[startIdx] === "(") {
    let depth = 1;
    let idx = startIdx + 1;
    let res = "";
    while (idx < str.length && depth > 0) {
      if (str[idx] === "\\") {
        idx++;
        if (idx < str.length) {
          const c = str[idx];
          if (c === "n") res += "\n";
          else if (c === "r") res += "\r";
          else if (c === "t") res += "\t";
          else if (c === "b") res += "\b";
          else if (c === "f") res += "\f";
          else res += c;
        }
      } else if (str[idx] === "(") {
        depth++;
        res += "(";
      } else if (str[idx] === ")") {
        depth--;
        if (depth > 0) res += ")";
      } else {
        res += str[idx];
      }
      idx++;
    }
    return res;
  }
  if (str[startIdx] === "<") {
    let idx = startIdx + 1;
    let hex = "";
    while (idx < str.length && str[idx] !== ">") {
      hex += str[idx];
      idx++;
    }
    hex = hex.replace(/\s+/g, "");
    if (hex.length % 2 !== 0) hex += "0";
    try {
      return Buffer.from(hex, "hex").toString("utf-8");
    } catch {
      return null;
    }
  }
  return null;
}

// Scans binary PDF buffer for link action annotation URIs (/Subtype /Link /A << ... /URI ... >>)
export function extractPdfHyperlinks(input: Buffer | Uint8Array | ArrayBuffer): string[] {
  let buffer: Buffer;
  try {
    buffer = toBuffer(input);
  } catch {
    return [];
  }

  const content = buffer.toString("latin1");
  const links = new Set<string>();
  const uriRegex = /\/URI\s*([(<])/g;
  let match: RegExpExecArray | null;

  while ((match = uriRegex.exec(content)) !== null) {
    const rawVal = parsePdfString(content, match.index + match[0].length - 1);
    if (!rawVal) continue;
    const clean = rawVal.replace(/\0/g, "").trim();
    if (/^(https?:\/\/|mailto:|tel:|wa\.me|www\.)/i.test(clean)) {
      links.add(clean);
    }
  }

  return Array.from(links);
}

// Appends detected PDF hyperlinks to the extracted text
function appendHyperlinks(text: string, links: string[]): string {
  if (links.length === 0) return text;
  return `${text}\n\n--- Document Hyperlinks ---\n${links.map((l) => `- ${l}`).join("\n")}`;
}

// Collapses horizontal whitespace while preserving line breaks
function normalizeExtractedPages(pages: string[]): string {
  return pages
    .join("\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// Pure-JS serverless PDF text extractor backed by unpdf (no native binaries, no silent fallbacks)
export async function extractTextFromPdf(
  input: Buffer | Uint8Array | ArrayBuffer,
  options?: PdfExtractionOptions
): Promise<string> {
  const buffer = toBuffer(input);

  if (buffer.length === 0) {
    throw new Error("Cannot extract text from empty buffer");
  }

  if (!isPdfBuffer(buffer)) {
    throw new Error("Invalid PDF input: missing %PDF- header signature");
  }

  const timeoutMs = options?.timeoutMs ?? 15000;

  const extractPromise = (async () => {
    const pdf = await getDocumentProxy(toPlainUint8Array(buffer));
    try {
      const { text: pages } = await extractText(pdf, { mergePages: false });

      const startIndex = options?.firstPage && options.firstPage > 0 ? options.firstPage - 1 : 0;
      const endIndex = options?.lastPage && options.lastPage > 0 ? options.lastPage : pages.length;
      const selectedPages = pages.slice(startIndex, endIndex);

      const normalizedText = normalizeExtractedPages(selectedPages);
      if (!normalizedText) {
        return "";
      }

      if (options?.extractLinks === false) {
        return normalizedText;
      }

      const detectedLinks = new Set<string>(extractPdfHyperlinks(buffer));
      const { links: pageLinks } = await extractLinks(pdf);
      for (const linksOnPage of pageLinks) {
        for (const link of linksOnPage) {
          const clean = link.trim();
          if (clean && /^(https?:\/\/|mailto:|tel:|wa\.me|www\.)/i.test(clean)) {
            detectedLinks.add(clean);
          }
        }
      }

      return appendHyperlinks(normalizedText, Array.from(detectedLinks));
    } finally {
      await pdf.loadingTask.destroy();
    }
  })();

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`PDF text extraction timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });

  try {
    return await Promise.race([extractPromise, timeoutPromise]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}
