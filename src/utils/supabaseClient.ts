import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn("Missing Supabase credentials in environment variables.");
}

/**
 * Transparent fetch wrapper that retries failed network requests (like Safari's stale TCP connection drops
 * or temporary network lapses) with exponential backoff. It also forces 'no-cache' for GET queries to
 * bypass known WebKit CORS preflight caching bugs.
 */
const customFetch = async (
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response> => {
  const retries = 3;
  const delayMs = 500;
  let lastError: any = null;

  for (let i = 0; i <= retries; i++) {
    try {
      const requestInit = { ...init };
      // Force no-cache for GET requests to resolve iOS Safari CORS preflight issues on cached resources
      if (requestInit.method === 'GET' || !requestInit.method) {
        requestInit.cache = 'no-cache';
      }
      
      const response = await globalThis.fetch(input, requestInit);
      return response;
    } catch (err: any) {
      lastError = err;
      
      const errMessage = String(err?.message || '').toLowerCase();
      const isNetworkError = 
        err?.name === 'TypeError' ||
        errMessage.includes('load failed') ||
        errMessage.includes('failed to fetch') ||
        errMessage.includes('network connection lost') ||
        errMessage.includes('network request failed');
        
      if (!isNetworkError) {
        throw err;
      }
    }
    
    if (i < retries) {
      // Backoff: 500ms, 1000ms, 2000ms
      await new Promise((resolve) => setTimeout(resolve, delayMs * Math.pow(2, i)));
    }
  }

  throw lastError || new TypeError('Failed to fetch');
};

export const supabase = createClient(supabaseUrl || '', supabaseAnonKey || '', {
  global: {
    fetch: customFetch
  }
});
