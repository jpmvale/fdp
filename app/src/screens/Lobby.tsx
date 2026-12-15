import { useEffect, useState } from 'react';
import { LIMITS, type BotDifficulty } from '@fdp/protocol';
import { CartaoJogador } from '../components/CartaoJogador';
import { Chat } from '../components/Chat';
import { Icone, type NomeDoIcone } from '../components/Icone';
import { linkDoConvite } from '../convite';
import type { PublicPlayer, Retrato } from '../state/tipos';

/** Só as que hoje jogam diferente. As outras duas ainda não existem. */
const DIFICULDADES: { valor: BotDifficulty; rotulo: string; explica: string }[] = [
  { valor: 'FACIL', rotulo: 'Fácil', explica: 'Aposta e joga no chute, sem olhar as cartas.' },
  { valor: 'MEDIO', rotulo: 'Médio', explica: 'Aposta pela força das cartas e segura carta alta.' },
  { valor: 'DIFICIL', rotulo: 'Difícil', explica: 'Conta as cartas que já saíram e joga para a aposta que fez.' },
  { valor: 'REALISTA', rotulo: 'Realista', explica: 'Lê as apostas da mesa e mede o risco de cada carta. Ganha da maioria.' },
];

/**
 * O lobby: do link até jogando em menos de 45 s — é aqui que isso se ganha ou
 * se perde.
 *
 * A ordem dos blocos é a ordem das perguntas de quem chega: **como chamo
 * gente** (o convite), **quem está aqui** (a mesa), e **o que falta para
 * começar** (a barra de baixo, que não sai do alcance). O resto — conversa,
 * trocar de cara, regras, ir embora — existe e fica quieto.
 *
 * Antes eram onze blocos de mesmo peso numa pilha, com "Estou pronto" e
 * "Começar a partida" no FIM de uma tela que rola, abaixo de "Sair da mesa".
 */
export function Lobby({ retrato, eu, aoIniciar, aoExpulsar, aoAdicionarBot, aoRemoverBot, aoAbrirPerfil, aoAbrirRegras, aoSair, aoEnviarChat, aoAssistir, aoDarPronto, aoSilenciar, mudos, aoAlternarMudo }: {
  retrato: Retrato;
  eu: string;
  aoIniciar: () => void;
  aoExpulsar: (playerId: string) => void;
  aoAdicionarBot: (dificuldade: BotDifficulty) => void;
  aoRemoverBot: (playerId: string) => void;
  aoAbrirPerfil: () => void;
  aoAbrirRegras: () => void;
  aoSair: () => void;
  aoEnviarChat: (texto: string) => void;
  aoAssistir: (assistir: boolean) => void;
  aoDarPronto: (pronto: boolean) => void;
  aoSilenciar: (playerId: string, silenciado: boolean) => void;
  /** Silenciar para mim (plano 03 §9.1): local, sem passar pelo servidor. */
  mudos?: Set<string> | undefined;
  aoAlternarMudo?: ((playerId: string) => void) | undefined;
}) {
  const [dificuldade, setDificuldade] = useState<BotDifficulty>('MEDIO');
  const jogadores = retrato.players.filter((p) => !p.isSpectator);
  const plateia = retrato.players.filter((p) => p.isSpectator);
  const souHost = retrato.hostId === eu;
  const assistindo = plateia.some((p) => p.id === eu);
  const mesaCheia = jogadores.length >= LIMITS.maxPlayers;
  const plateiaCheia = plateia.length >= LIMITS.maxSpectators;
  const bots = jogadores.filter((p) => p.bot);
  const cabeMaisBot = bots.length < LIMITS.maxBots && jogadores.length < LIMITS.maxPlayers;
  const suficiente = jogadores.length >= LIMITS.minPlayers;
  // Uma pessoa sentada, no mínimo. `maxBots` = `maxPlayers - 1` deixou de
  // bastar quando virou possível sair da mesa sem sair da sala (RF-083): dois
  // bots sentados e o único humano assistindo passavam nas duas contagens.
  const alguemJogando = jogadores.some((p) => !p.bot);

  // RF-094. Bot nasce pronto, então quem falta é sempre gente.
  const euPronto = jogadores.find((p) => p.id === eu)?.pronto ?? false;
  const faltamProntos = jogadores.filter((p) => !p.pronto);
  const todosProntos = faltamProntos.length === 0;
  const podeComecar = suficiente && alguemJogando && todosProntos;
  // `/j/CÓDIGO` e não `?sala=`: é o formato que o servidor reconhece para
  // escrever o cartão do link (RF-107), e é mais curto de ler em voz alta.
  // O formato antigo continua entrando — ver `convite.ts`.
  const convite = linkDoConvite(location.origin, retrato.code);

  /**
   * O retorno do "Copiar convite" (RF-022).
   *
   * O clique não dava sinal nenhum: a área de transferência é invisível, e a
   * pessoa tocava três vezes sem saber se tinha copiado. Agora o botão troca o
   * ícone e uma etiqueta confirma, por dois segundos.
   *
   * A confirmação é OTIMISTA — aparece no toque, antes de a promessa resolver —
   * e se desdiz se a cópia falhar. Falha de verdade acontece: fora de HTTPS
   * (alguém abrindo pelo IP da rede de casa) `navigator.clipboard` nem existe.
   */
  const [copia, setCopia] = useState<'parada' | 'copiado' | 'falhou'>('parada');
  useEffect(() => {
    if (copia === 'parada') return;
    const t = setTimeout(() => setCopia('parada'), 2200);
    return () => clearTimeout(t);
  }, [copia]);

  const copiar = () => {
    const area = navigator.clipboard as Clipboard | undefined;
    if (!area) { setCopia('falhou'); return; }
    setCopia('copiado');
    area.writeText(convite).catch(() => setCopia('falhou'));
  };

  // `07` §2.3: "copiar link (e `navigator.share` quando disponível)". No
  // celular é a folha do sistema — o caminho mais curto até o grupo. Só vira
  // botão onde existe: no desktop quase nunca existe, e botão que não faz nada
  // é pior que botão nenhum.
  const podeCompartilhar = typeof (navigator as Partial<Navigator>).share === 'function';
  const compartilhar = () => {
    // Fechar a folha sem escolher ninguém rejeita a promessa (`AbortError`):
    // não é erro, é desistência.
    navigator.share({ title: 'FDP', url: convite }).catch(() => undefined);
  };

  // `07` §2.3: sem gente suficiente a tela EMPURRA para o convite, e não
  // apenas informa "1 de 8". Com a mesa formada o cartão volta a ser só
  // referência, e a ação principal desce para a barra.
  const faltaGente = !suficiente;
  const vagas = LIMITS.maxPlayers - jogadores.length;
  const host = retrato.players.find((p) => p.id === retrato.hostId);
  const rotuloDificuldade = DIFICULDADES.find((d) => d.valor === dificuldade);

  /**
   * O que falta para a partida começar — dito junto dos botões, e não depois
   * deles: um botão desligado sem o motivo ao lado lê como defeito.
   */
  let motivo: { icone: NomeDoIcone; texto: string } | null;
  if (!souHost) {
    motivo = {
      icone: 'relogio',
      texto: todosProntos
        ? `Esperando ${host?.nickname ?? 'o host'} começar.`
        : `Faltam ${faltamProntos.length} ${faltamProntos.length === 1 ? 'pessoa' : 'pessoas'} dar pronto.`,
    };
  } else if (!suficiente) {
    motivo = { icone: 'pessoas', texto: `Falta gente: são precisos ${LIMITS.minPlayers} para começar.` };
  } else if (!alguemJogando) {
    // O servidor também recusa, com `SO_BOTS_NA_MESA`. Aqui é para a recusa
    // não CHEGAR: um botão que aceita o toque e devolve erro vermelho é pior
    // que um botão desligado que diz o que fazer.
    motivo = { icone: 'robo', texto: 'Só há bots na mesa. Sente-se para a partida começar.' };
  } else if (!todosProntos) {
    // Dizer QUEM falta, e não "aguardando jogadores". Sem os nomes, a espera
    // vira adivinhação e o host acaba expulsando quem não devia.
    motivo = { icone: 'relogio', texto: `Falta ${faltamProntos.map((p) => p.nickname).join(', ')} dar pronto.` };
  } else {
    motivo = null;
  }

  /** Uma linha de gente: o cartão e, para o host, o que ele pode fazer com ela. */
  const linha = (p: PublicPlayer, sentado: boolean) => (
    <li key={p.id} className="lobby-linha">
      <CartaoJogador
        jogador={p}
        partida={null}
        souEu={p.id === eu}
        /* O host pode estar assistindo: ele vira espectador e só passa a mesa
           se houver outra PESSOA para recebê-la. Sem a marca na plateia, a
           sala pareceria não ter dono. */
        ehHost={retrato.hostId === p.id}
        ausente={false}
      />

      {/* RF-095: silenciar. Só para gente — bot não fala. O estado ligado
          troca o ÍCONE além da cor: alto-falante cortado é quem está calado. */}
      {sentado && souHost && p.id !== eu && !p.bot && (
        <button
          className="sutil so-icone lobby-calar"
          aria-pressed={p.silenciado}
          aria-label={p.silenciado
            ? `Devolver a voz a ${p.nickname}`
            : `Silenciar ${p.nickname} no chat`}
          onClick={() => aoSilenciar(p.id, !p.silenciado)}
        >
          <Icone nome={p.silenciado ? 'somMudo' : 'som'} />
        </button>
      )}

      {souHost && p.id !== eu && (
        <button
          className="sutil so-icone lobby-tirar"
          aria-label={sentado && p.bot ? `Tirar ${p.nickname} da mesa` : `Expulsar ${p.nickname}`}
          onClick={() => (sentado && p.bot ? aoRemoverBot(p.id) : aoExpulsar(p.id))}
        >
          <Icone nome="fechar" tamanho={18} />
        </button>
      )}
    </li>
  );

  return (
    <div className="pilha lobby">
      <div className={faltaGente ? 'cartao cartao--destaque lobby-convite' : 'cartao lobby-convite'}>
        <div className="entre lobby-cabeca">
          <span className="rotulo">código da sala</span>
          {/* Sempre no DOM, vazio: é região viva, e leitor de tela só anuncia
              o que muda DENTRO de uma região que já existia. */}
          <span role="status" className="lobby-copia">
            {copia === 'copiado' && (
              <span className="etiqueta etiqueta--sucesso">
                <Icone nome="check" tamanho={12} traco={2.5} />
                link copiado
              </span>
            )}
            {copia === 'falhou' && (
              <span className="etiqueta etiqueta--perigo">
                <Icone nome="alerta" tamanho={12} traco={2.25} />
                não deu para copiar
              </span>
            )}
          </span>
        </div>

        {/* `data-codigo` é para a suíte E2E.

            Um atributo a mais no HTML, e é mais barato que a alternativa: o
            E2E teria de achar o código por classe de estilo ou por posição, e
            nas duas o teste quebraria no dia em que alguém mexesse no
            espaçamento — falhando por um motivo que não tem nada a ver com o
            que ele verifica.

            Uma peça por letra, e nada além das letras aqui dentro: a suíte lê
            o `textContent` deste elemento e espera o código, só ele. As peças
            dividem a largura (`flex: 1`) em vez de terem tamanho fixo — a 200%
            de zoom o código de largura fixa empurrava o "Copiar convite" 61 px
            para fora da tela (CA-144). */}
        <span data-codigo={retrato.code} className="lobby-codigo">
          {[...retrato.code].map((letra, i) => (
            <span key={i} className="lobby-letra">{letra}</span>
          ))}
        </span>

        <div className="lobby-convidar">
          <button
            className={[
              'com-icone lobby-copiar',
              faltaGente ? 'grande' : 'fantasma',
              copia === 'copiado' ? 'lobby-copiar--feito' : '',
            ].join(' ')}
            onClick={copiar}
          >
            <Icone nome={copia === 'copiado' ? 'check' : 'link'} />
            Copiar convite
          </button>
          {podeCompartilhar && (
            <button
              className={faltaGente ? 'fantasma so-icone grande' : 'fantasma so-icone'}
              aria-label="Compartilhar convite"
              onClick={compartilhar}
            >
              <Icone nome="compartilhar" />
            </button>
          )}
        </div>

        <p className="fraco">
          Quem receber o link entra direto — sem conta, sem instalar nada.
        </p>
      </div>

      <div className="cartao lobby-mesa">
        <div className="entre lobby-cabeca">
          <span className="rotulo">na mesa</span>
          <span className="fraco numero">{jogadores.length} de {LIMITS.maxPlayers}</span>
        </div>

        <ul className="lobby-lista">
          {jogadores.map((p) => linha(p, true))}
        </ul>

        {/* Os lugares vagos, desenhados: "4 de 8" lido de relance, sem ler.
            Uma fileira só, e não uma linha por lugar — sete linhas vazias
            empurrariam o resto da tela dois palmos para baixo no celular.
            Decoração: a contagem acima já diz o mesmo em palavras. */}
        {vagas > 0 && (
          <div className="lobby-vagas" aria-hidden>
            {Array.from({ length: vagas }, (_, i) => (
              <span key={i} className="lobby-vaga">
                <Icone nome="pessoa" tamanho={16} />
              </span>
            ))}
          </div>
        )}

        {/* RF-083: trocar de lado sem sair da sala.
            Ficava faltando os dois caminhos. Quem entrou cedo demais ocupava um
            lugar sem querer e só se livrava dele saindo; e quem chegou no meio da
            partida anterior continuava na plateia sem jeito de sentar.

            Mora AQUI, no rodapé do cartão da mesa, porque é sobre o lugar à
            mesa — levantar dele ou ocupá-lo. Levantar é raro (`sutil`); sentar
            é o que quem está de pé veio fazer (`fantasma`). */}
        <div className="lobby-rodape">
          <button
            className={assistindo ? 'fantasma com-icone' : 'sutil com-icone'}
            disabled={assistindo ? mesaCheia : plateiaCheia}
            onClick={() => aoAssistir(!assistindo)}
          >
            <Icone nome={assistindo ? 'cadeira' : 'olho'} tamanho={18} />
            {assistindo ? 'Sentar à mesa' : 'Só assistir'}
          </button>
          {assistindo && mesaCheia && (
            <p className="fraco">
              A mesa está cheia: são {LIMITS.maxPlayers} no máximo.
            </p>
          )}
          {!assistindo && plateiaCheia && (
            <p className="fraco">
              A plateia está cheia: são {LIMITS.maxSpectators} no máximo.
            </p>
          )}
        </div>
      </div>

      {/* A plateia só aparece quando existe: um cartão vazio dizendo "0 de 4"
          em toda sala ocuparia espaço para informar que não há informação. */}
      {plateia.length > 0 && (
        <div className="cartao lobby-plateia">
          <div className="entre lobby-cabeca">
            <span className="rotulo">assistindo</span>
            <span className="fraco numero">{plateia.length} de {LIMITS.maxSpectators}</span>
          </div>
          <ul className="lobby-lista">
            {plateia.map((p) => linha(p, false))}
          </ul>
          <p className="fraco lobby-nota">
            <Icone nome="olho" tamanho={16} />
            <span>
              Quem assiste vê as cartas de todo mundo e pode falar no chat — as
              mensagens saem marcadas.
            </span>
          </p>
        </div>
      )}

      {souHost && (
        <div className="cartao lobby-bots">
          <div className="entre lobby-cabeca">
            <span className="rotulo">jogar com bots</span>
            <span className="fraco numero">{bots.length} de {LIMITS.maxBots}</span>
          </div>

          {/* Quatro numa fila a partir de 360 px, com o rótulo em 13: em 15,
              "Realista" não cabia nos ~70 px que sobram para cada opção. Abaixo
              de 360 (e é onde o zoom de 200% cai) volta a ser 2×2 — ver
              `.lobby-dificuldades`. */}
          <div
            role="radiogroup"
            aria-label="dificuldade do bot"
            className="segmentado lobby-dificuldades"
          >
            {DIFICULDADES.map((d) => (
              <button
                key={d.valor}
                role="radio"
                aria-checked={d.valor === dificuldade}
                onClick={() => setDificuldade(d.valor)}
              >
                {d.rotulo}
              </button>
            ))}
          </div>

          <p className="fraco lobby-explica">{rotuloDificuldade?.explica}</p>

          <button
            className="fantasma com-icone"
            disabled={!cabeMaisBot}
            onClick={() => aoAdicionarBot(dificuldade)}
          >
            <Icone nome="mais" tamanho={18} />
            Sentar um bot {rotuloDificuldade?.rotulo.toLowerCase()}
          </button>

          {!cabeMaisBot && (
            <p className="fraco">
              {bots.length >= LIMITS.maxBots
                ? 'Sete bots é o teto: uma mesa só de bot não é jogo.'
                : 'A mesa está cheia.'}
            </p>
          )}
        </div>
      )}

      <Chat
        mensagens={retrato.chat}
        eu={eu}
        aoEnviar={aoEnviarChat}
        souHost={souHost}
        silenciados={new Set(retrato.players.filter((p) => p.silenciado).map((p) => p.id))}
        estouSilenciado={retrato.players.find((p) => p.id === eu)?.silenciado ?? false}
        aoSilenciar={aoSilenciar}
        mudos={mudos}
        aoAlternarMudo={aoAlternarMudo}
      />

      {/* O que raramente se toca, junto e sem contorno: três atalhos numa
          fileira, ícone em cima e rótulo embaixo. Lado a lado em botões de
          texto, "Trocar apelido e cara" quebrava em duas linhas tortas e os
          três, empilhados, pesavam tanto quanto "Começar a partida". */}
      <div className="lobby-atalhos">
        <button className="sutil" onClick={aoAbrirPerfil}>
          <Icone nome="lapis" />
          <span>Trocar apelido e cara</span>
        </button>
        <button className="sutil" onClick={aoAbrirRegras}>
          <Icone nome="ajuda" />
          <span>Como se joga</span>
        </button>
        {/* RF-025: toda tela tem saída explícita. Sem isto, entrar numa sala era
            um caminho de mão única — só fechando a aba, o que o servidor leria
            como queda e faria a mesa esperar por quem não vai voltar. */}
        <button className="sutil" onClick={aoSair}>
          <Icone nome="sair" />
          <span>Sair da mesa</span>
        </button>
      </div>

      {/* A barra de ação: gruda no pé da tela (`.lobby-barra`).

          As duas coisas que fazem a partida começar — o meu pronto e o
          "Começar" do host — ficam sempre ao alcance do polegar, com o motivo
          de estarem desligadas logo acima. */}
      <div className="lobby-barra">
        {motivo && (
          <p className="lobby-motivo">
            <Icone nome={motivo.icone} tamanho={16} />
            <span>{motivo.texto}</span>
          </p>
        )}

        {(!assistindo || souHost) && (
          <div className={!assistindo && souHost ? 'lobby-acoes lobby-acoes--duas' : 'lobby-acoes'}>
            {/* RF-094: o próprio pronto, para quem está sentado.
                Vem ANTES do botão do host, porque é o passo que vem antes — e
                porque o host também precisa dar o dele.

                É a ação principal enquanto não foi dada. Com a mesa ainda sem
                gente, quem manda é o convite lá em cima, e este espera quieto:
                uma ação principal por tela. */}
            {!assistindo && (
              <button
                className={[
                  'grande lobby-pronto',
                  euPronto ? 'lobby-pronto--dado' : faltaGente ? 'fantasma' : '',
                ].join(' ')}
                onClick={() => aoDarPronto(!euPronto)}
                aria-pressed={euPronto}
              >
                {euPronto ? (
                  <>
                    <Icone nome="check" traco={2.25} />
                    <span className="lobby-pronto-texto">
                      <span>Pronto</span>
                      <span className="lobby-pronto-traco"> — </span>
                      <span className="lobby-pronto-dica">tocar para desmarcar</span>
                    </span>
                  </>
                ) : 'Estou pronto'}
              </button>
            )}

            {souHost && (
              <button
                className="grande lobby-comecar"
                disabled={!podeComecar}
                onClick={aoIniciar}
              >
                Começar a partida
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
