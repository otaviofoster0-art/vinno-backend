// api/wines/cellar.js
// POST   /api/wines/cellar  → adicionar vinho à adega
// PATCH  /api/wines/cellar  → atualizar qty, preço, etc.
// DELETE /api/wines/cellar  → remover vinho da adega

import { supabase } from '../../lib/supabase.js'
import { cors }      from '../../lib/cors.js'

async function getUser(req) {
  const token = req.headers.authorization?.replace('Bearer ', '')
  if (!token) return null
  const { data: { user } } = await supabase.auth.getUser(token)
  return user || null
}

export default async function handler(req, res) {
  if (cors(req, res)) return

  const user = await getUser(req)
  if (!user) return res.status(401).json({ error: 'Não autenticado' })

  // ── POST — adicionar à adega ──
  if (req.method === 'POST') {
    const { wine } = req.body
    if (!wine?.name) return res.status(400).json({ error: 'Nome obrigatório' })

    // Se já existe com mesmo nome, incrementar qty
    const { data: existing } = await supabase
      .from('cellar_wines')
      .select('id, qty')
      .eq('user_id', user.id)
      .ilike('name', wine.name.trim())
      .single()

    if (existing) {
      const { data, error } = await supabase
        .from('cellar_wines')
        .update({ qty: existing.qty + (wine.qty || 1), updated_at: new Date() })
        .eq('id', existing.id)
        .select()
        .single()
      if (error) return res.status(500).json({ error: error.message })
      return res.status(200).json(data)
    }

    const { data, error } = await supabase
      .from('cellar_wines')
      .insert({
        user_id:       user.id,
        name:          wine.name.trim().slice(0, 200),
        country:       wine.country || null,
        region:        wine.region  || null,
        grape:         wine.grape   || null,
        vintage:       wine.vintage ? parseInt(wine.vintage) : null,
        qty:           wine.qty || 1,
        price:         wine.price || null,
        store:         wine.store?.slice(0, 200) || null,
        harmonization: wine.harmonization || null,
        ai_desc:       wine.aiDesc || null,
        badges:        wine.badges || [],
        price_history: wine.price
          ? [{ date: new Date().toISOString(), price: wine.price }]
          : [],
      })
      .select()
      .single()

    if (error) return res.status(500).json({ error: error.message })
    return res.status(201).json(data)
  }

  // ── PATCH — atualizar ──
  if (req.method === 'PATCH') {
    const { id, updates } = req.body
    if (!id) return res.status(400).json({ error: 'ID obrigatório' })

    // Verificar se pertence ao usuário
    const { data: existing } = await supabase
      .from('cellar_wines')
      .select('id, price, price_history')
      .eq('id', id)
      .eq('user_id', user.id)
      .single()

    if (!existing) return res.status(404).json({ error: 'Vinho não encontrado' })

    // Se o preço mudou, registrar no histórico
    let priceHistory = existing.price_history || []
    if (updates.price && updates.price !== existing.price) {
      priceHistory = [...priceHistory, { date: new Date().toISOString(), price: updates.price }]
    }

    const { data, error } = await supabase
      .from('cellar_wines')
      .update({ ...updates, price_history: priceHistory, updated_at: new Date() })
      .eq('id', id)
      .select()
      .single()

    if (error) return res.status(500).json({ error: error.message })
    return res.status(200).json(data)
  }

  // ── DELETE ──
  if (req.method === 'DELETE') {
    const { id, table } = req.body
    if (!id) return res.status(400).json({ error: 'ID obrigatório' })

    const t = table === 'cellar' ? 'cellar_wines' : 'tasted_wines'

    const { error } = await supabase
      .from(t)
      .delete()
      .eq('id', id)
      .eq('user_id', user.id)

    if (error) return res.status(500).json({ error: error.message })
    return res.status(200).json({ deleted: true })
  }

  return res.status(405).json({ error: 'Método não permitido' })
}
