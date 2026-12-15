import { Avatar } from '../components/Avatar';
import { Icone, type NomeDoIcone } from '../components/Icone';
import { CORES } from '../desempenho';
import { desempenhoDaPartida, numerosDaPartida, ranking } from '@fdp/rules';
import type { EndReason } from '@fdp/rules';
import type { Retrato, PlayerView } from '../state/tipos';

/**
 * `EndReason` de `02`, em português de gente. Eu tinha escrito esta tabela de
 * cabeça, com nomes em inglês que NÃO existem no motor — o resultado é que a
 * tela de fim mostrava a constante crua (`VITORIA`) em vez da frase. Só
 * apareceu jogando até o fim.
 */
const MOTIVOS: Record<EndReason, string> = {
  VITORIA: 'Último de pé.',
  VITORIA_POR_ABANDONO: 'Os outros abandonaram a mesa.',
  JOGADORES_INSUFICIENTES: 'Ficou gente de menos para continuar.',
  ENCERRADA_PELO_HOST: 'O host encerrou a partida.',
  ENCERRADA_POR_AUSENCIA: 'A pausa passou do limite esperando quem caiu.',
};

/**
 * O desenho de quando NÃO há vencedor: cada motivo tem o seu, para o cartão
 * não ficar com um buraco onde estaria o avatar. Com vencedor o ícone é sempre
 * a coroa, e este mapa nem é consultado.
 */
const ICONE_SEM_VENCEDOR: Record<EndReason, NomeDoIcone> = {
  VITORIA: 'cartas',
  VITORIA_POR_ABANDONO: 'cartas',
  JOGADORES_INSUFICIENTES: 'pessoas',
  ENCERRADA_PELO_HOST: 'cartas',
  ENCERRADA_POR_AUSENCIA: 'relogio',
};

export function Fim({ retrato, eu, partida, aoRevanche, aoSair, aoVoltarAoLobby }: {
  retrato: Retrato;
  eu: string;
  partida: PlayerView;
  aoRevanche: () => void;
  aoSair: () => void;
  aoVoltarAoLobby: () => void;
}) {
  const vencedores = partida.winnerIds ?? [];
  /**
   * Mesa de fila não tem host com poderes (RF-101): `host:rematch` e
   * `host:toLobby` são recusados pelo servidor antes do `switch`, como todo
   * comando de host. Mostrar os dois botões a quem calhou de ocupar o assento
   * zero era oferecer o que a mesa vai negar — a mesma regra que `Mesa.tsx`
   * já aplica ao painel de moderação.
   */
  const deFila = retrato.origem !== 'PRIVADA';
  const souHost = retrato.hostId === eu && !deFila;
  const saiu = new Set(partida.withdrawn.map((w) => w.playerId));

  // A classificação vem do MOTOR (RJ-012, RJ-129) — vencedor, depois quem caiu
  // por último, até o primeiro a sair. A tela ordenava por vidas restantes, e
  // como todo eliminado termina em zero, a ordem entre eles era a de
  // `playerOrder`: o primeiro a cair podia aparecer em segundo. O motor
  // desempata por rodada e, dentro dela, pela vaza da morte (RJ-010).
  const ordem = ranking(partida);

  return (
    <div className="pilha fim">
      <Vitoria retrato={retrato} partida={partida} eu={eu} vencedores={vencedores} />

      <Desempenho partida={partida} retrato={retrato} eu={eu} ordem={ordem} saiu={saiu} />
      <Queda partida={partida} retrato={retrato} />

      <div className="pilha fim-acoes">
        {/* Toda tela precisa de uma ação de saída explícita (RF-025). Aqui
            faltava: quem não era host não tinha botão nenhum, e o host só tinha
            revanche — quem quisesse parar de jogar ficava preso na tela de fim,
            sem nada para fazer além de fechar a aba. */}
        {souHost && (
          <button className="grande com-icone" onClick={aoRevanche}>
            <Icone nome="recarregar" />
            Revanche com o mesmo grupo
          </button>
        )}

        {/* A revanche recomeça na hora, com a mesma mesa. Isto volta para a sala
            de espera, onde dá para trocar os bots, a dificuldade e as opções
            antes de jogar de novo — não havia caminho para isso: do fim só se
            saía jogando outra igual ou fechando a aba. */}
        {souHost && (
          <button className="fantasma com-icone" onClick={aoVoltarAoLobby}>
            <Icone nome="cadeira" />
            Voltar ao lobby e arrumar a mesa
          </button>
        )}

        {/* Quem não é host ESPERA, e a tela diz isso antes de oferecer a
            saída: o recado vem acima do botão porque é a resposta a "e agora?"
            — embaixo dele, lia-se como letra miúda do botão de sair. Em mesa
            de fila a frase seria mentira (ninguém ali pode pedir revanche), e
            por isso some. */}
        {!souHost && !deFila && (
          <p className="recado fim-espera">
            <Icone nome="relogio" tamanho={18} />
            <span>Se ficar, o host ainda pode pedir revanche com o mesmo grupo.</span>
          </p>
        )}

        {/* Terciária para o host, que tem duas ações melhores acima. Para os
            demais é o ÚNICO botão da tela, e um botão único sem contorno some
            no fundo: aí ele sobe um degrau. */}
        <button className={souHost ? 'sutil com-icone' : 'fantasma com-icone'} onClick={aoSair}>
          <Icone nome="sair" />
          Sair da mesa
        </button>
      </div>
    </div>
  );
}

/**
 * O cartão do topo: quem venceu, e por quê.
 *
 * É o clímax da partida e o único lugar do produto onde o dourado aparece em
 * área — coroa, anel do avatar, borda. Três desenhos:
 *
 * - **você venceu**: dourado cheio, a etiqueta "você" e uma chuva curta de
 *   confete (uma vez, ~1 s; nada em movimento reduzido);
 * - **outro venceu**: a mesma coroa e o mesmo anel, sem festa — a vitória é
 *   dele, e a tela não comemora na cara de quem perdeu;
 * - **sem vencedor** (encerrada pelo host, pela ausência, por falta de gente):
 *   neutro, com o ícone do motivo no lugar do avatar. Dourado aqui diria que
 *   alguém ganhou.
 */
function Vitoria({ retrato, partida, eu, vencedores }: {
  retrato: Retrato;
  partida: PlayerView;
  eu: string;
  vencedores: string[];
}) {
  const jogador = (id: string) => retrato.players.find((p) => p.id === id);
  const haVencedor = vencedores.length > 0;
  const euVenci = vencedores.includes(eu);
  const tom = !haVencedor ? 'fim-vitoria--neutra' : euVenci ? 'fim-vitoria--minha' : 'fim-vitoria--ouro';
  const explicacao = comoTerminou(partida, vencedores, (id) => jogador(id)?.nickname ?? '?');

  return (
    <section className={`cartao fim-vitoria ${tom}`}>
      <span className="rotulo">fim de partida</span>

      <div className="fim-vitoria-palco" aria-hidden>
        {euVenci && <Confete />}
        {haVencedor ? (
          <>
            <span className="fim-vitoria-coroa"><Icone nome="coroa" tamanho={20} traco={2} /></span>
            <div className={vencedores.length > 1 ? 'fim-vitoria-avatares fim-vitoria-avatares--varios' : 'fim-vitoria-avatares'}>
              {vencedores.map((id) => {
                const j = jogador(id);
                return j && (
                  <span key={id} className="fim-vitoria-avatar">
                    {/* Vitória dividida (RJ-010) encolhe os avatares: três de
                        76 px lado a lado não cabem em 320 px. */}
                    <Avatar avatar={j.avatar} tamanho={vencedores.length > 1 ? 56 : 76} />
                  </span>
                );
              })}
            </div>
          </>
        ) : (
          <span className="fim-vitoria-medalhao">
            <Icone nome={partida.endReason ? ICONE_SEM_VENCEDOR[partida.endReason] : 'cartas'} tamanho={30} />
          </span>
        )}
      </div>

      <div className="fim-vitoria-texto">
        {/* Gancho da suíte E2E (CA-312): o vencedor precisa ser lido igual nas
            quatro telas, e achá-lo por posição — "o segundo `div` do primeiro
            cartão" — quebraria no dia em que alguém acrescentasse uma linha
            acima. Por isso também a etiqueta "você" fica FORA deste elemento:
            dentro, o texto dele mudaria de uma tela para a outra. */}
        <div data-vencedor className="fim-vitoria-nome">
          {!haVencedor
            ? 'Sem vencedor'
            : vencedores.map((id) => jogador(id)?.nickname ?? '?').join(' e ')}
        </div>
        {euVenci && (
          <span className="etiqueta etiqueta--ouro fim-vitoria-voce">
            <Icone nome="trofeu" tamanho={13} traco={2} />
            você
          </span>
        )}
        <p className="fim-vitoria-motivo">
          {explicacao ?? (partida.endReason ? MOTIVOS[partida.endReason] : '')}
        </p>
      </div>
    </section>
  );
}

/**
 * A frase do caso em que a vitória não se explica sozinha (`BRIEF-DESIGN` §4).
 *
 * Quando TODOS zeram na mesma rodada, vence quem segurou a última vida por
 * mais tempo dentro dela (RJ-005 + RJ-010) — e o vencedor termina com zero
 * vida, na lista de eliminados, ao lado de quem perdeu. "Último de pé" ali é
 * falso, e sem dizer a vaza o resultado parece sorteio.
 *
 * Só vale para `VITORIA` com o vencedor entre os eliminados: em qualquer outro
 * desfecho devolve `null` e a tela usa a frase de `MOTIVOS`.
 */
function comoTerminou(
  partida: PlayerView,
  vencedores: string[],
  nome: (id: string) => string,
): string | null {
  if (partida.endReason !== 'VITORIA' || vencedores.length === 0) return null;
  const queda = partida.eliminated.find((e) => e.playerId === vencedores[0]);
  if (!queda) return null;

  const quem = vencedores.map(nome).join(' e ');
  const verbo = vencedores.length > 1 ? 'seguraram' : 'segurou';
  return `Todos caíram na rodada ${queda.roundNumber} — ${quem} ${verbo} a última vida até a vaza ${queda.mortoEmVaza}.`;
}

/**
 * O confete: doze papeizinhos que saltam de trás do avatar e caem.
 *
 * Posição, cor e giro vêm de variáveis em cada peça — a animação é uma só
 * (`fim-confete`, em `fim.css`). Toca UMA vez e termina invisível; em
 * movimento reduzido nem começa. É decoração pura: o palco inteiro já é
 * `aria-hidden`.
 */
const PAPEIS: { x: number; y: number; giro: number; cor: string; atraso: number }[] = [
  { x: -92, y: -34, giro: -160, cor: 'var(--ouro)', atraso: 0 },
  { x: -64, y: -62, giro: 120, cor: 'var(--ouro-claro)', atraso: 40 },
  { x: -34, y: -78, giro: -80, cor: 'var(--texto)', atraso: 90 },
  { x: -8, y: -88, giro: 200, cor: 'var(--ouro)', atraso: 20 },
  { x: 22, y: -82, giro: -140, cor: 'var(--ouro-claro)', atraso: 70 },
  { x: 52, y: -66, giro: 90, cor: 'var(--ouro)', atraso: 10 },
  { x: 84, y: -40, giro: -220, cor: 'var(--texto)', atraso: 110 },
  { x: 104, y: -8, giro: 150, cor: 'var(--ouro-claro)', atraso: 50 },
  { x: -108, y: -4, giro: 60, cor: 'var(--ouro-claro)', atraso: 100 },
  { x: -48, y: -30, giro: -40, cor: 'var(--ouro)', atraso: 130 },
  { x: 40, y: -28, giro: 240, cor: 'var(--ouro)', atraso: 150 },
  { x: 2, y: -52, giro: -180, cor: 'var(--ouro-claro)', atraso: 170 },
];

function Confete() {
  return (
    <span className="fim-confete">
      {PAPEIS.map((p, i) => (
        <i
          key={i}
          style={{
            '--x': `${p.x}px`,
            '--y': `${p.y}px`,
            '--giro': `${p.giro}deg`,
            background: p.cor,
            animationDelay: `${p.atraso}ms`,
          } as React.CSSProperties}
        />
      ))}
    </span>
  );
}

/**
 * Quem caiu, rodada a rodada.
 *
 * A classificação diz a ordem; isto diz a HISTÓRIA, que é do que a mesa
 * lembra. Retirada por ausência entra junto, marcada como o que é — RJ-129 a
 * separa da eliminação, e misturar as duas na mesma frase apagaria a diferença.
 *
 * Desenhada como linha do tempo: um nó por rodada num trilho, de cima para
 * baixo. A caveira é de quem zerou as vidas; a porta, de rodada em que só
 * houve abandono — o ícone repete o que o "(abandonou)" já diz em palavra.
 */
function Queda({ partida, retrato }: { partida: PlayerView; retrato: Retrato }) {
  const jogador = (id: string) => retrato.players.find((p) => p.id === id);

  const saidasPorRodada = new Map<number, { id: string; abandonou: boolean }[]>();
  for (const r of partida.history) {
    for (const id of r.eliminatedThisRound) {
      const lista = saidasPorRodada.get(r.roundNumber) ?? [];
      lista.push({ id, abandonou: false });
      saidasPorRodada.set(r.roundNumber, lista);
    }
  }
  for (const w of partida.withdrawn) {
    const lista = saidasPorRodada.get(w.roundNumber) ?? [];
    lista.push({ id: w.playerId, abandonou: true });
    saidasPorRodada.set(w.roundNumber, lista);
  }

  if (saidasPorRodada.size === 0) return null;

  const rodadas = [...saidasPorRodada.keys()].sort((a, b) => a - b);

  return (
    <section className="cartao pilha fim-queda">
      <span className="rotulo">quem saiu, e quando</span>
      <ol className="fim-trilho">
        {rodadas.map((numero) => {
          const saidas = saidasPorRodada.get(numero)!;
          const soAbandono = saidas.every((s) => s.abandonou);
          return (
            <li key={numero} className={soAbandono ? 'fim-marco fim-marco--abandono' : 'fim-marco'}>
              <span className="fim-marco-no" aria-hidden>
                <Icone nome={soAbandono ? 'sair' : 'caveira'} tamanho={14} traco={2} />
              </span>
              <span className="fim-marco-rodada numero">rodada {numero}</span>
              <span className="fim-marco-quem">
                {saidas.map((s, i) => {
                  const j = jogador(s.id);
                  return (
                    <span key={s.id} className="fim-marco-pessoa">
                      {j && <Avatar avatar={j.avatar} tamanho={20} />}
                      <span>
                        <b>{j?.nickname ?? '?'}</b>
                        {s.abandonou ? <span className="fim-marco-nota"> (abandonou)</span> : ''}
                        {i < saidas.length - 1 && ', '}
                      </span>
                    </span>
                  );
                })}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/**
 * Uma seção só: nota, números e posição no mesmo cartão de jogador.
 *
 * Antes eram três — classificação, desempenho e "aposta contra mãos feitas" —,
 * e as três listavam as mesmas pessoas, cada uma numa ordem diferente. Quem
 * quisesse comparar dois jogadores tinha de casar três listas de cabeça.
 *
 * A ordem é a de VITÓRIA, e é a mesma da classificação: quem venceu primeiro,
 * quem abandonou por último (RJ-129). A nota vira o número de destaque de cada
 * um, e não um ranking concorrente — ela responde "quem jogou melhor", que com
 * frequência é outra pessoa, e é justamente a comparação que dá assunto na mesa.
 *
 * Era uma tabela de quatro colunas com cabeçalho de 10 px ("cheios",
 * "erro/rod", "pior"), e em 360 px o nome era o que pagava: "João Ped…" com
 * espaço sobrando. Agora cada jogador é um cartão com duas alturas de leitura:
 * em cima o que se lê de relance (lugar, cara, nome, nota e a palavra da
 * faixa); embaixo, miúdo, os três números de quem quer conferir — cada um com
 * o rótulo colado nele, em vez de num cabeçalho lá em cima.
 */
function Desempenho({ partida, retrato, eu, ordem, saiu }: {
  partida: PlayerView;
  retrato: Retrato;
  eu: string;
  ordem: string[];
  saiu: Set<string>;
}) {
  const notas = new Map(desempenhoDaPartida(partida).map((d) => [d.playerId, d]));
  const numeros = numerosDaPartida(partida);
  if (notas.size === 0) return null;

  return (
    <section className="cartao pilha fim-desempenho">
      <div className="entre">
        <span className="rotulo">desempenho</span>
        <span className="fraco fim-legenda">da vitória à primeira queda</span>
      </div>

      <ol className="fim-lista">
        {ordem.map((id, i) => {
          const jogador = retrato.players.find((p) => p.id === id);
          const d = notas.get(id);
          const n = numeros.get(id);
          if (!jogador || !d || !n) return null;
          const { cor, rotulo } = CORES[d.faixa];
          const vidas = partida.lives[id];
          const abandonou = saiu.has(id);

          return (
            /* O fundo é `--poco`, CHAPADO, em toda linha — inclusive a de quem
               venceu e a de quem é você, que se marcam por BORDA. As quatro
               cores de nota são medidas contra `--poco`
               (`desempenho-cores.test.ts`); um fundo tingido por cima derruba
               o vermelho da nota baixa para 4,3:1. */
            <li
              key={id}
              className={[
                'cartao cartao--poco fim-jogador',
                d.venceu ? 'fim-jogador--venceu' : '',
                id === eu ? 'fim-jogador--eu' : '',
              ].join(' ')}
            >
              <Posicao lugar={i + 1} />
              <Avatar avatar={jogador.avatar} tamanho={36} />

              <div className="fim-jogador-quem">
                <div className="fim-jogador-nome">
                  <span>{jogador.nickname}</span>
                  {id === eu && (
                    <>
                      <span className="sr-only"> · </span>
                      <span className="etiqueta etiqueta--acento">você</span>
                    </>
                  )}
                </div>
                <div className="fim-jogador-estado">
                  <Icone
                    nome={abandonou ? 'sair' : vidas ? 'coracao' : 'caveira'}
                    tamanho={13}
                    traco={2}
                    className={!abandonou && vidas ? 'fim-jogador-vida' : undefined}
                  />
                  <span>
                    {abandonou
                      ? 'abandonou'
                      : vidas ? `${vidas} de vida` : 'eliminado'}
                    {d.venceu && ' · venceu'}
                  </span>
                </div>
              </div>

              {/* Número E palavra, os dois na cor da faixa. Cor nunca é o
                  único canal (RNF-031). */}
              <div className="fim-jogador-nota" style={{ color: cor }}>
                <span className="sr-only">nota </span>
                <span className="fim-nota-numero numero">{d.nota.toFixed(1)}</span>
                <span className="fim-nota-faixa">{rotulo}</span>
              </div>

              {/* `dt` antes de `dd` no DOM, como o HTML exige; o CSS inverte os
                  dois na tela, para o número vir por cima do rótulo. */}
              <dl className="fim-jogador-numeros">
                <div>
                  <dt>em cheio</dt>
                  <dd className={n.acertos > 0 ? 'numero' : 'numero fim-numero--apagado'}>
                    {n.acertos}/{n.jogadas}
                  </dd>
                </div>
                {/* Quanto a aposta ficou longe, em média, por rodada. Zero é
                    pontaria perfeita; 1,0 é errar por uma mão toda rodada. */}
                <div>
                  <dt>erro médio</dt>
                  <dd className="numero">{n.erroMedio.toFixed(1)}</dd>
                </div>
                {/* O tombo isolado que uma média esconde: errar por 4 numa
                    rodada e acertar o resto dá média baixa e custou 4 vidas. */}
                <div>
                  <dt>pior rodada</dt>
                  <dd className={n.pior >= 3 ? 'numero fim-numero--tombo' : n.pior === 0 ? 'numero fim-numero--apagado' : 'numero'}>
                    {n.pior === 0 ? '—' : `−${n.pior}`}
                  </dd>
                </div>
              </dl>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/**
 * O lugar na classificação. Pódio ganha medalha desenhada; o resto, o número.
 *
 * A medalha é SVG e não emoji: 🥇 muda de desenho a cada plataforma e some em
 * fonte que não tem o glifo. E ela nunca substitui o número — o algarismo fica
 * DENTRO da medalha, então quem não distingue ouro de bronze lê a posição do
 * mesmo jeito (RNF-031: cor nunca é o único canal).
 *
 * Exportada porque o histórico do perfil (`PerfilPublico.tsx`) mostra a
 * colocação de cada partida com o mesmo desenho: duas medalhas diferentes para
 * dizer "2º lugar" seriam dois vocabulários.
 */
export function Posicao({ lugar }: { lugar: number }) {
  if (lugar > 3) {
    return <span className="fim-posicao numero">{lugar}</span>;
  }

  // Ouro, prata, bronze. Cores cruas mesmo: são metais, não papéis do tema, e
  // não mudam com ele. O ouro é o da marca (`--ouro`/`--ouro-claro`). A tinta
  // do algarismo passa de 4,5:1 sobre o corpo de cada uma — o bronze antigo
  // (#33200f sobre #a4663a) dava 3,4.
  const { aro, corpo, tinta, fita } = [
    { aro: '#f3c873', corpo: '#e0a33a', tinta: '#2e1d03', fita: '#b0791f' },
    { aro: '#eef1f5', corpo: '#b4bac4', tinta: '#22262d', fita: '#7c8493' },
    { aro: '#e9ad7c', corpo: '#c47f4c', tinta: '#2a1606', fita: '#8f5529' },
  ][lugar - 1]!;

  return (
    <svg
      className="fim-medalha"
      width="26" height="30" viewBox="0 0 26 30"
      role="img"
      aria-label={`${lugar}º lugar`}
    >
      {/* A fita: duas pontas que descem por trás do disco. */}
      <path d="M6.5 0h5l3 9.5-5 1.5z" fill={fita} />
      <path d="M19.5 0h-5l-3 9.5 5 1.5z" fill={fita} opacity="0.78" />
      <circle cx="13" cy="19" r="9.75" fill={corpo} stroke={aro} strokeWidth="1.5" />
      <circle cx="13" cy="19" r="6.9" fill="none" stroke={aro} strokeWidth="0.75" opacity="0.6" />
      <text
        x="13" y="19.4" fill={tinta} fontSize="10.5" fontWeight="700"
        textAnchor="middle" dominantBaseline="central"
      >
        {lugar}
      </text>
    </svg>
  );
}
