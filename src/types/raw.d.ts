/** Importar o texto de um arquivo (`?raw`): usado só pelos testes de estrutura (vitest/vite). */
declare module '*?raw' {
  const content: string;
  export default content;
}
