import { useEffect, useRef, useState } from 'react';
import { LIMITS } from '@fdp/protocol';
import { deveAvisarVez, fracaoDaBarra, intervaloDoTique, urgenciaDoTique, verPrazo } from '../avisos';
import type { PrazoVisto } from '../avisos';
import { tocarSuaVez, tocarTique } from '../som';
import { Carta } from '../components/Carta';
import { Chat } from '../components/Chat';
import { Historico } from '../components/Historico';
import { Assistindo } from '../components/Assistindo';
import { Plateia } from '../components/Plateia';
import { Anfitriao } from '../components/Anfitriao';
import { useTelaLarga } from '../telaLarga';
import { Feltro } from '../components/Feltro';
import { Vidas } from '../components/Vidas';
import { Icone } from '../components/Icone';
import type { Retrato, PlayerView } from '../state/tipos';

export function Mesa({ retrato, eu, partida, selecionada, aoSelecionar, aoApostar, aoJogar, aoAbrirRegras, aoEnviarChat, preJogada, aoPreJogar, aoAbrirPerfil, aoSilenciar, aoExpulsar, mudos, aoAlternarMudo }: {
  retrato: Retrato;
  eu: string;
  partida: PlayerView;
  selecionada: string | null;
  aoSelecionar: (cardId: string | null) => void;
  aoApostar: (valor: number) => void;
  aoJogar: (cardId: string) => void;
  aoAbrirRegras: () => void;
  aoEnviarChat: (texto: string) => void;
  preJogada: string | null;
  aoPreJogar: (id: string | null) => void;
  aoAbrirPerfil?: ((slug: string) => void) | undefined;
  aoSilenciar?: ((playerId: string, silenciado: boolean) => void) | undefined;
  aoExpulsar?: ((playerId: string) => void) | undefined;
  /** Silenciar para mim (plano 03 §9.1): local, sem passar pelo servidor. */
  mudos?: Set<string> | undefined;
  aoAlternarMudo?: ((playerId: string) => void) | undefined;
}) {
  const nome = (id: string) => retrato.players.find((p) => p.id === id)?.nickname ?? '—';

  useAvisosSonoros(retrato, eu);
  const ausentes = new Set(retrato.pause?.absentPlayerIds ?? []);
  const minhaVez = partida.activePlayerId === eu;
  const pausada = retrato.status === 'PAUSADA';
  const larga = useTelaLarga();

  return (
    /*
     * Duas colunas em tela larga, uma no celular — e quem decide é o CSS.
     *
     * A mesma árvore serve os dois: o chat e o log entram na `mesa-lateral`,
     * que abaixo de 900 px é só mais um bloco empilhado no fim, exatamente
     * onde eles sempre estiveram. Nenhum componente é montado duas vezes e
     * nenhum estado se perde ao girar o aparelho.
     */
    <div className="mesa-layout">
      <div className="mesa-principal pilha">
      <Cabecalho partida={partida} retrato={retrato} aoAbrirRegras={aoAbrirRegras} />

      {/* O zoom do desktop (RF-08x).

          O feltro é desenhado para 360 px e tem a geometria MEDIDA em pixels —
          CA-362 defende a faixa onde o aviso "É A SUA VEZ!" cabe, contra os
          assentos e as cartas. Esticar a largura no monitor moveria tudo isso
          e ainda deixava a mesa achatada: os assentos espalhavam, mas cada um
          continuava com os mesmos 104 px.

          Por isso o zoom é `scale` sobre a largura de projeto, e não um layout
          fluido. O sistema de coordenadas de dentro fica intacto — o que o
          teste mede continua valendo, e no monitor a mesa cresce inteira, com
          carta, avatar e texto na mesma proporção.

          Na testa o palco reserva mais altura: o meu assento carrega a carta
          virada, e sem isso ele descia por cima da aposta. */}
      <div className={partida.isForeheadRound ? 'feltro-palco feltro-palco--testa' : 'feltro-palco'}>
        <div className="feltro-zoom">
          <Feltro retrato={retrato} eu={eu} partida={partida} aoAbrirPerfil={aoAbrirPerfil} />
          {/* Dentro do zoom: o aviso se posiciona em px do feltro e cresce
              junto com ele. Sobreposto — não desloca nada (ver `.aviso-vaza`). */}
          <AvisoDaVaza partida={partida} nome={nome} eu={eu} />
        </div>
      </div>

      {/* Logo abaixo do feltro, e não no fim: quem assiste está aqui para
          acompanhar as cartas, e elas precisam estar ao lado da mesa a que
          pertencem. Para quem joga, este componente não renderiza nada. */}
      <Plateia partida={partida} jogadores={retrato.players} />

      {/* A zona de ação tem a MESMA forma em todo estado — uma linha de
          contexto e um controle — para a mão, logo abaixo, não mudar de lugar
          a cada vez que a vez muda (ver `.mesa-acao`). Fica no DOM mesmo
          vazia: é ela que guarda o lugar. */}
      <div className="mesa-acao">
        {!pausada && minhaVez && partida.phase === 'APOSTAS' ? (
          <Apostas partida={partida} aoApostar={aoApostar} />
        ) : (
          <>
            <div className="mesa-acao-contexto">
              {!partida.isForeheadRound && <EmpateNaVaza partida={partida} />}
            </div>

            {!pausada && minhaVez && (
              <Jogar selecionada={selecionada} aoJogar={aoJogar} unica={partida.hand.length === 1} />
            )}

            {!pausada && !minhaVez && partida.activePlayerId && (
              <p className="recado mesa-vez">
                <Icone nome="relogio" tamanho={16} />
                <span>
                  {partida.phase === 'APOSTAS' ? 'Apostando: ' : 'Vez de '}
                  <b>{nome(partida.activePlayerId)}</b>
                </span>
              </p>
            )}
          </>
        )}
      </div>

      {partida.isForeheadRound && <FaixaTesta />}

      {!partida.isForeheadRound && partida.hand.length > 0 && (
        <Mao
          partida={partida}
          selecionada={selecionada}
          preJogada={preJogada}
          aoSelecionar={aoSelecionar}
          aoPreJogar={aoPreJogar}
          podeJogar={minhaVez && partida.phase === 'VAZAS'}
        />
      )}

      </div>

      <aside className="mesa-lateral pilha">
        {/* Aberto por padrão só quando tem lugar próprio: na lateral, fechado
            seria uma coluna vazia ao lado da mesa; no celular, aberto empurra
            a mão de cartas para fora da tela. */}
        <Chat
          mensagens={retrato.chat}
          eu={eu}
          aoEnviar={aoEnviarChat}
          inicialmenteAberto={larga}
          // Numa mesa de fila ninguém cala ninguém (RF-101): sobra o
          // esconder-para-mim, que não precisa de autoridade nenhuma.
          souHost={retrato.hostId === eu && retrato.origem === 'PRIVADA'}
          silenciados={new Set(retrato.players.filter((p) => p.silenciado).map((p) => p.id))}
          estouSilenciado={retrato.players.find((p) => p.id === eu)?.silenciado ?? false}
          aoSilenciar={aoSilenciar}
          mudos={mudos}
          aoAlternarMudo={aoAlternarMudo}
        />

        <Historico partida={partida} jogadores={retrato.players} eu={eu} />

        {/* Numa mesa de fila não há host com poderes (RF-101). O painel não
            fica desabilitado: some. Botão que existe e recusa ensina que o
            aplicativo está quebrado; botão que não existe não promete nada. */}
        {aoExpulsar && retrato.origem === 'PRIVADA' && (
          <Anfitriao
            jogadores={retrato.players}
            eu={eu}
            souHost={retrato.hostId === eu}
            aoExpulsar={aoExpulsar}
          />
        )}
      </aside>
    </div>
  );
}

function Cabecalho({ partida, retrato, aoAbrirRegras }: {
  partida: PlayerView; retrato: Retrato; aoAbrirRegras: () => void;
}) {
  const fase = partida.phase === 'APOSTAS' ? 'Fase de apostas' : 'Jogando as mãos';
  const daVez = partida.activePlayerId === retrato.match?.viewerId;
  const estavel = retrato.status !== 'PAUSADA';

  return (
    <div className="cartao mesa-cabecalho">
      <div className="mesa-cabecalho-topo">
        <div className="mesa-cabecalho-titulo">
          Rodada {partida.roundNumber} · {partida.cardsThisRound} {partida.cardsThisRound === 1 ? 'carta' : 'cartas'}
        </div>

        {/* Os `data-*` desta tela são ganchos da suíte E2E (CA-040, CA-041).

            O E2E precisa comparar mão, fase e vidas ANTES e DEPOIS de uma
            queda, e a alternativa a um atributo é procurar por texto ou por
            posição: nas duas o teste quebraria no dia em que alguém mexesse
            numa palavra — falhando por um motivo que não tem nada a ver com
            o que ele verifica.

            No celular o CSS a manda para uma linha própria, com a largura toda
            do cartão: ao lado do botão ela quebrava em duas quando a vez
            chegava, e a mesa descia 17 px. No monitor ela cabe ao lado do
            título, e a linha a menos vira altura de feltro. */}
        <div className="fraco mesa-cabecalho-fase" data-fase>
          {fase}{daVez ? ' · vez de você' : ''}
          {partida.phase !== 'APOSTAS' && !partida.isForeheadRound &&
            ` · mão ${partida.trickNumber} de ${partida.cardsThisRound}`}
        </div>

        {/* Ponto E palavra: cor sozinha não comunica estado (RF-026). */}
        <span className={estavel ? 'etiqueta' : 'etiqueta etiqueta--perigo'}>
          <span aria-hidden className="mesa-estado-ponto" />
          {estavel ? 'estável' : 'pausada'}
        </span>

        {/* Quem joga precisa saber que há plateia sem abrir o chat: quem
            assiste vê a mão de todo mundo (RJ-159), e isso muda o peso de um
            palpite vindo de fora. */}
        <Assistindo plateia={retrato.players.filter((p) => p.isSpectator)} />

        <button className="fantasma so-icone" onClick={aoAbrirRegras} aria-label="Abrir as regras">
          <Icone nome="menu" />
        </button>
      </div>

      <BarraDoTurno retrato={retrato} />
    </div>
  );
}

/**
 * Os dois avisos sonoros da vez: quando ela chega, e quando está acabando.
 *
 * Vive aqui, e não dentro da barra, porque o som não depende de a barra estar
 * na tela — e porque um efeito que toca som escondido dentro de um componente
 * de desenho é o tipo de coisa que ninguém acha depois.
 */
function useAvisosSonoros(retrato: Retrato, eu: string): void {
  const daVez = retrato.match?.activePlayerId ?? null;
  const anterior = useRef<string | null>(null);
  const prazo = retrato.phaseDeadline;
  // Mesma dedução de duração que a barra usa, e de propósito a mesma função:
  // com duas cópias da conta, o tique e a barra acabariam discordando sobre
  // quanto tempo resta, e o som avisaria de um aperto que a barra não mostra.
  const inicio = useRef<PrazoVisto>({ prazo: 0, total: 1 });

  useEffect(() => {
    if (deveAvisarVez(anterior.current, daVez, eu, retrato.status === 'PAUSADA')) tocarSuaVez();
    anterior.current = daVez;
  }, [daVez, eu, retrato.status]);

  useEffect(() => {
    if (prazo === null || daVez !== eu || retrato.status === 'PAUSADA') return;

    inicio.current = verPrazo(inicio.current, prazo, Date.now());

    let vivo = true;
    let timer: ReturnType<typeof setTimeout>;

    // O intervalo é recalculado a cada tique, e é isso que produz a
    // aceleração: um `setInterval` fixo daria um metrônomo, que não comunica
    // que o tempo está acabando.
    const proximo = () => {
      if (!vivo) return;
      const fracao = fracaoDaBarra(inicio.current, prazo, Date.now());
      const espera = intervaloDoTique(fracao);
      if (espera === null) { timer = setTimeout(proximo, 250); return; }
      if (fracao <= 0) return;
      tocarTique(urgenciaDoTique(fracao));
      timer = setTimeout(proximo, espera);
    };

    timer = setTimeout(proximo, 250);
    return () => { vivo = false; clearTimeout(timer); };
  }, [prazo, daVez, eu, retrato.status]);
}

/**
 * Timer como barra, nunca número em contagem (RF-027): mesma informação, muito
 * menos ansiedade. Some quando não há prazo — barra parada mente sobre o que
 * está acontecendo.
 */
function BarraDoTurno({ retrato }: { retrato: Retrato }) {
  const [agora, setAgora] = useState(Date.now());
  const prazo = retrato.phaseDeadline;

  /**
   * Quanto durava este prazo quando ele apareceu.
   *
   * A barra normalizava pelo prazo da APOSTA (45 s) sempre — então uma vez de
   * jogar carta (30 s) nascia em 67% e a vez de um bot (900 ms) nascia em 2%.
   * O cliente não recebe a duração, só o instante final; guardar o maior
   * restante já visto para cada prazo dá a duração sem inventar tabela de
   * fases, e funciona igual para prazo que ainda não existe hoje.
   *
   * Se a tela só vir o prazo no meio dele — depois de um resync, por exemplo —,
   * a barra começa cheia e esvazia até o fim. É o comportamento certo: ela
   * mostra o tempo que RESTA, não o que já passou.
   */
  const duracao = useRef<PrazoVisto>({ prazo: 0, total: 1 });
  if (prazo !== null) duracao.current = verPrazo(duracao.current, prazo, Date.now());

  useEffect(() => {
    if (prazo === null) return;
    const t = setInterval(() => setAgora(Date.now()), 250);
    return () => clearInterval(t);
  }, [prazo]);

  if (prazo === null || retrato.status === 'PAUSADA') {
    return <div className="mesa-barra mesa-barra--parada" />;
  }

  const fracao = fracaoDaBarra(duracao.current, prazo, agora);
  // Só o dono da vez precisa se apressar; para os outros a barra é informação,
  // não pressão. Sem isto a mesa inteira ficaria vermelha ao mesmo tempo.
  const minhaVez = retrato.match?.activePlayerId === retrato.match?.viewerId;
  const apertando = minhaVez && fracao <= 0.25;

  return (
    <div className="mesa-barra">
      <span
        className={apertando ? 'mesa-barra-tempo barra-apertando' : 'mesa-barra-tempo'}
        style={{ width: `${fracao * 100}%` }}
      />
    </div>
  );
}

/**
 * Quem levou a vaza, dito em palavras, no topo (`07` §2.4).
 *
 * Dispara pelo CRESCIMENTO de `resolvedTricks`, não pela fase: a última vaza
 * da rodada não passa por `RECOLHIMENTO` — vai direto ao acerto de contas — e
 * mesmo assim alguém a levou. Amarrar o aviso à fase deixaria justamente a
 * vaza que fecha a rodada sem anúncio.
 *
 * A referência inicial é a contagem no momento em que a tela monta, e não
 * zero: quem recarrega a página no meio da rodada não deve ver o anúncio de
 * uma vaza que já assistiu.
 */
function AvisoDaVaza({ partida, nome, eu }: {
  partida: PlayerView;
  nome: (id: string) => string;
  eu: string;
}) {
  const [aviso, setAviso] = useState<string | null>(null);
  const [saindo, setSaindo] = useState(false);
  // Só desenho: o empate não é vitória de ninguém, e não se veste de verde.
  const [empate, setEmpate] = useState(false);
  const vistas = useRef(partida.resolvedTricks.length);
  const rodada = useRef(partida.roundNumber);

  useEffect(() => {
    // Rodada nova zera a lista; isso não é vaza recolhida.
    if (partida.roundNumber !== rodada.current) {
      rodada.current = partida.roundNumber;
      vistas.current = partida.resolvedTricks.length;
      return;
    }
    if (partida.resolvedTricks.length <= vistas.current) return;
    vistas.current = partida.resolvedTricks.length;

    const ultima = partida.resolvedTricks[partida.resolvedTricks.length - 1];
    if (!ultima) return;

    setSaindo(false);
    setEmpate(ultima.winnerId === null);
    if (ultima.winnerId === null) {
      // Empate silencioso passa por bug (`07` §2.4): diz o valor e quem puxa.
      const puxa = ultima.nextLeaderId;
      setAviso(
        `Empate em ${ultima.annulledValue} — ninguém levou a mão.` +
        (puxa ? ` ${puxa === eu ? 'Você puxa' : `${nome(puxa)} puxa`} a próxima.` : ''),
      );
    } else {
      setAviso(ultima.winnerId === eu ? 'Você levou a mão' : `${nome(ultima.winnerId)} levou a mão`);
    }

    // Dois tempos: aos 2 s começa a sair, e só some do DOM quando a saída
    // termina. Desmontar direto cortaria a animação pela metade.
    const some = setTimeout(() => setSaindo(true), 2_000);
    const desmonta = setTimeout(() => setAviso(null), 2_220);
    return () => { clearTimeout(some); clearTimeout(desmonta); };
  }, [partida.resolvedTricks, partida.roundNumber, nome, eu]);

  if (aviso === null) return null;

  return (
    <div
      // `polite`: o resultado é anunciado sem cortar o que o leitor de tela
      // estiver falando (RNF-035).
      role="status"
      aria-live="polite"
      className={`aviso-vaza${empate ? ' aviso-vaza--empate' : ''}${partida.playerOrder.length >= 7 ? ' aviso-vaza--estreito' : ''}${saindo ? ' saindo' : ''}`}
    >
      <Icone nome={empate ? 'info' : 'check'} tamanho={16} traco={2.2} />
      <span>{aviso}</span>
    </div>
  );
}

/** A tela mais distintiva do jogo, e a que mais precisa de texto explícito. */
function FaixaTesta() {
  return (
    <div className="recado recado--acento mesa-testa">
      <Icone nome="olhoCortado" tamanho={18} />
      <span>
        <b>Rodada de testa.</b> Você não vê a sua carta — todos os outros veem.
        Aposte pela cara deles.
      </span>
    </div>
  );
}

/** O empate da mão em curso, na linha de contexto da zona de ação. */
function EmpateNaVaza({ partida }: { partida: PlayerView }) {
  const valor = partida.currentTrick?.annulledValue;
  if (valor === null || valor === undefined) return null;
  return (
    <>
      <Icone nome="info" tamanho={14} traco={2} />
      <span>Empate em {valor} — ninguém leva a mão.</span>
    </>
  );
}

function Apostas({ partida, aoApostar }: { partida: PlayerView; aoApostar: (v: number) => void }) {
  const opcoes = Array.from({ length: partida.cardsThisRound + 1 }, (_, i) => i);
  const testa = partida.cardsThisRound === 1;

  return (
    <>
      <div className="mesa-acao-contexto">
        <span className="rotulo">sua aposta</span>
      </div>
      {/* Gancho da suíte E2E: o rótulo do botão muda entre a rodada de testa
          ("Ganho"/"Perco") e as outras (números), e uma das opções pode estar
          PROIBIDA (RJ-051). O teste precisa de "aposte o que der", não de um
          rótulo. */}
      <div data-apostas className={testa ? 'mesa-apostas mesa-apostas--testa' : 'mesa-apostas'}>
        {opcoes.map((valor) => {
          const proibida = partida.forbiddenBet === valor;
          // Na testa, "Ganho"/"Perco" em vez de 1/0: é o que a pessoa está
          // realmente dizendo, e some a conta mental.
          const rotulo = testa ? (valor === 1 ? 'Ganho' : 'Perco') : String(valor);
          return (
            <button key={valor} disabled={proibida} onClick={() => aoApostar(valor)}>
              {rotulo}
              {proibida && <span className="mesa-aposta-proibido">proibido</span>}
            </button>
          );
        })}
      </div>
      {partida.forbiddenBet !== null && (
        // A regra mais peculiar do jogo. Ninguém pode descobri-la errando.
        <p className="recado">
          <Icone nome="cadeado" tamanho={16} />
          <span>
            Você é o último a apostar: {partida.forbiddenBet} está proibido porque a
            soma da mesa fecharia em {partida.cardsThisRound}. Alguém vai errar hoje.
          </span>
        </p>
      )}
    </>
  );
}

function Jogar({ selecionada, aoJogar, unica }: {
  selecionada: string | null;
  aoJogar: (id: string) => void;
  /** Só resta uma carta: ela sai sozinha, e o botão vira aviso. */
  unica: boolean;
}) {
  if (unica) {
    return (
      <p className="recado mesa-vez">
        <Icone nome="cartas" tamanho={16} />
        <span>Sua última carta — ela sai sozinha.</span>
      </p>
    );
  }
  return <JogarBotao selecionada={selecionada} aoJogar={aoJogar} />;
}

function JogarBotao({ selecionada, aoJogar }: { selecionada: string | null; aoJogar: (id: string) => void }) {
  return (
    <button
      className="grande com-icone mesa-jogar"
      disabled={!selecionada}
      onClick={() => selecionada && aoJogar(selecionada)}
    >
      {!selecionada && <Icone nome="baixo" tamanho={18} />}
      {selecionada ? 'Jogar esta carta' : 'Escolha uma carta abaixo'}
    </button>
  );
}

function Mao({ partida, selecionada, preJogada, aoSelecionar, aoPreJogar, podeJogar }: {
  partida: PlayerView;
  selecionada: string | null;
  preJogada: string | null;
  aoSelecionar: (id: string | null) => void;
  aoPreJogar: (id: string | null) => void;
  podeJogar: boolean;
}) {
  // Fora da vez, na fase de vazas, o toque deixa a carta engatilhada.
  const podePreJogar = !podeJogar && partida.phase === 'VAZAS' && partida.hand.length > 0;

  return (
    <div className="mesa-mao">
      <div className="entre">
        <span className="rotulo">suas cartas</span>
        {preJogada
          ? (
            <span className="fraco mesa-mao-dica--armada">
              <Icone nome="relogio" tamanho={14} traco={2} />
              sai sozinha na sua vez
            </span>
          )
          /* RJ-023: nenhuma carta fica desabilitada — todas são sempre jogáveis. */
          : <span className="fraco">{podePreJogar ? 'toque para deixar engatilhada' : 'toda carta é jogável'}</span>}
      </div>
      {/* `data-mao` é gancho da suíte E2E (`[data-mao] button`). A casa em
          volta de cada carta é o que faz o leque — ver `.mesa-mao-cartas`. */}
      <div data-mao className="mesa-mao-cartas">
        {partida.hand.map((carta) => {
          const engatilhada = preJogada === carta.id;
          return (
            <div key={carta.id} className="mesa-mao-carta">
              <Carta
                carta={carta}
                selecionada={selecionada === carta.id || engatilhada}
                rotulo={engatilhada
                  ? `${carta.rank} de ${carta.suit}, engatilhada para a sua vez`
                  : undefined}
                aoClicar={
                  podeJogar
                    ? () => aoSelecionar(selecionada === carta.id ? null : carta.id)
                    : podePreJogar
                      ? () => aoPreJogar(engatilhada ? null : carta.id)
                      : undefined
                }
              />
              {/* A marca é o que separa "escolhida" de "vai sair sozinha".
                  Sem ela, as duas se parecem e a segunda surpreende. */}
              {engatilhada && (
                <span aria-hidden className="mesa-mao-marca">
                  <Icone nome="relogio" tamanho={14} traco={2.4} />
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * O acerto de contas da rodada, com a conta à vista.
 *
 * `livesLost` vem do servidor e NÃO é recalculado aqui. Eu tinha escrito
 * `|fez − aposta|`, que acerta na rodada comum e erra na abortada (RJ-155),
 * onde ninguém perde vida — a tela mostraria débito que não houve.
 */
export function Resolucao({ partida, nome }: { partida: PlayerView; nome: (id: string) => string }) {
  const ultima = partida.history[partida.history.length - 1];
  if (!ultima) return null;

  const caiu = new Set(ultima.eliminatedThisRound);

  return (
    /*
     * `App.tsx` desenha isto DEPOIS da mesa inteira — no celular, embaixo do
     * chat e do histórico, fora da tela. `.mesa-acerto` o gruda no pé da
     * janela (`position: sticky`), por cima da zona de ação e da mão, que
     * nesta fase estão vazias: o momento de maior carga da partida (`07`
     * §2.4) aparece onde a pessoa está olhando, sem ela rolar.
     */
    <div className="cartao mesa-acerto">
      <div className="entre">
        <span className="rotulo">rodada {ultima.roundNumber} · acerto de contas</span>
        {ultima.aborted && <span className="fraco">rodada abortada</span>}
      </div>

      {partida.playerOrder.map((id) => {
        const aposta = ultima.bets[id];
        if (aposta === undefined) return null;
        const fez = ultima.tricksWon[id] ?? 0;
        const perdeu = ultima.livesLost[id] ?? 0;
        const fora = caiu.has(id);

        return (
          <div key={id} className="mesa-acerto-jogador">
            {/* Três canais em cada linha, nunca só a cor (RNF-031): o ícone
                (check, coração, caveira), a palavra e o tom. */}
            <div className={perdeu > 0 ? 'mesa-acerto-linha mesa-acerto-linha--perdeu' : 'mesa-acerto-linha'}>
              <span aria-hidden className="mesa-acerto-marca">
                <Icone nome={fora ? 'caveira' : perdeu > 0 ? 'coracao' : 'check'} tamanho={14} traco={2.4} />
              </span>
              <span className="mesa-acerto-nome">{nome(id)}</span>
              <span className="mesa-acerto-conta">
                apostou {aposta} · fez {fez}
              </span>
              <span className="mesa-acerto-saldo">
                {perdeu > 0 ? `−${perdeu} ${perdeu === 1 ? 'vida' : 'vidas'}` : 'acertou'}
              </span>
            </div>

            {/* Eliminação tem peso próprio: alguém saiu do jogo, e isso não pode
                passar como mais uma linha de tabela. */}
            {fora && (
              <div className="recado recado--perigo mesa-acerto-fora">
                <Icone nome="caveira" tamanho={16} />
                <span><b>{nome(id)}</b> zerou as vidas e está fora.</span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
