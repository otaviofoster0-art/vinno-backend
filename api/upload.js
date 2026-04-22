// api/upload.js
// POST /api/upload
// Recebe: multipart/form-data com campo "file" (imagem)
// Retorna: { url: "https://..." }
//
// Supabase Storage cuida do armazenamento — apenas fotos de vinhos e perfil.

import { supabase } from '../lib/supabase.js'
import { cors }      from '../lib/cors.js'

export const config = { api: { bodyParser: false } } // necessário para multipart

export default async function handler(req, res) {
  if (cors(req, res)) return
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido' })

  const token = req.headers.authorization?.replace('Bearer ', '')
  if (!token) return res.status(401).json({ error: 'Não autenticado' })

  const { data: { user } } = await supabase.auth.getUser(token)
  if (!user) return res.status(401).json({ error: 'Token inválido' })

  try {
    // Ler o body como buffer
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const body = Buffer.concat(chunks)

    // Extrair boundary do Content-Type
    const contentType = req.headers['content-type'] || ''
    const boundaryMatch = contentType.match(/boundary=(.+)/)
    if (!boundaryMatch) return res.status(400).json({ error: 'Content-Type inválido' })

    const boundary = boundaryMatch[1]
    const parts = body.toString('binary').split('--' + boundary)

    let fileBuffer = null
    let fileName   = null
    let mimeType   = null

    for (const part of parts) {
      if (part.includes('Content-Disposition') && part.includes('filename')) {
        const nameMatch = part.match(/filename="(.+?)"/)
        const typeMatch = part.match(/Content-Type: (.+?)\r\n/)
        if (nameMatch) fileName = nameMatch[1]
        if (typeMatch) mimeType = typeMatch[1].trim()

        const separator = '\r\n\r\n'
        const dataStart = part.indexOf(separator) + separator.length
        const dataEnd   = part.lastIndexOf('\r\n')
        const rawData   = part.substring(dataStart, dataEnd)
        fileBuffer      = Buffer.from(rawData, 'binary')
        break
      }
    }

    if (!fileBuffer) return res.status(400).json({ error: 'Arquivo não encontrado' })

    // Validar tipo (apenas imagens)
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
    if (!allowed.includes(mimeType)) {
      return res.status(400).json({ error: 'Tipo de arquivo não permitido. Use JPEG, PNG ou WebP.' })
    }

    // Validar tamanho (max 5MB)
    if (fileBuffer.length > 5 * 1024 * 1024) {
      return res.status(400).json({ error: 'Arquivo muito grande. Máximo 5MB.' })
    }

    // Gerar nome único
    const ext      = fileName?.split('.').pop() || 'jpg'
    const filePath = `${user.id}/${Date.now()}.${ext}`

    // Upload para Supabase Storage
    const { error: uploadError } = await supabase.storage
      .from('wine-photos')
      .upload(filePath, fileBuffer, {
        contentType:  mimeType,
        cacheControl: '3600',
        upsert:       false,
      })

    if (uploadError) {
      console.error('Upload error:', uploadError.message)
      return res.status(500).json({ error: 'Erro no upload' })
    }

    // URL pública
    const { data: { publicUrl } } = supabase.storage
      .from('wine-photos')
      .getPublicUrl(filePath)

    return res.status(200).json({ url: publicUrl })

  } catch (err) {
    console.error('Upload handler error:', err.message)
    return res.status(500).json({ error: 'Erro interno no upload' })
  }
}
