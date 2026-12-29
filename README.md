# Bíblia para Todos

App móvel (Expo SDK 58, Expo Router) para ler a Bíblia em português, com tema claro e escuro.

## O que tem no MVP

- **Início**: versículo aleatório com referência, "Outro versículo", "Ler capítulo completo", seletor rápido de versão e atalhos (Salmos, Provérbios, João, Gênesis).
- **Bíblia**: os 66 livros, filtro Todos / Antigo / Novo Testamento, busca por nome e número de capítulos. Livro, capítulo e leitura.
- **Busca**: procura na versão escolhida (mínimo 2 caracteres), mostra o total de ocorrências e abre o capítulo no versículo achado.
- **Leitura** (`src/app/read/[abbrev]/[chapter].tsx`): leitura paginada estilo Kindle, sem rolagem vertical. Passe a página arrastando para o lado ou com os botões ‹ e › (para web); o rodapé mostra "Página X de Y" e a faixa de versículos. Na última página segue para o próximo capítulo; na primeira, volta ao anterior. Troca de versão e tamanho da letra (A- / Padrão / A+) recalculam as páginas mantendo o versículo lido. O motor de paginação está em `src/lib/paginate-chapter.ts` (puro, com testes).
- A versão (padrão NVI) e o tamanho da letra ficam guardados no aparelho.

## Como rodar

```bash
npm ci
npx expo start      # abre o Expo Go no celular lendo o QR code
```

Funciona no Expo Go: não usa módulo nativo fora dos que ele já traz (o armazenamento local é o `@react-native-async-storage/async-storage`).

## API

O app usa a **API própria** (`biblia-para-todos-api`, em português). Endereço padrão: `https://biblia-para-todos-api.onrender.com`. Para apontar para outro, copie `.env.example` para `.env` e mude `EXPO_PUBLIC_BIBLE_API_URL` (só o servidor, sem `/api` no fim; o app acrescenta). Sem a variável (ou com um valor que não seja uma URL http/https), vale o padrão. O `.env` não vai para o Git.

- **Leitura** (`src/services/bible-api.ts`): livros, capítulos, busca e versículo do dia. 100% aberta, sem login e sem token. Timeout de 30 s (o Render gratuito leva até ~30 s para acordar), erros em português e cache em memória.
- **Assistente de estudo** (`src/services/study-api.ts`): `GET /api/study/quota`, `GET /api/study/explain/{versão}/{livro}/{capítulo}/{versículo}?mode=palavras|contexto`, `POST /api/study/ask` e `POST /api/study/waitlist`. É o único cliente que envia `Authorization: Bearer <ID Token>`. Timeout de 45 s, com "Conectando ao assistente..." na espera.

## Login e assistente de estudo (opcionais)

- **Ler a Bíblia nunca pede conta.** Capítulos, busca, tema claro/escuro e os modos de leitura funcionam sem login.
- Toque num versículo (ou no botão **Estudar**, na barra da leitura) para abrir o assistente: **Palavras da época**, **Contexto histórico** e **Tirar uma dúvida** (até 280 caracteres). Só aí o app pede a conta.
- Conta com **Firebase Auth** (SDK Web, sessão no AsyncStorage): Entrar, Criar conta, "Esqueci minha senha" e botão discreto **Sair**. "Continuar com o Google" aparece só na versão web (no Expo Go e no celular fica escondido).
- Limite de **5 usos por dia** ("Restam X de 5 hoje"). No 5/5 o app avisa que renova amanhã e oferece **"Quero saber quando o plano com mais perguntas sair"** (lista de espera, sem cobrança).
- As **últimas ~30 explicações** ficam no aparelho (AsyncStorage): reler não chama a API nem gasta o limite. Perguntas livres não são guardadas.
- Sem internet, erro do servidor ou limite, só o assistente mostra o aviso; a leitura segue intacta.
- Rodapé fixo: "Apoio de estudo gerado por IA. Não substitui a orientação de um pastor, padre ou teólogo." e, no primeiro uso, o pedido para não incluir dados pessoais.

### Configurar o login

As variáveis abaixo vêm do app Web do projeto no console do Firebase. **Não commite valores**: ficam no `.env` local ou nas variáveis do build (EAS / CI). Sem elas, o login fica indisponível e o app funciona normalmente.

| Variável | Obrigatória para o login |
| --- | --- |
| `EXPO_PUBLIC_FIREBASE_API_KEY` | sim |
| `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN` | sim |
| `EXPO_PUBLIC_FIREBASE_PROJECT_ID` | sim |
| `EXPO_PUBLIC_FIREBASE_APP_ID` | sim |
| `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET` | não |
| `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | não |

No console do Firebase, ative **E-mail/senha** (e **Google**, se quiser o botão na web) em Authentication, e confira o domínio do site em "Domínios autorizados".

## Qualidade

```bash
npm run typecheck
npm run lint
npm test
npx expo export --platform ios      # também: android e web (conferem que o app empacota)
```

Os testes e a CI são 100% offline: o login e a API são simulados (mocks). A CI (`.github/workflows/ci.yml`) roda typecheck, lint e testes, mais a exportação para iOS, Android e Web, em todo PR e em push na `main` e na `develop`.

## Estrutura

```
src/app/            rotas (Expo Router): abas em (tabs), livro/[abbrev], read/[abbrev]/[chapter]
src/components/     botões, chips, estados de tela, seletor de versão
src/contexts/       versão ativa, tamanho da fonte, modos de leitura, tema e conta (auth)
src/hooks/          useAsyncData, tema
src/lib/            regras puras (versões, livros, capítulos, busca), com testes
src/services/       clientes da API (leitura e assistente) e do Firebase Auth, com testes
src/types/          tipos dos contratos da API
```
