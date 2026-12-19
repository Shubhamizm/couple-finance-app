export const RECEIPT_ACCEPT = 'image/*,application/pdf,.pdf';
export const MAX_RECEIPT_BYTES = 10 * 1024 * 1024;

/** Detects whether a receipt URL or data URI represents a PDF document. */
export function isPdfReceipt(receiptUrl?: string | null): boolean {
  if (!receiptUrl) return false;
  const trimmed = receiptUrl.trim().toLowerCase();
  if (trimmed.startsWith('data:application/pdf')) return true;
  const pathWithoutQuery = trimmed.split('#')[0].split('?')[0];
  return pathWithoutQuery.endsWith('.pdf');
}

/** Validates an image/PDF receipt file (type + 10 MB cap) and reads it as a data URL. */
export function readReceiptFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const isImage = file.type.startsWith('image/');
    if (!isPdf && !isImage) {
      reject(new Error('Please select an image or PDF file.'));
      return;
    }
    if (file.size > MAX_RECEIPT_BYTES) {
      reject(new Error('Receipt file must be 10 MB or smaller.'));
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}
