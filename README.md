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

Usa a API pública [A Bíblia Digital](https://abibliadigital.api.br), sem token nem segredo. Para apontar para outro endereço, copie `.env.example` para `.env` e mude `EXPO_PUBLIC_BIBLE_API_URL`. Sem a variável (ou com um valor que não seja uma URL http/https), vale `https://abibliadigital.api.br/api`. O `.env` não vai para o Git.

O cliente (`src/services/bible-api.ts`) tem timeout de 10 s, erros claros em português e cache em memória de versões, livros e capítulos já lidos.

## Qualidade

```bash
npm run typecheck
npm run lint
npm test
```

A CI (`.github/workflows/ci.yml`) roda os três em todo PR e em push na `main` e na `develop`.

## Estrutura

```
src/app/            rotas (Expo Router): abas em (tabs), livro/[abbrev], read/[abbrev]/[chapter]
src/components/     botões, chips, estados de tela, seletor de versão
src/contexts/       versão ativa e tamanho da fonte
src/hooks/          useAsyncData, tema
src/lib/            regras puras (versões, livros, capítulos, busca), com testes
src/services/       cliente da API, com testes
src/types/          tipos dos contratos da API
```
