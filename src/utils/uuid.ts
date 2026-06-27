/**
 * Generates a random UUID (v4) conforming to RFC 4122.
 * Uses browser's native crypto.randomUUID if available.
 * Cascades to crypto.getRandomValues if randomUUID is not available (older browsers, custom contexts).
 * Falls back to Math.random generator if Web Crypto APIs are completely absent or blocked (e.g. non-secure HTTP contexts).
 */
export const generateUUID = (): string => {
  if (typeof crypto !== 'undefined') {
    if (typeof crypto.randomUUID === 'function') {
      try {
        return crypto.randomUUID();
      } catch (e) {
        // Fall through
      }
    }
    if (typeof crypto.getRandomValues === 'function') {
      try {
        const arr = new Uint8Array(16);
        crypto.getRandomValues(arr);
        
        // Set version (4) and variant (rfc4122) bits
        arr[6] = (arr[6] & 0x0f) | 0x40; // version 4
        arr[8] = (arr[8] & 0x3f) | 0x80; // variant 10xxxxxx
        
        const hex: string[] = [];
        for (let i = 0; i < 16; i++) {
          const s = arr[i].toString(16);
          hex.push(s.length === 1 ? '0' + s : s);
        }
        
        return [
          hex.slice(0, 4).join(''),
          hex.slice(4, 6).join(''),
          hex.slice(6, 8).join(''),
          hex.slice(8, 10).join(''),
          hex.slice(10, 16).join('')
        ].join('-');
      } catch (e) {
        // Fall through
      }
    }
  }

  // Fallback for non-secure contexts / older browsers (Math.random)
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};
