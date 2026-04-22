// api/wines/list.js
// Rota: GET /api/wines/list?type=tasted|cellar
// Retorna todos os vinhos do usuário autenticado

import { supabase } from '../../lib/supabase.js'
import { cors } from '../../lib/cors.js'

export default async function handler(req, res) {
  if (cors(req, res)) return

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método não permitido' })
  }

  const authHeader = req.headers.authorization
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Não autenticado' })
  }

  const token = authHeader.replace('Bearer ', '')
  const { data: { user }, error: authError } = await supabase.auth.getUser(token)
  if (authError || !user) {
    return res.status(401).json({ error: 'Token inválido' })
  }

  const type = req.query.type || 'tasted'
  const table = type === 'cellar' ? 'cellar_wines' : 'tasted_wines'

  const { data, error } = await supabase
    .from(table)
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Supabase error:', error.message)
    return res.status(500).json({ error: 'Erro ao buscar vinhos' })
  }

  return res.status(200).json(data)
}
