import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { SUPABASE_URL, SUPABASE_KEY } from "./public-config";
export { SUPABASE_URL, SUPABASE_KEY } from "./public-config";

let client: SupabaseClient | null = null;
export function supabase() {
  if (!client) client = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: "mmun-admin" } });
  return client;
}

export type FnResult<T = Record<string, unknown>> = ({ ok: true } & T) | { ok: false; error: string; code?: string };

/** Calls an edge function and always resolves to { ok, ... } — never throws. */
export async function callFn<T = Record<string, unknown>>(name: string, body: unknown, opts: { auth?: boolean } = {}): Promise<FnResult<T>> {
  try {
    const headers: Record<string, string> = { apikey: SUPABASE_KEY };
    let payload: BodyInit;
    if (body instanceof FormData) payload = body;
    else { headers["Content-Type"] = "application/json"; payload = JSON.stringify(body); }
    if (opts.auth) {
      const { data } = await supabase().auth.getSession();
      if (data.session) headers.Authorization = `Bearer ${data.session.access_token}`;
    }
    const res = await fetch(`${SUPABASE_URL}/functions/v1/${name}`, { method: "POST", headers, body: payload });
    const j = await res.json().catch(() => null);
    if (!j) return { ok: false, error: `Server error (${res.status}).` };
    return j as FnResult<T>;
  } catch {
    return { ok: false, error: "Can't reach the server. Check your connection and try again." };
  }
}

export const publicFile = (path: string) => ((path.startsWith("https://") || path.startsWith("data:image/jpeg;base64,")) ? path : `${SUPABASE_URL}/storage/v1/object/public/site/${path}`);
