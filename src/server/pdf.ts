import { extractText } from 'unpdf';

export class PdfExtractionError extends Error {
  statusCode = 400;
}

export interface ExtractedPdfContent {
  text: string;
  totalPages: number;
  hasExtractableText: boolean;
}

export function isPdfBuffer(buf: Buffer): boolean {
  if (!buf || buf.length < 5) return false;
  return buf.subarray(0, 5).toString('ascii') === '%PDF-';
}

export function cleanExtractedText(raw: string): string {
  if (!raw) return '';

  // Remove null bytes, invalid lone surrogates, and non-printable ASCII control chars (keep \n, \r, \t)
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

export async function extractAndCleanPdfText(pdfBuffer: Buffer): Promise<ExtractedPdfContent> {
  if (!isPdfBuffer(pdfBuffer)) {
    throw new PdfExtractionError('Invalid file format. Please upload a valid PDF document.');
  }

  try {
    const result = await extractText(new Uint8Array(pdfBuffer), { mergePages: true });
    const rawText = typeof result.text === 'string' ? result.text : '';
    const text = cleanExtractedText(rawText);
    const totalPages = Number(result.totalPages) || 1;
    return {
      text,
      totalPages,
      hasExtractableText: text.length >= 25,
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
