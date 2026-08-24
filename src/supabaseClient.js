import { createClient } from '@supabase/supabase-js';

// Chave "publishable/anon" — projetada para ficar exposta no client.
// A segurança real vem das políticas de RLS (ver supabase/schema.sql).
const SUPABASE_URL = 'https://amannxpxoejmplepdkae.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_yHyznwd7nNGjNbwojqTiOg_OfRoUGhE';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
