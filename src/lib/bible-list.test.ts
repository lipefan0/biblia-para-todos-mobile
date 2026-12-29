import { describe, expect, it } from 'vitest';

import { buildBibleRows } from './bible-list';
import { CANON } from './canon';
import { MODE_GROUPS } from './reading-modes';
import type { Book } from '../types/bible';

const BOOKS: Book[] = CANON.map((b) => ({ abbrev: b.abbrev, name: b.name, testament: b.testament, chapters: b.chapters }));
const none = { testament: 'all' as const, query: '' };

describe('lista da aba Bíblia', () => {
  it('Padrão: os 66 livros em ordem, sem cabeçalhos e sem destaque', () => {
    const rows = buildBibleRows('normal', BOOKS, {}, none);
    expect(rows).toHaveLength(66);
    expect(rows.every((r) => r.kind === 'book' && !r.next)).toBe(true);
    expect(rows[0]).toMatchObject({ kind: 'book', key: 'gn' });
  });

  it('Padrão: filtra por testamento e por nome', () => {
    expect(buildBibleRows('normal', BOOKS, {}, { testament: 'NT', query: '' })).toHaveLength(27);
    const found = buildBibleRows('normal', BOOKS, {}, { testament: 'all', query: 'joao' });
    expect(found.map((r) => (r.kind === 'book' ? r.book.abbrev : ''))).toContain('jo');
  });

  it('Cronológica: 11 épocas e 66 livros', () => {
    const rows = buildBibleRows('cronologica', BOOKS, {}, none);
    expect(rows.filter((r) => r.kind === 'group')).toHaveLength(11);
    expect(rows.filter((r) => r.kind === 'book')).toHaveLength(66);
    expect(rows[0]).toMatchObject({ kind: 'group', label: 'Época 1', title: 'Origens e Patriarcas' });
    expect(rows[1]).toMatchObject({ kind: 'book', key: 'gn' });
  });

  it('Ideal: 6 etapas, e só o próximo livro fica em destaque', () => {
    const rows = buildBibleRows('ideal', BOOKS, { mc: Array.from({ length: 16 }, (_, i) => i + 1) }, none);
    expect(rows.filter((r) => r.kind === 'group')).toHaveLength(6);
    const next = rows.filter((r) => r.kind === 'book' && r.next);
    expect(next).toHaveLength(1);
    expect(next[0]).toMatchObject({ key: 'jo' });
    expect(rows.find((r) => r.kind === 'book' && r.key === 'mc')).toMatchObject({ complete: true, read: 16, next: false });
  });

  it('o destaque de próximo não aparece na Cronológica nem no Padrão', () => {
    for (const mode of ['normal', 'cronologica'] as const) {
      expect(buildBibleRows(mode, BOOKS, {}, none).some((r) => r.kind === 'book' && r.next)).toBe(false);
    }
  });

  it('o progresso de uma etapa vem do modo escolhido', () => {
    const rows = buildBibleRows('ideal', BOOKS, { gn: [1, 2] }, none);
    const group = rows.find((r) => r.kind === 'group' && r.title === MODE_GROUPS.ideal[3].title);
    expect(group).toMatchObject({ kind: 'group', label: 'Etapa 4' });
    expect(group && group.kind === 'group' ? group.progress.done : -1).toBe(2);
  });

  it('busca por nome nos modos guiados esconde grupos sem resultado', () => {
    const rows = buildBibleRows('ideal', BOOKS, {}, { testament: 'all', query: 'marcos' });
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ kind: 'group', label: 'Etapa 1' });
    expect(rows[1]).toMatchObject({ kind: 'book', key: 'mc' });
  });

  it('o progresso lido de outro modo não aparece (cada modo recebe só o seu)', () => {
    const ideal = buildBibleRows('ideal', BOOKS, { mc: [1, 2, 3] }, none);
    const cron = buildBibleRows('cronologica', BOOKS, {}, none);
    expect(ideal.find((r) => r.kind === 'book' && r.key === 'mc')).toMatchObject({ read: 3 });
    expect(cron.find((r) => r.kind === 'book' && r.key === 'mc')).toMatchObject({ read: 0 });
  });
});
