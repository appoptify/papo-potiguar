import { describe, expect, it } from 'vitest';
import { searchWords } from '../src/lib/search';
import type { Word } from '../src/lib/types';

const w = (rank: number, t: string, n: string, en: string, o: Partial<Word> = {}): Word => ({ id: 'w' + rank, rank, t, n, en, pron: '', kind: 'word', region: 'geral', topic: '',
  accept_t: [t], accept_n: [n], accept_en: [en], ex_t: '', ex_n: '', ex_en: '', ex_pron: '', audio: '', ex_audio: '', ...o });
const words = [
  w(1, 'oi', 'cześć', 'hi', { accept_n: ['cześć', 'siema'] }),
  w(2, 'feijão', 'fasola', 'beans'),
  w(3, 'não', 'nie', 'no', { ex_t: 'Não quero feijão.' }),
  w(4, 'o pão', 'chleb', 'bread'),
  w(5, 'pão de queijo', 'bułeczka serowa', 'cheese bread'),
];
const ids = (q: string) => searchWords(words, q).map((x) => x.rank);

describe('wyszukiwarka słówek', () => {
  it('puste zapytanie zwraca wszystko', () => expect(ids('  ')).toHaveLength(5));
  it('ignoruje akcenty i wielkość liter, zdania przykładowe na końcu', () => expect(ids('FEIJAO')).toEqual([2, 3]));
  it('szuka po polsku bez ogonków i po synonimach', () => { expect(ids('czesc')).toEqual([1]); expect(ids('siema')).toEqual([1]); });
  it('całe słowo (bez rodzajnika) przed dłuższym zwrotem', () => expect(ids('pao')).toEqual([4, 5]));
  it('szuka po angielsku', () => expect(ids('bread')).toEqual([4, 5]));
  it('brak wyników', () => expect(ids('xyz')).toEqual([]));
});
