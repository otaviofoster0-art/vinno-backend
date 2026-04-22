// api/ai/harmonize.js
// POST /api/ai/harmonize
// Recebe: { dish: "nome do prato", cellar: [...vinhos da adega] }
// Retorna: { matches: [...], guide: "texto sommelière" }

import Anthropic from '@anthropic-ai/sdk'
import { cors }  from '../../lib/cors.js'
import { rateLimit, getIP } from '../../lib/rateLimit.js'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export default async function handler(req, res) {
  if (cors(req, res)) return
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido' })

  const { dish, cellar } = req.body
  if (!dish?.trim()) return res.status(400).json({ error: 'Nome do prato obrigatório' })

  const safeDish = dish.trim().slice(0, 100)

  // Montar lista da adega para o prompt (max 30 vinhos)
  const cellarList = (cellar || []).slice(0, 30).map(w =>
    `- ${w.name}${w.vintage ? ' ' + w.vintage : ''}${w.grape ? ' (' + w.grape + ')' : ''}${w.country ? ' · ' + w.country : ''}`
  ).join('\n')

  const hasCellar = cellarList.length > 0

  try {
    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 600,
      messages: [{
        role: 'user',
        content: `Você é um sommelier especialista em harmonização. O usuário quer harmonizar com: "${safeDish}".

${hasCellar ? `Adega disponível:\n${cellarList}\n\nRetorne SOMENTE JSON válido:
{
  "matches": [
    {
      "name": "Nome exato do vinho da adega acima",
      "reason": "1 frase explicando por que harmoniza",
      "score": 95
    }
  ],
  "guide": "2-3 frases como sommelière explicando a harmonização ideal para esse prato"
}
Inclua até 3 vinhos da adega que melhor combinam. Se nenhum combinar bem, retorne matches vazio.`
: `O usuário não tem adega cadastrada. Retorne SOMENTE JSON válido:
{
  "matches": [],
  "guide": "2-3 frases como sommelière sugerindo o tipo ideal de vinho para harmonizar com esse prato, com exemplos de rótulos conhecidos no Brasil"
}`}

Sem markdown, sem explicações fora do JSON.`
      }]
    })

    const text = message.content.filter(b => b.type === 'text').map(b => b.text).join('')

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
