import type { Card } from '@fdp/rules';

/**
 * A textura do verso, num lugar só.
 *
 * O contador de cartas na mão, lá no assento, desenha versos de 9 px — e
 * desenhava um gradiente roxo liso, escolhido à parte. Ficavam dois versos
 * diferentes no mesmo jogo: o que a pessoa segura e o que ela vê do
 * adversário. Miniatura do mesmo desenho lê como carta; retângulo colorido lê
 * como barra de progresso.
 *
 * O desenho é a treliça de losangos de um baralho de verdade: duas famílias de
 * riscas finas cruzadas sobre um azul chapado. Na miniatura o passo cai de 7
 * para 3 px e o risco engrossa em proporção — uma treliça de 7 px num quadrado
 * de 9 mostraria um risco só, e viraria outra carta (RF-092).
 *
 * Continuam sendo o valor de um `background`: quem os usa não muda.
 */
const TRELICA = (risco: number, passo: number, alfa: number): string => {
  const cor = `rgba(190,200,255,${String(alfa)})`;
  const faixa = `${cor} 0 ${String(risco)}px, transparent ${String(risco)}px ${String(passo)}px`;
  return `repeating-linear-gradient(45deg, ${faixa}), repeating-linear-gradient(-45deg, ${faixa}), #242d52`;
};

export const VERSO_DA_CARTA = TRELICA(1.5, 7, 0.17);

export const VERSO_DA_CARTA_MINI = TRELICA(0.75, 3, 0.26);

/** Naipe é ILUSTRAÇÃO (RJ-022): não decide vaza nenhuma, só colore a carta. */
const VERMELHOS = new Set(['copas', 'ouros']);

/**
 * Os naipes, desenhados.
 *
 * Eram os caracteres ♥ ♦ ♠ ♣, e caractere herda a fonte do sistema: no Android
 * e no iPhone o ♥ e o ♦ podem sair como EMOJI — com cor própria, brilho e outro
 * tamanho — ao lado de um ♠ de texto. Em SVG os quatro têm o mesmo peso e
 * seguem a cor da carta (`currentColor`), em qualquer aparelho.
 */
const NAIPES: Record<string, React.ReactNode> = {
  copas: (
    <path d="M12 20.6S3.2 15.5 3.2 9.1A4.8 4.8 0 0 1 12 6.4a4.8 4.8 0 0 1 8.8 2.7c0 6.4-8.8 11.5-8.8 11.5z" />
  ),
  ouros: <path d="M12 2.4L19.6 12 12 21.6 4.4 12z" />,
  espadas: (
    <path d="M12 2.4S3.4 8.9 3.4 14a4.3 4.3 0 0 0 7.5 2.9L9.8 21.6h4.4l-1.1-4.7a4.3 4.3 0 0 0 7.5-2.9C20.6 8.9 12 2.4 12 2.4z" />
  ),
  paus: (
    <>
      <circle cx="12" cy="7" r="4.4" />
      <circle cx="6.9" cy="13.7" r="4.4" />
      <circle cx="17.1" cy="13.7" r="4.4" />
      <path d="M12 11l-2.1 10.6h4.2z" />
    </>
  ),
};

function Naipe({ naipe, className }: { naipe: string; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden focusable="false">
      {NAIPES[naipe]}
    </svg>
  );
}

export function Carta({ carta, tamanho = 'media', selecionada, aoClicar, rotulo }: {
  carta: Card | null;
  tamanho?: 'media' | 'pequena' | 'mini' | undefined;
  selecionada?: boolean | undefined;
  aoClicar?: (() => void) | undefined;
  rotulo?: string | undefined;
}) {
  /*
   * As medidas dos três tamanhos moram em `estilos/mesa.css` (`.carta--*`):
   * 48×68, 38×54 e 30×42, e NÃO mudam — `mini` existe pela aritmética da mesa
   * cheia (com 8 cartas no centro, a faixa livre entre os assentos laterais
   * tem ~137 px em 360, e 4 cartas de 38 não cabem; ver `Vaza`). Só a `media`
   * aceita crescer, e só por `--carta-u`, que a mão de cartas define.
   */
  const conteudo = carta ? (
    tamanho === 'media' ? (
      // Carta de baralho: o índice no canto é o que continua à vista quando a
      // mão está em leque, e o naipe grande no meio é o que se lê de longe.
      <>
        <span className="carta-indice">
          <span>{carta.rank}</span>
          <Naipe naipe={carta.suit} />
        </span>
        <Naipe naipe={carta.suit} className="carta-centro" />
      </>
    ) : (
      <>
        <span>{carta.rank}</span>
        <Naipe naipe={carta.suit} className="carta-naipe" />
      </>
    )
  ) : (
    // Verso: NENHUM valor aqui, nem em atributo, nem escondido por CSS
    // (RF-035). É a regra mais fácil de quebrar sem perceber.
    <span aria-hidden className="carta-incognita">?</span>
  );

  const classes = [
    'carta',
    `carta--${tamanho}`,
    carta ? (VERMELHOS.has(carta.suit) ? 'carta--vermelha' : 'carta--preta') : 'carta--verso',
    selecionada ? 'carta--selecionada' : '',
  ].filter(Boolean).join(' ');

  // O fundo fica em `style`, e não na classe: o `<button>` da base troca de
  // fundo no `:hover`, com mais especificidade do que uma classe — a carta
  // ficaria roxa debaixo do mouse.
  const estilo: React.CSSProperties = { background: carta ? '#f6f7fc' : VERSO_DA_CARTA };

  const texto = carta ? `${carta.rank} de ${carta.suit}` : 'carta virada';

  if (!aoClicar) return <div className={classes} style={estilo} role="img" aria-label={rotulo ?? texto}>{conteudo}</div>;

  return (
    <button
      type="button"
      onClick={aoClicar}
      aria-pressed={selecionada}
      aria-label={rotulo ?? texto}
      className={classes}
      style={estilo}
    >
      {conteudo}
    </button>
  );
}
