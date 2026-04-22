// api/waitlist.js
// POST /api/waitlist
// Recebe: { email }
// Salva no Supabase e retorna { ok: true, count }

import { supabase } from '../lib/supabase.js'
import { cors }      from '../lib/cors.js'

export default async function handler(req, res) {
  if (cors(req, res)) return
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido' })

  const { email } = req.body

  // Validação básica de e-mail
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'E-mail inválido' })
  }

  const safeEmail = email.trim().toLowerCase().slice(0, 254)

  // Verificar se já existe
  const { data: existing } = await supabase
    .from('waitlist')
    .select('id')
    .eq('email', safeEmail)
    .single()

  if (existing) {
    // Já cadastrado — retornar sucesso silencioso (não revelar que e-mail existe)
    const { count } = await supabase
      .from('waitlist')
      .select('*', { count: 'exact', head: true })
    return res.status(200).json({ ok: true, count })
  }

  // Inserir novo
  const { error } = await supabase
    .from('waitlist')
    .insert({ email: safeEmail, source: req.headers.referer || 'direct' })

  if (error) {
    console.error('Waitlist error:', error.message)
    return res.status(500).json({ error: 'Erro ao salvar e-mail' })
  }

  // Total de inscritos
  const { count } = await supabase
    .from('waitlist')
    .select('*', { count: 'exact', head: true })

  return res.status(201).json({ ok: true, count })
}
