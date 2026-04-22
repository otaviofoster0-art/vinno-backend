// api/ai/search.js
// Rota: POST /api/ai/search
// Recebe: { query: "nome do vinho" }
// Retorna: { suggestions: [...] }
//
// A chave da API Claude fica AQUI no servidor — nunca no app.

import Anthropic from '@anthropic-ai/sdk'
import { cors } from '../../lib/cors.js'
import { rateLimit, getIP } from '../../lib/rateLimit.js'

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY, // configurada na Vercel
})

export default async function handler(req, res) {
  // Lidar com CORS
  if (cors(req, res)) return

  // Rate limit: 30 buscas por minuto por IP
  const rl = rateLimit(getIP(req) + req.url, 30)
  if (!rl.ok) return res.status(429).json({ error: `Muitas requisições. Tente em ${rl.retryAfter}s.` })

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido' })
  }

  const { query } = req.body

  if (!query || query.trim().length < 2) {
    return res.status(400).json({ error: 'Query muito curta' })
  }

  // Sanitizar input — remover caracteres perigosos
  const safeQuery = query.trim().slice(0, 100).replace(/[<>]/g, '')

  try {
    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 800,
      messages: [
        {
          role: 'user',
          content: `Sommelier especialista em vinhos populares no Brasil. Usuário digitou: "${safeQuery}".

Retorne SOMENTE JSON válido, sem markdown:
{
  "suggestions": [
    {
      "name": "Nome completo do vinho",
      "producer": "Nome do produtor",
      "country": "País de origem",
      "region": "Região produtora",
      "grape": "Uva(s) principal(is)",
      "vintage": "Safra se conhecida ou vazio",
      "priceRange": "Faixa de preço em R$",
      "type": "Tinto/Branco/Rosé/Espumante",
      "description": "2 frases sobre o perfil sensorial",
      "harmonization": "3 harmonizações separadas por vírgula"
    }
  ]
}

Retorne até 4 vinhos reais, priorizando os mais consumidos no Brasil. Sem markdown, sem explicações.`
        }
      ]
    })

    const text = message.content
      .filter(b => b.type === 'text')
      .map(b => b.text)
      .join('')

    // Parse seguro do JSON
    let result
    try {
      result = JSON.parse(text.replace(/```json|```/g, '').trim())
    } catch {
      return res.status(500).json({ error: 'Falha ao interpretar resposta da IA' })
    }

    return res.status(200).json(result)

  } catch (error) {
    console.error('Erro Claude API:', error.message)
    return res.status(500).json({ error: 'Serviço de IA indisponível' })
  }
}
