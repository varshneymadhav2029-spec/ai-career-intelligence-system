import { extractText } from 'unpdf';

export class PdfExtractionError extends Error {}

export interface ExtractedPdfContent {
  text: string;
  totalPages: number;
  hasExtractableText: boolean;
  base64Data: string;
}

const MAX_PDF_BYTES = 12 * 1024 * 1024;

export function isPdfBytes(bytes: Uint8Array): boolean {
  if (!bytes || bytes.length < 5) return false;
  // %PDF-
  return (
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  );
}

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function cleanExtractedText(raw: string): string {
  if (!raw) return '';

  let cleaned = '';
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    if (code === 0) continue;
    if (code < 0x20 && code !== 0x0a && code !== 0x0d && code !== 0x09) {
      cleaned += ' ';
      continue;
    }
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = i + 1 < raw.length ? raw.charCodeAt(i + 1) : 0;
      if (next >= 0xdc00 && next <= 0xdfff) {
        cleaned += raw[i] + raw[i + 1];
        i++;
      }
      continue;
    }
    if (code >= 0xdc00 && code <= 0xdfff) {
      continue;
    }
    cleaned += raw[i];
  }

  return cleaned
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 45000);
}

export async function extractAndCleanPdfFile(file: File): Promise<ExtractedPdfContent> {
  if (file.size > MAX_PDF_BYTES) {
    throw new PdfExtractionError('PDF file exceeds the 12 MB limit.');
  }

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  if (!isPdfBytes(bytes)) {
    throw new PdfExtractionError('Invalid file format. Please upload a valid PDF document.');
  }

  try {
    // Pass a copy so PDF.js worker ownership does not detach our bytes buffer for base64 encoding
    const result = await extractText(new Uint8Array(bytes), { mergePages: true });
    const rawText = typeof result.text === 'string' ? result.text : '';
    const text = cleanExtractedText(rawText);
    const totalPages = Number(result.totalPages) || 1;
    const hasExtractableText = text.length >= 25;

    return {
      text,
      totalPages,
      hasExtractableText,
      base64Data: hasExtractableText ? '' : uint8ArrayToBase64(bytes),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes('password') || msg.toLowerCase().includes('encrypt')) {
      throw new PdfExtractionError(
        'This PDF appears to be password-protected or encrypted. Please upload an unlocked PDF.',
      );
    }
    throw new PdfExtractionError(
      'Unable to read the uploaded PDF file. Please verify the file is not corrupted and try again.',
    );
  }
}
