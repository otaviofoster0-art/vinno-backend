// Helper para responder requisições OPTIONS (preflight do browser)
// e adicionar headers CORS em todas as respostas

export function cors(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')

  // Preflight — browser manda OPTIONS antes do POST real
  if (req.method === 'OPTIONS') {
    res.status(200).end()
    return true // sinaliza que já respondeu
  }
  return false
}
