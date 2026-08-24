# Site Diretiva das Ligas — README

Site público da Dirección General de las Ligas Académicas (UNDP Medicina), com painel admin pra gerenciar eventos, documentos, galeria e mensagens de contato via Supabase.

## Stack

- Vite + JavaScript puro (sem framework), mesmo padrão do painel da turma.
- Supabase: Postgres + Auth (Google) + Storage + RLS.
- `index.html` — site público. `admin.html` — painel de gestão (login).

## O que falta você fazer pra colocar no ar

### 1. Rodar o schema no Supabase

Não consegui rodar a migration daqui (esse projeto Supabase só aceita conexão direta por IPv6, e essa rede não tem rota IPv6). Faça manualmente:

1. Abra o [SQL Editor](https://supabase.com/dashboard/project/amannxpxoejmplepdkae/sql/new) do projeto.
2. Cole todo o conteúdo de `supabase/schema.sql`.
3. Run.

(Se quiser tentar de novo por aqui: `npm run migrate` — só funciona se a rede tiver IPv6, ou se você trocar `PGHOST` no `.env` pelo endpoint do *pooler* do Supabase, que é IPv4.)

### 2. Ativar login com Google

No painel Supabase: **Authentication → Providers → Google** → habilitar, com Client ID/Secret de um OAuth Client do Google Cloud Console (tipo "Web application"). Nas **Authorized redirect URIs** do Google Cloud, adicione a URL de callback que o Supabase mostra na mesma tela.

Em **Authentication → URL Configuration**, adicione a URL onde o site vai rodar (ex: `http://localhost:5173` pra testar local, e depois a URL do Vercel) em **Redirect URLs**.

### 3. Virar admin

Depois de logar pelo menos uma vez no site (botão "Iniciar sesión" no menu, ou na tela de `/admin.html`), rode no SQL Editor:

```sql
update profiles set is_admin = true where email = 'seu-email@gmail.com';
```

Depois disso, `/admin.html` libera o painel de gestão pra essa conta.

### 4. Rodar local

```bash
npm install
npm run dev
```

Abre em `http://localhost:5173` (site) e `http://localhost:5173/admin.html` (admin).

### 5. Deploy (Vercel)

1. Suba este repositório pro GitHub.
2. Em [vercel.com](https://vercel.com) → New Project → importe o repo. Vite é detectado automaticamente (build command `vite build`, output `dist`).
3. Não precisa configurar nenhuma env var no Vercel — a chave `anon` do Supabase já está no código (`src/supabaseClient.js`), ela é pública por design.
4. Depois do deploy, volta no passo 2 (Supabase Auth) e adiciona a URL final do Vercel em **Redirect URLs**.

## O que ficou fixo no HTML (fora do banco, por enquanto)

Ligas, equipes/diretorias e "Atividades do Mês" continuam hardcoded em `index.html` — mudam pouco e não entraram no escopo desta primeira versão do backend. Se quiser gerenciar isso pelo admin também depois, é só pedir.

## Segurança

- A chave `sb_publishable_...` é pública por design — quem protege os dados é o RLS em `supabase/schema.sql`, não o sigilo dessa chave.
- A chave `sb_secret_...` (service role) e a senha do Postgres direto ficam só no `.env` local, nunca no código do site nem no git (`.gitignore` já cobre isso).
- Todo texto vindo do banco é escapado (`esc()` em `src/ui.js`) antes de entrar na página — proteção contra XSS armazenado.
- O formulário de contato tem um campo honeypot (`ct-hp`) invisível pra reduzir spam automatizado.
