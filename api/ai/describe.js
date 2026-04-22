// api/ai/describe.js
// Rota: POST /api/ai/describe
// Recebe: { wine: { name, country, vintage }, tsheet: { cor, acidez, taninos... } }
// Retorna: { description: "texto profissional" }

import Anthropic from '@anthropic-ai/sdk'
import { cors } from '../../lib/cors.js'
import { rateLimit, getIP } from '../../lib/rateLimit.js'

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
})

export default async function handler(req, res) {
  if (cors(req, res)) return

  // Rate limit: 30 buscas por minuto por IP
  const rl = rateLimit(getIP(req) + req.url, 30)
  if (!rl.ok) return res.status(429).json({ error: `Muitas requisições. Tente em ${rl.retryAfter}s.` })

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido' })
  }

  const { wine, tsheet } = req.body

  if (!wine || !tsheet) {
    return res.status(400).json({ error: 'Dados incompletos' })
  }

  try {
    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 300,
      messages: [
        {
          role: 'user',
          content: `Você é um sommelier especialista. Com base nos atributos de degustação abaixo, escreva uma descrição elegante de 2-3 frases do vinho em português, no estilo de uma ficha técnica profissional. Use vocabulário enológico preciso.

Vinho: ${wine.name || 'desconhecido'} (${wine.country || ''} ${wine.vintage || ''})
Atributos: ${JSON.stringify(tsheet)}

Retorne apenas a descrição, sem prefácio ou explicação.`
        }
      ]
    })

    const description = message.content
      .filter(b => b.type === 'text')
      .map(b => b.text)
      .join('')
      .trim()

    return res.status(200).json({ description })

  } catch (error) {
    console.error('Erro Claude API:', error.message)
    return res.status(500).json({ error: 'Serviço de IA indisponível' })
  }
}
