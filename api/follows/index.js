// api/follows/index.js
// POST   /api/follows  → seguir usuário   { followingId }
// DELETE /api/follows  → deixar de seguir { followingId }
// GET    /api/follows  → listar quem o usuário segue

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

  // ── GET — listar seguindo ──
  if (req.method === 'GET') {
    const { data, error } = await supabase
      .from('follows')
      .select('following_id, profiles:following_id ( id, display_name, username, avatar_url, is_vip )')
      .eq('follower_id', user.id)

    if (error) return res.status(500).json({ error: error.message })
    return res.status(200).json(data.map(f => f.profiles))
  }

  // ── POST — seguir ──
  if (req.method === 'POST') {
    const { followingId } = req.body
    if (!followingId) return res.status(400).json({ error: 'followingId obrigatório' })
    if (followingId === user.id) return res.status(400).json({ error: 'Não pode seguir a si mesmo' })

    const { error } = await supabase
      .from('follows')
      .insert({ follower_id: user.id, following_id: followingId })

    if (error && !error.message.includes('duplicate')) {
      return res.status(500).json({ error: error.message })
    }

    return res.status(200).json({ following: true })
  }

  // ── DELETE — deixar de seguir ──
  if (req.method === 'DELETE') {
    const { followingId } = req.body
    if (!followingId) return res.status(400).json({ error: 'followingId obrigatório' })

    await supabase
      .from('follows')
      .delete()
      .eq('follower_id', user.id)
      .eq('following_id', followingId)

    return res.status(200).json({ following: false })
  }

  return res.status(405).json({ error: 'Método não permitido' })
}
