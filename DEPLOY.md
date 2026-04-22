# Vinno Backend — Guia de Deploy
## Do zero ao ar em ~30 minutos

---

## Pré-requisitos (instalar uma vez)

1. **Node.js** — https://nodejs.org (baixar a versão LTS)
2. **Git** — https://git-scm.com
3. Conta gratuita na **Vercel** — https://vercel.com
4. Conta gratuita no **Supabase** — https://supabase.com

---

## PASSO 1 — Configurar o Supabase

### 1.1 Criar o projeto
1. Acesse https://supabase.com → "New Project"
2. Nome: `vinno`
3. Senha do banco: anote em lugar seguro
4. Região: `South America (São Paulo)`
5. Aguardar ~2 minutos para criar

### 1.2 Criar as tabelas
1. No painel do Supabase → **SQL Editor** → **New query**
2. Cole todo o conteúdo do arquivo `supabase/schema.sql`
3. Clique em **Run** (botão verde)
4. Deve aparecer "Success" para cada comando

### 1.3 Ativar autenticação por e-mail
1. Supabase → **Authentication** → **Providers**
2. **Email** já vem ativado — deixar assim por enquanto
3. Opcional: ativar Google OAuth depois

### 1.4 Pegar as chaves
1. Supabase → **Settings** → **API**
2. Copiar:
   - `Project URL` → vai para `SUPABASE_URL`
   - `service_role` (secret) → vai para `SUPABASE_SERVICE_KEY`
   - `anon` (public) → vai para `NEXT_PUBLIC_SUPABASE_ANON_KEY`

---

## PASSO 2 — Pegar a chave da API Claude

1. Acesse https://console.anthropic.com
2. **API Keys** → **Create Key**
3. Nome: `vinno-backend`
4. Copiar a chave (começa com `sk-ant-`) → vai para `ANTHROPIC_API_KEY`

> ⚠️ Esta chave substitui a que estava exposta no protótipo HTML.
> Depois do deploy, remova a chave do HTML.

---

## PASSO 3 — Subir o backend na Vercel

### 3.1 Instalar a CLI da Vercel
```bash
npm install -g vercel
```

### 3.2 Fazer login
```bash
vercel login
```
(abre o browser para autenticar)

### 3.3 Entrar na pasta do projeto
```bash
cd vinno-backend
npm install
```

### 3.4 Fazer o primeiro deploy
```bash
vercel
```
Responder as perguntas:
- "Set up and deploy?" → **Y**
- "Which scope?" → sua conta
- "Link to existing project?" → **N**
- "Project name?" → **vinno-backend**
- "In which directory is your code?" → **.** (ponto)
- "Override settings?" → **N**

### 3.5 Configurar as variáveis de ambiente
```bash
vercel env add ANTHROPIC_API_KEY
# cole a chave quando pedir, selecione todos os ambientes (Production, Preview, Development)

vercel env add SUPABASE_URL
vercel env add SUPABASE_SERVICE_KEY
```

### 3.6 Deploy final com as variáveis
```bash
vercel --prod
```

A URL do seu backend será algo como:
`https://vinno-backend.vercel.app`

---

## PASSO 4 — Testar se funcionou

Abra o terminal e teste a rota de busca:

```bash
curl -X POST https://vinno-backend.vercel.app/api/ai/search \
  -H "Content-Type: application/json" \
  -d '{"query": "Malbec"}'
```

Deve retornar um JSON com sugestões de vinhos.

---

## PASSO 5 — Atualizar o protótipo HTML

Agora que o backend está no ar, o protótipo precisa chamar
suas rotas em vez da API Claude diretamente.

No `vinno.html`, substitua a URL nas chamadas de IA:

```javascript
// ANTES (chave exposta — REMOVER)
const res = await fetch('https://api.anthropic.com/v1/messages', {
  headers: { 'x-api-key': 'sk-ant-...' },
  ...
})

// DEPOIS (backend seguro)
const res = await fetch('https://vinno-backend.vercel.app/api/ai/search', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ query: q })
})
```

---

## Estrutura de rotas disponíveis

| Método | Rota                    | Função                          |
|--------|-------------------------|---------------------------------|
| POST   | /api/ai/search          | Busca vinho por nome (IA)       |
| POST   | /api/ai/describe        | Gera descrição sensorial (IA)   |
| POST   | /api/wines/save         | Salva vinho degustado           |
| GET    | /api/wines/list         | Lista vinhos do usuário         |
| GET    | /api/auth/me            | Dados do usuário autenticado    |

---

## Custos estimados (fase inicial)

| Serviço   | Plano grátis inclui                  | Quando pagar      |
|-----------|--------------------------------------|-------------------|
| Vercel    | 100GB/mês, funções ilimitadas        | >100GB ou equipes |
| Supabase  | 500MB banco, 1GB storage, 50k users  | >500MB ou escala  |
| Anthropic | Pay-per-use (~R$0,01 por busca)      | Desde o 1º uso    |

Para os primeiros 1.000 usuários, o custo mensal estimado é **< R$50**.
