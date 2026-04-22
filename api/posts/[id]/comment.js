// api/posts/[id]/comment.js
// POST /api/posts/:id/comment → adicionar comentário
// GET  /api/posts/:id/comment → listar comentários do post

import { supabase } from '../../../lib/supabase.js'
import { cors }      from '../../../lib/cors.js'

export default async function handler(req, res) {
  if (cors(req, res)) return

  const postId = req.query.id
  if (!postId) return res.status(400).json({ error: 'ID do post obrigatório' })

  // ── GET — listar comentários ──
  if (req.method === 'GET') {
    const { data, error } = await supabase
      .from('comments')
      .select('*, profiles:user_id ( display_name, avatar_url )')
      .eq('post_id', postId)
      .order('created_at', { ascending: true })

    if (error) return res.status(500).json({ error: error.message })
    return res.status(200).json(data)
  }

  // ── POST — comentar ──
  if (req.method === 'POST') {
    const token = req.headers.authorization?.replace('Bearer ', '')
    if (!token) return res.status(401).json({ error: 'Não autenticado' })

    const { data: { user } } = await supabase.auth.getUser(token)
    if (!user) return res.status(401).json({ error: 'Token inválido' })

    const { text } = req.body
    if (!text?.trim()) return res.status(400).json({ error: 'Texto obrigatório' })

    const { data, error } = await supabase
      .from('comments')
      .insert({
        post_id: postId,
        user_id: user.id,
        text:    text.trim().slice(0, 500),
      })
      .select('*, profiles:user_id ( display_name, avatar_url )')
      .single()

    if (error) return res.status(500).json({ error: error.message })
    return res.status(201).json(data)
  }

  return res.status(405).json({ error: 'Método não permitido' })
}
