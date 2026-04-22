// api/wines/save.js
// Rota: POST /api/wines/save
// Recebe: { userId, wine: { name, country, stars, note, ... } }
// Retorna: { id, ...wine }

import { supabase } from '../../lib/supabase.js'
import { cors } from '../../lib/cors.js'

export default async function handler(req, res) {
  if (cors(req, res)) return

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido' })
  }

  // Verificar autenticação via Supabase Auth
  const authHeader = req.headers.authorization
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Não autenticado' })
  }

  const token = authHeader.replace('Bearer ', '')

  // Validar token e obter usuário
  const { data: { user }, error: authError } = await supabase.auth.getUser(token)
  if (authError || !user) {
    return res.status(401).json({ error: 'Token inválido' })
  }

  const { wine } = req.body
  if (!wine || !wine.name) {
    return res.status(400).json({ error: 'Nome do vinho obrigatório' })
  }

  // Sanitizar e salvar
  const { data, error } = await supabase
    .from('tasted_wines')
    .insert({
      user_id:       user.id,
      name:          wine.name.slice(0, 200),
      country:       wine.country || null,
      region:        wine.region || null,
      grape:         wine.grape || null,
      vintage:       wine.vintage ? parseInt(wine.vintage) : null,
      stars:         wine.stars || null,
      note:          wine.note?.slice(0, 1000) || null,
      location:      wine.location?.slice(0, 200) || null,
      price:         wine.price || null,
      photo_url:     wine.photoUrl || null,
      harmonization: wine.harmonization || null,
      ai_desc:       wine.aiDesc || null,
      source:        wine.source || 'restaurant',
      badges:        wine.badges || [],
    })
    .select()
    .single()

  if (error) {
    console.error('Supabase error:', error.message)
    return res.status(500).json({ error: 'Erro ao salvar vinho' })
  }

  return res.status(201).json(data)
}
