import { supabase } from '../../lib/supabase.js'
import { cors } from '../../lib/cors.js'

export default async function handler(req, res) {
  if (cors(req, res)) return

  const action = req.url.split('/').pop().split('?')[0]

  // ── ME ──
  if (action === 'me') {
    if (req.method !== 'GET') return res.status(405).json({ error: 'Método não permitido' })

    const token = req.headers.authorization?.replace('Bearer ', '')
    if (!token) return res.status(401).json({ error: 'Não autenticado' })

    const { data: { user }, error } = await supabase.auth.getUser(token)
    if (error || !user) return res.status(401).json({ error: 'Token inválido ou expirado' })

    const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()
    return res.status(200).json({ id: user.id, email: user.email, ...profile })
  }

  // ── PROFILE ──
  if (action === 'profile') {
    if (req.method === 'GET') {
      const { id } = req.query
      if (!id) return res.status(400).json({ error: 'ID obrigatório' })

      const { data: profile, error } = await supabase
        .from('profiles')
        .select('id, display_name, username, bio, avatar_url, is_vip, created_at')
        .eq('id', id).single()

      if (error || !profile) return res.status(404).json({ error: 'Usuário não encontrado' })

      const [tasted, cellar, followers, following] = await Promise.all([
        supabase.from('tasted_wines').select('*', { count: 'exact', head: true }).eq('user_id', id),
        supabase.from('cellar_wines').select('*', { count: 'exact', head: true }).eq('user_id', id),
        supabase.from('follows').select('*', { count: 'exact', head: true }).eq('following_id', id),
        supabase.from('follows').select('*', { count: 'exact', head: true }).eq('follower_id', id),
      ])

      const { data: posts } = await supabase
        .from('posts')
        .select('id, type, text, wine_name, wine_stars, likes_count, created_at')
        .eq('user_id', id).order('created_at', { ascending: false }).limit(3)

      return res.status(200).json({
        ...profile,
        stats: {
          tasted: tasted.count || 0,
          cellar: cellar.count || 0,
          followers: followers.count || 0,
          following: following.count || 0,
        },
        recent_posts: posts || [],
      })
    }

    if (req.method === 'PATCH') {
      const token = req.headers.authorization?.replace('Bearer ', '')
      if (!token) return res.status(401).json({ error: 'Não autenticado' })

      const { data: { user } } = await supabase.auth.getUser(token)
      if (!user) return res.status(401).json({ error: 'Token inválido' })

      const { displayName, username, bio } = req.body
      const updates = {}

      if (displayName !== undefined) updates.display_name = displayName.trim().slice(0, 60)
      if (bio !== undefined) updates.bio = bio.trim().slice(0, 200)

      if (username !== undefined) {
        const clean = username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '')
        if (clean.length < 3) return res.status(400).json({ error: 'Username muito curto (mín. 3 caracteres)' })
        const { data: taken } = await supabase.from('profiles').select('id').eq('username', clean).neq('id', user.id).single()
        if (taken) return res.status(409).json({ error: 'Username já em uso' })
        updates.username = clean
      }

      if (!Object.keys(updates).length) return res.status(400).json({ error: 'Nenhum campo para atualizar' })

      const { data, error } = await supabase.from('profiles').update(updates).eq('id', user.id).select().single()
      if (error) return res.status(500).json({ error: error.message })
      return res.status(200).json(data)
    }

    return res.status(405).json({ error: 'Método não permitido' })
  }

  return res.status(404).json({ error: 'Rota não encontrada' })
}
