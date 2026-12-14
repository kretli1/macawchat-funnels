# MacawChat Funnels

Squad para o **Claude Code** que cria funis de WhatsApp X1 no **MacawChat**, com o material entregue antes do Pix.
Você responde 6 perguntas sobre o produto e ele devolve o roteiro completo para você aprovar. Depois da aprovação, ele
escreve e diagrama os ebooks, gera capas e áudios, sobe a mídia e cria o funil como **rascunho** na sua conta do
MacawChat. Publicar é sempre com você.

Detalhes dos comandos e dos agentes: [`macawchat-funnels/README.md`](macawchat-funnels/README.md).

---

## O que você precisa

| Conta | Para quê | Custo |
|---|---|---|
| [Claude](https://claude.ai) (Pro ou Max) | Rodar o Claude Code, que opera o squad | assinatura |
| [MacawChat](https://app.macawchat.com) | Onde o funil roda | seu plano |
| [ElevenLabs](https://elevenlabs.io) | Áudios do funil | plano pago (Starter ou acima) |
| [Google AI Studio](https://aistudio.google.com) | Capas e ilustrações dos ebooks, transcrição de áudios | por uso (faturamento ativado) |
| [Supabase](https://supabase.com) | Hospedar áudios, imagens e PDFs com link público | grátis até 1 GB |

E no computador: **Node.js 18+**, **Git**, **ffmpeg** e **Google Chrome** (ou Edge).

---

## Passo a passo

### 1. Instale as ferramentas

**Windows** (PowerShell):

```powershell
winget install OpenJS.NodeJS.LTS
winget install Git.Git
winget install Gyan.FFmpeg
winget install Google.Chrome
```

**Mac** (com [Homebrew](https://brew.sh)):

```bash
brew install node git ffmpeg
brew install --cask google-chrome
```

Feche e abra o terminal depois de instalar. Confira com `node -v` (18 ou mais) e `ffmpeg -version`.

**Claude Code:** siga [docs.claude.com/claude-code](https://docs.claude.com/en/docs/claude-code/overview) e entre com
a sua conta do Claude.

### 2. Baixe o squad

```bash
git clone https://github.com/kretli1/macawchat-funnels.git macawchat-funnels
cd macawchat-funnels
npm run setup
```

O `npm run setup` instala as dependências e cria o arquivo `.env` (cópia do `.env.example`). É nele que as chaves vão.

> O `.env` nunca vai para o git. **Não compartilhe esse arquivo nem tire print dele.**

### 3. Crie as contas e cole as chaves no `.env`

Abra o `.env` num editor de texto (Bloco de Notas, VS Code) e preencha cada linha depois do `=`, sem aspas e sem espaço.

#### 3.1 MacawChat → `MACAWCHAT_API_KEY`

1. Entre no [app do MacawChat](https://app.macawchat.com).
2. Vá em **Integrações > MCP** e gere uma chave.
3. Cole em `MACAWCHAT_API_KEY=`.

A chave cria os fluxos como rascunho na sua conta. O squad nunca publica sozinho e nunca liga a "Entrada de leads".

#### 3.2 ElevenLabs → `ELEVENLABS_API_KEY`

1. Crie a conta em [elevenlabs.io](https://elevenlabs.io) e assine um plano pago (o grátis não comporta os áudios de um funil
   e não usa as vozes da biblioteca).
2. Vá em **Developers > API Keys > Create API Key**. Pode deixar todas as permissões ligadas.
3. Cole em `ELEVENLABS_API_KEY=`.
4. (Opcional) Se já tem uma voz sua, copie o **Voice ID** dela em **Voices** e cole em `ELEVENLABS_VOICE_ID=`.

#### 3.3 Google Gemini → `GEMINI_API_KEY`

1. Entre em [aistudio.google.com](https://aistudio.google.com) com uma conta Google.
2. Clique em **Get API key > Create API key**.
3. Para gerar imagens, ative o faturamento: na mesma tela, **Set up billing** no projeto da chave.
4. Cole em `GEMINI_API_KEY=`.

#### 3.4 Supabase → `VITE_SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY`

O Supabase guarda os áudios, imagens e PDFs com um link público, que é o que o WhatsApp baixa.

1. Crie a conta em [supabase.com](https://supabase.com) (**Start your project**). Pode entrar com o GitHub ou o e-mail.
2. Crie uma **organização** (nome livre, plano **Free**).
3. Clique em **New project**:
   - **Name:** `funis` (ou o que quiser)
   - **Database password:** clique em **Generate a password** e guarde num lugar seguro (o squad não usa, mas o Supabase pede)
   - **Region:** **South America (São Paulo)**
   - Clique em **Create new project** e espere uns 2 minutos até terminar.
4. Copie a **URL do projeto**: **Project Settings > Data API > Project URL** (algo como `https://abcdefghij.supabase.co`).
   Cole em `VITE_SUPABASE_URL=`.
5. Copie a **chave de serviço**: **Project Settings > API Keys**. Use a **secret key** (aba "API Keys", começa com
   `sb_secret_`) ou a **service_role** (aba "Legacy API Keys", começa com `eyJ`). **Não use a anon / publishable.**
   Cole em `SUPABASE_SERVICE_ROLE_KEY=`.
6. Salve o `.env` e crie o bucket:

   ```bash
   npm run bucket
   ```

   Ele cria o bucket público `meta-cdn`, sobe uma imagem de teste, confere o link público e apaga o teste.

> A chave de serviço dá acesso total ao seu projeto Supabase. Ela só pode ficar no `.env`.

### 4. Confira tudo

```bash
npm run verificar
```

Ele confere Node, ffmpeg, navegador e cada chave, sem gastar crédito e sem criar nada. Tudo com ✓? Pronto.

### 5. Use

Abra o Claude Code **dentro da pasta do squad**:

```bash
claude
```

e digite:

```
/funnels
```

1. `*entrada` mostra as 6 perguntas. Copie, responda e mande de volta com `*novo-workflow`.
2. O squad entrega o roteiro em `macawchat-funnels/output/{slug}/` e **para** para você ler.
3. Você aprova o texto **e o custo estimado** (caracteres no ElevenLabs, imagens no Gemini), ou pede ajustes.
4. `*produzir-tudo` faz ebooks, imagens, áudios, sobe a mídia e cria o rascunho no MacawChat.
5. Você revisa no app do MacawChat e publica quando quiser.

Outros comandos: `*novo-upsell`, `*refazer-bloco`, `*variar-preco`, `*auditar-workflow`, `*ler-resultado`, `*ouvir-leads`.
Lista completa em [`macawchat-funnels/README.md`](macawchat-funnels/README.md).

---

## Atualizar

```bash
git pull
npm run setup
```

Seus funis ficam em `macawchat-funnels/output/`, que não é mexido pela atualização.

## Segurança

- **Nunca** faça commit do `.env` nem cole chaves em grupos, prints, e-mails ou no chat.
- Se uma chave vazar, gere outra no serviço e apague a antiga (MacawChat: Integrações > MCP; ElevenLabs: API Keys;
  Google: AI Studio; Supabase: API Keys).
- Se fizer fork para guardar seus funis no GitHub, deixe o repositório **privado**.

## Problemas comuns

| Mensagem | O que fazer |
|---|---|
| `ffmpeg não encontrado` | Instale (passo 1) e abra um terminal novo |
| `nem Chrome nem Edge abriram` | Instale o Chrome, ou ponha o caminho do executável em `AD_LIBRARY_CHROME` no `.env` |
| `... não encontrada no ambiente nem em nenhum .env` | A chave está vazia no `.env`, ou o `.env` não está na raiz da pasta |
| MacawChat `401` | Chave errada ou revogada: gere outra em Integrações > MCP |
| Supabase `chave recusada` | Você colou a anon / publishable. Use a service_role / secret |
| Gemini sem imagem | Ative o faturamento no projeto da chave (passo 3.3) |
| ElevenLabs recusa a voz | Plano grátis, ou a voz não está na sua conta: peça ao squad para buscar e adicionar uma voz |

Rode `npm test` para conferir que os scripts do squad funcionam (sem chamar nenhuma API).
