/** Use explicit environment-specific public credentials; never fall back to production. */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error("Supabase environment is not configured.");
export const SUPABASE_URL = url;
export const SUPABASE_KEY = key;
