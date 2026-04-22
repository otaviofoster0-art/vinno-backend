// api/posts/index.js
// GET  /api/posts  → listar feed (todos os posts, paginado)
// POST /api/posts  → publicar novo post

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

  // ── GET — listar feed ──
  if (req.method === 'GET') {
    const page  = parseInt(req.query.page  || '0')
    const limit = parseInt(req.query.limit || '20')

    const { data, error } = await supabase
      .from('posts')
      .select(`
        *,
        profiles:user_id ( id, display_name, username, avatar_url, is_vip ),
        comments ( id, text, created_at, profiles:user_id ( display_name, avatar_url ) ),
        likes ( user_id )
      `)
      .order('created_at', { ascending: false })
      .range(page * limit, (page + 1) * limit - 1)

    if (error) return res.status(500).json({ error: error.message })

    // Identificar se o usuário autenticado curtiu cada post
    const token = req.headers.authorization?.replace('Bearer ', '')
    let userId = null
    if (token) {
      const { data: { user } } = await supabase.auth.getUser(token)
      userId = user?.id
    }

    const posts = data.map(p => ({
      ...p,
      liked:       userId ? p.likes.some(l => l.user_id === userId) : false,
      likes_count: p.likes.length,
      likes:       undefined, // não expor lista de IDs
    }))

    return res.status(200).json(posts)
  }

  // ── POST — publicar ──
  if (req.method === 'POST') {
    const user = await getUser(req)
    if (!user) return res.status(401).json({ error: 'Não autenticado' })

    const { type, vinhedoType, text, photoUrl, wine } = req.body

    if (!text?.trim() && !photoUrl) {
      return res.status(400).json({ error: 'Post precisa de texto ou foto' })
    }
    if (!type) return res.status(400).json({ error: 'Tipo obrigatório' })

    const { data, error } = await supabase
      .from('posts')
      .insert({
        user_id:      user.id,
        type:         type,
        vinhedo_type: vinhedoType || null,
        text:         text?.trim().slice(0, 500) || '',
        photo_url:    photoUrl || null,
        wine_name:    wine?.name   || null,
        wine_country: wine?.country || null,
        wine_stars:   wine?.stars   || null,
      })
      .select(`
        *,
        profiles:user_id ( id, display_name, username, avatar_url, is_vip )
      `)
      .single()

    if (error) return res.status(500).json({ error: error.message })
    return res.status(201).json(data)
  }

  return res.status(405).json({ error: 'Método não permitido' })
}
