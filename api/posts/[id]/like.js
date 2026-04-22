// api/posts/[id]/like.js
// POST   /api/posts/:id/like  → curtir
// DELETE /api/posts/:id/like  → descurtir

import { supabase } from '../../../lib/supabase.js'
import { cors }      from '../../../lib/cors.js'

export default async function handler(req, res) {
  if (cors(req, res)) return

  const token = req.headers.authorization?.replace('Bearer ', '')
  if (!token) return res.status(401).json({ error: 'Não autenticado' })

  const { data: { user } } = await supabase.auth.getUser(token)
  if (!user) return res.status(401).json({ error: 'Token inválido' })

  // O ID do post vem da URL: /api/posts/[id]/like
  const postId = req.query.id
  if (!postId) return res.status(400).json({ error: 'ID do post obrigatório' })

  // ── POST — curtir ──
  if (req.method === 'POST') {
    const { error } = await supabase
      .from('likes')
      .insert({ post_id: postId, user_id: user.id })

    // Ignorar erro de duplicata (já curtiu)
    if (error && !error.message.includes('duplicate')) {
      return res.status(500).json({ error: error.message })
    }

    // Buscar novo total
    const { count } = await supabase
      .from('likes')
      .select('*', { count: 'exact', head: true })
      .eq('post_id', postId)

    return res.status(200).json({ liked: true, likes_count: count })
  }

  // ── DELETE — descurtir ──
  if (req.method === 'DELETE') {
    await supabase
      .from('likes')
      .delete()
      .eq('post_id', postId)
      .eq('user_id', user.id)

    const { count } = await supabase
      .from('likes')
      .select('*', { count: 'exact', head: true })
      .eq('post_id', postId)

    return res.status(200).json({ liked: false, likes_count: count })
  }

  return res.status(405).json({ error: 'Método não permitido' })
}
