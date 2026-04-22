import { createClient } from '@supabase/supabase-js'

// Estas variáveis ficam no painel da Vercel — NUNCA no código
const supabaseUrl = process.env.SUPABASE_URL
const supabaseKey = process.env.SUPABASE_SERVICE_KEY // service key (só no backend)

if (!supabaseUrl || !supabaseKey) {
  throw new Error('Variáveis SUPABASE_URL e SUPABASE_SERVICE_KEY não configuradas')
}

export const supabase = createClient(supabaseUrl, supabaseKey)
