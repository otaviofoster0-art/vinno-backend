import OpenAI from 'openai'
import { cors } from '../../lib/cors.js'
import { rateLimit, getIP } from '../../lib/rateLimit.js'

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })

export default async function handler(req, res) {
  if (cors(req, res)) return

  const rl = rateLimit(getIP(req) + req.url, 30)
  if (!rl.ok) return res.status(429).json({ error: `Muitas requisições. Tente em ${rl.retryAfter}s.` })

  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido' })

  const action = req.url.split('/').pop().split('?')[0]

  // ── SEARCH ──
  if (action === 'search') {
    const { query } = req.body
    if (!query || query.trim().length < 2) return res.status(400).json({ error: 'Query muito curta' })
    const safeQuery = query.trim().slice(0, 100).replace(/[<>]/g, '')

    try {
      const completion = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        max_tokens: 800,
        messages: [{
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
        }]
      })
      const text = completion.choices[0].message.content
      try {
        return res.status(200).json(JSON.parse(text.replace(/```json|```/g, '').trim()))
      } catch {
        return res.status(500).json({ error: 'Falha ao interpretar resposta da IA' })
      }
    } catch (e) {
      console.error('OpenAI error:', e.message)
      return res.status(500).json({ error: 'Serviço de IA indisponível' })
    }
  }

  // ── DESCRIBE ──
  if (action === 'describe') {
    const { wine, tsheet } = req.body
    if (!wine || !tsheet) return res.status(400).json({ error: 'Dados incompletos' })

    try {
      const completion = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        max_tokens: 300,
        messages: [{
          role: 'user',
          content: `Você é um sommelier especialista. Com base nos atributos de degustação abaixo, escreva uma descrição elegante de 2-3 frases do vinho em português, no estilo de uma ficha técnica profissional. Use vocabulário enológico preciso.

Vinho: ${wine.name || 'desconhecido'} (${wine.country || ''} ${wine.vintage || ''})
Atributos: ${JSON.stringify(tsheet)}

Retorne apenas a descrição, sem prefácio ou explicação.`
        }]
      })
      const description = completion.choices[0].message.content.trim()
      return res.status(200).json({ description })
    } catch (e) {
      console.error('OpenAI error:', e.message)
      return res.status(500).json({ error: 'Serviço de IA indisponível' })
    }
  }

  // ── HARMONIZE ──
  if (action === 'harmonize') {
    const { dish, cellar } = req.body
    if (!dish?.trim()) return res.status(400).json({ error: 'Nome do prato obrigatório' })
    const safeDish = dish.trim().slice(0, 100)
    const cellarList = (cellar || []).slice(0, 30).map(w =>
      `- ${w.name}${w.vintage ? ' ' + w.vintage : ''}${w.grape ? ' (' + w.grape + ')' : ''}${w.country ? ' · ' + w.country : ''}`
    ).join('\n')
    const hasCellar = cellarList.length > 0

    try {
      const completion = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        max_tokens: 600,
        messages: [{
          role: 'user',
          content: `Você é um sommelier especialista em harmonização. O usuário quer harmonizar com: "${safeDish}".

${hasCellar ? `Adega disponível:\n${cellarList}\n\nRetorne SOMENTE JSON válido:
{
  "matches": [
    { "name": "Nome exato do vinho da adega acima", "reason": "1 frase explicando por que harmoniza", "score": 95 }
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
      const text = completion.choices[0].message.content
      try {
        return res.status(200).json(JSON.parse(text.replace(/```json|```/g, '').trim()))
      } catch {
        return res.status(500).json({ error: 'Falha ao interpretar resposta da IA' })
      }
    } catch (e) {
      console.error('OpenAI error:', e.message)
      return res.status(500).json({ error: 'Serviço de IA indisponível' })
    }
  }

  return res.status(404).json({ error: 'Rota não encontrada' })
}
