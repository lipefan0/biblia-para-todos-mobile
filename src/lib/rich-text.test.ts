import { describe, expect, it } from 'vitest';

import { parseRichText, parseSpans } from './rich-text';

describe('rich-text', () => {
  it('separa negrito do texto normal', () => {
    expect(parseSpans('Isso é **muito** importante')).toEqual([
      { text: 'Isso é ', bold: false },
      { text: 'muito', bold: true },
      { text: ' importante', bold: false },
    ]);
  });

  it('negrito sem fechar perde os asteriscos soltos', () => {
    expect(parseSpans('texto **solto')).toEqual([{ text: 'texto solto', bold: false }]);
  });

  it('parágrafos separados por linha em branco; linhas seguidas se juntam', () => {
    const blocks = parseRichText('Primeira linha\nsegue aqui.\n\nOutro parágrafo.');
    expect(blocks).toHaveLength(2);
    expect(blocks[0]).toEqual({ kind: 'paragraph', spans: [{ text: 'Primeira linha segue aqui.', bold: false }] });
  });

  it('listas com marcador e numeradas', () => {
    const blocks = parseRichText('Veja:\n- **Graça**: favor\n* Fé\n1. Primeiro\n2) Segundo');
    expect(blocks.map((b) => (b.kind === 'bullet' ? b.marker : 'p'))).toEqual(['p', '•', '•', '1.', '2.']);
    expect(blocks[1]).toMatchObject({ kind: 'bullet', spans: [{ text: 'Graça', bold: true }, { text: ': favor', bold: false }] });
  });

  it('título com # vira parágrafo em negrito; linha que começa com ** não é lista', () => {
    expect(parseRichText('## Contexto')[0]).toEqual({ kind: 'paragraph', spans: [{ text: 'Contexto', bold: true }] });
    expect(parseRichText('**Nota** importante')[0].kind).toBe('paragraph');
  });

  it('texto vazio não gera blocos', () => {
    expect(parseRichText('  \n\n ')).toEqual([]);
  });
});
