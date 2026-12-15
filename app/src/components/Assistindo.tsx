import { useEffect, useRef, useState } from 'react';
import type { PublicPlayer } from '../state/tipos';
import { Avatar } from './Avatar';
import { Icone } from './Icone';

/**
 * Quantos estão assistindo, e quem são.
 *
 * Quem assiste vê a mão de todo mundo (RJ-159), e isso muda o que é dito na
 * mesa: um palpite no chat vindo de fora vale outra coisa. Quem está jogando
 * precisa **saber que há plateia** sem precisar abrir o chat e reparar numa
 * etiqueta — daí o contador ficar no cabeçalho, ao lado do estado da conexão.
 *
 * O número sozinho não basta ("dois quem?"), e a lista aberta o tempo todo
 * roubaria espaço de algo que quase nunca muda. Então: número sempre, nomes sob
 * demanda.
 */
export function Assistindo({ plateia }: { plateia: PublicPlayer[] }) {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);

  /**
   * Fecha ao tocar fora, e ao apertar Esc.
   *
   * No celular não existe "tirar o mouse de cima": sem estas duas saídas, a
   * lista aberta por toque só fecharia tocando exatamente no mesmo botão, que
   * é o tipo de coisa que ninguém adivinha.
   */
  useEffect(() => {
    if (!aberto) return;
    const foraDaqui = (e: MouseEvent | TouchEvent): void => {
      if (!caixa.current?.contains(e.target as Node)) setAberto(false);
    };
    const escapou = (e: KeyboardEvent): void => { if (e.key === 'Escape') setAberto(false); };
    document.addEventListener('pointerdown', foraDaqui);
    document.addEventListener('keydown', escapou);
    return () => {
      document.removeEventListener('pointerdown', foraDaqui);
      document.removeEventListener('keydown', escapou);
    };
  }, [aberto]);

  // Ninguém assistindo não vira "0 assistindo": um contador zerado permanente é
  // ruído, e a ausência de plateia é o caso comum.
  if (plateia.length === 0) return null;

  const quantos = plateia.length;
  const rotulo = `${String(quantos)} ${quantos === 1 ? 'pessoa assistindo' : 'pessoas assistindo'}`;

  return (
    <div ref={caixa} className="assistindo">
      <button
        className="sutil assistindo-botao"
        onClick={() => setAberto((v) => !v)}
        // Passar o mouse abre; o DEDO, não. No toque o navegador simula um
        // `mouseenter` logo antes do `click`: o primeiro abria, o segundo
        // alternava de volta, e no celular a lista nunca aparecia (RF-088).
        onPointerEnter={(e) => { if (e.pointerType === 'mouse') setAberto(true); }}
        onPointerLeave={(e) => { if (e.pointerType === 'mouse') setAberto(false); }}
        aria-expanded={aberto}
        aria-label={`${rotulo}. Toque para ver quem.`}
      >
        <Icone nome="olho" tamanho={18} />
        <span aria-hidden className="numero">{quantos}</span>
      </button>

      {aberto && (
        <div role="list" aria-label="Quem está assistindo" className="assistindo-lista">
          <div className="rotulo">assistindo</div>
          {plateia.map((p) => (
            <div key={p.id} role="listitem" className="assistindo-pessoa">
              <Avatar avatar={p.avatar} tamanho={22} />
              <span className="assistindo-nome">{p.nickname}</span>
            </div>
          ))}
          {/* Diz o que a plateia PODE fazer, e não só quem é: é a informação
              que muda como se lê um palpite vindo do chat (RJ-159). */}
          <div className="assistindo-nota">veem as cartas de todos</div>
        </div>
      )}
    </div>
  );
}
