// lib/rateLimit.js
// Rate limiting simples em memória (funciona para Vercel serverless)
// Para produção com alto volume, trocar pelo Upstash Redis

const store = new Map()

/**
 * Verifica se o IP excedeu o limite de requisições
 * @param {string} key  — identificador (ex: ip + rota)
 * @param {number} max  — máximo de requisições no intervalo
 * @param {number} windowMs — janela de tempo em ms (padrão: 1 minuto)
 */
export function rateLimit(key, max = 20, windowMs = 60_000) {
  const now = Date.now()

  if (!store.has(key)) {
    store.set(key, { count: 1, resetAt: now + windowMs })
    return { ok: true, remaining: max - 1 }
  }

  const entry = store.get(key)

  // Janela expirou — resetar
  if (now > entry.resetAt) {
    store.set(key, { count: 1, resetAt: now + windowMs })
    return { ok: true, remaining: max - 1 }
  }

  // Dentro da janela
  entry.count++
  if (entry.count > max) {
    return { ok: false, remaining: 0, retryAfter: Math.ceil((entry.resetAt - now) / 1000) }
  }

  return { ok: true, remaining: max - entry.count }
}

/**
 * Extrai o IP real da requisição (Vercel passa via headers)
 */
export function getIP(req) {
  return (
    req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
    req.headers['x-real-ip'] ||
    req.socket?.remoteAddress ||
    'unknown'
  )
}
