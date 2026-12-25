export let lastPdfExtractError: string | null = null;

export async function extractPdfText(
  pdfBytes: Uint8Array,
  password?: string
): Promise<string> {
  lastPdfExtractError = null;
  try {
    if (!(globalThis as Record<string, unknown>).pdfjsWorker) {
      // @ts-expect-error Deno npm specifier
      (globalThis as Record<string, unknown>).pdfjsWorker = await import(/* @vite-ignore */ 'npm:pdfjs-dist@4.10.38/legacy/build/pdf.worker.mjs');
    }
    // deno-lint-ignore no-explicit-any
    // @ts-expect-error Deno npm specifier
    const pdfjsLib: any = await import(/* @vite-ignore */ 'npm:pdfjs-dist@4.10.38/legacy/build/pdf.mjs');
    const loadingTask = pdfjsLib.getDocument({
      data: pdfBytes.slice(0),
      password: password || undefined,
      verbosity: 0,
      useSystemFonts: true,
      disableFontFace: true,
      isEvalSupported: false,
    });
    const pdf = await loadingTask.promise;
    const pagesToRead = Math.min(pdf.numPages || 1, 3);
    const chunks: string[] = [];
    for (let i = 1; i <= pagesToRead; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      // deno-lint-ignore no-explicit-any
      const pageText = (content.items || [])
        // deno-lint-ignore no-explicit-any
        .map((item: any) => (typeof item?.str === 'string' ? item.str : ''))
        .filter(Boolean)
        .join(' ');
      if (pageText) chunks.push(pageText);
    }
    return chunks.join('\n');
  } catch (err) {
    lastPdfExtractError = (err as Error)?.message || String(err);
    console.warn('Statement PDF text extraction skipped:', lastPdfExtractError);
    return '';
  }
}
