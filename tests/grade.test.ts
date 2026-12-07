import { describe, it, expect } from 'vitest';
import { normalize, similarity, bestScore, isCorrect } from '../src/lib/grade';

describe('ocena odpowiedzi (próg 70%)', () => {
  it('normalizuje akcenty, wielkość liter i interpunkcję', () => {
    expect(normalize('Não, OBRIGADO!')).toBe('nao obrigado');
    expect(normalize('Ação  é ça?')).toBe('acao e ca');
    expect(normalize('Dziękuję.')).toBe('dziekuje');
  });
  it('dokładna odpowiedź = 100%', () => {
    expect(similarity('obrigado', 'Obrigado!')).toBe(1);
  });
  it('drobna pomyłka rozpoznawania mowy przechodzi przy 70%', () => {
    expect(isCorrect(['obrigada'], ['obrigado'])).toBe(true);
    expect(isCorrect(['brigado'], ['obrigado'])).toBe(true);
  });
  it('inne słowo nie przechodzi', () => {
    expect(isCorrect(['bom dia'], ['obrigado'])).toBe(false);
    expect(isCorrect([''], ['obrigado'])).toBe(false);
  });
  it('ignoruje przedimek na początku', () => {
    expect(isCorrect(['a praia'], ['praia'])).toBe(true);
    expect(isCorrect(['uma cerveja'], ['cerveja'])).toBe(true);
  });
  it('zwrot: wystarczy główna część w dłuższej wypowiedzi', () => {
    expect(isCorrect(['tá tudo bem'], ['tudo bem?'])).toBe(true);
    expect(isCorrect(['é tudo bem sim'], ['tudo bem'])).toBe(true);
  });
  it('bierze najlepszy wariant z alternatyw STT i form akceptowanych', () => {
    const r = bestScore(['o brigado', 'obrigado'], ['obrigado', 'obrigada']);
    expect(r.score).toBe(1);
    expect(isCorrect(['thank you'], ['dziękuję', 'dzięki', 'thank you', 'thanks'])).toBe(true);
  });
  it('próg ustawialny', () => {
    expect(isCorrect(['obrigadu'], ['obrigado'], 0.95)).toBe(false);
    expect(isCorrect(['obrigadu'], ['obrigado'], 0.7)).toBe(true);
  });
});
