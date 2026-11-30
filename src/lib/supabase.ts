import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

// Read before createClient: the client strips the token hash from the URL while initializing.
export const openedFromRecoveryLink = window.location.hash.includes('type=recovery');

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
