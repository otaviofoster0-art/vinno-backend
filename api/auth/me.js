// api/auth/me.js
// Rota: GET /api/auth/me
// Retorna dados do usuário autenticado
// O login/cadastro é feito diretamente pelo SDK do Supabase no app (sem passar pelo backend)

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
  const { data: { user }, error } = await supabase.auth.getUser(token)

  if (error || !user) {
    return res.status(401).json({ error: 'Token inválido ou expirado' })
  }

  // Buscar perfil do usuário
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  return res.status(200).json({
    id:    user.id,
    email: user.email,
    ...profile,
  })
}
