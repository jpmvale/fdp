import { Avatar } from './Avatar';
import { Icone } from './Icone';
import { Carta } from './Carta';
import { cartasDoJogador } from '../plateia';
import type { PlayerView, PublicPlayer } from '../state/tipos';

/**
 * A mesa aberta, para quem está assistindo (RJ-159).
 *
 * **Por que um painel e não as cartas no assento.** O assento tem 84 px e uma
 * carta `mini` tem 30: três cabem, sete não. Sobrepô-las em leque deixaria uns
 * 10 px visíveis de cada uma, que não é largura para ler um naipe — e o
 * espectador é justamente quem está ali para acompanhar as cartas.
 *
 * O feltro fica **idêntico** ao de quem joga, e isso é metade da ideia: quem
 * assiste vê a mesma partida que os outros veem, mais um painel. Se as cartas
 * aparecessem nos assentos, o espectador e o jogador estariam olhando para
 * duas mesas diferentes, e comentar uma jogada ficaria confuso para os dois.
 */
export function Plateia({ partida, jogadores }: {
  partida: PlayerView;
  jogadores: PublicPlayer[];
}) {
  // Só para quem assiste, e só quando há o que mostrar. Para quem joga,
  // `allHands` chega VAZIO do servidor — não é a tela que esconde.
  if (!partida.isSpectator) return null;

  // A ordem é a da mesa, e não a do objeto: `playerOrder` é a ordem em que se
  // joga, e é por ela que a pessoa acompanha quem vem depois de quem.
  const linhas = partida.playerOrder
    .map((id) => ({ id, ...cartasDoJogador(partida, id), nome: jogadores.find((p) => p.id === id) }))
    .filter((l) => l.naMao.length > 0 || l.jogadas.length > 0);

  if (linhas.length === 0) return null;

  return (
    <div className="cartao pilha plateia">
      <div className="entre">
        <span className="rotulo">as cartas de todos</span>
        <span className="fraco plateia-legenda">
          na mão · <span style={{ opacity: 0.45 }}>jogadas</span>
        </span>
      </div>

      {linhas.map(({ id, naMao, jogadas, nome }) => (
        /* Nome em cima, cartas embaixo. Lado a lado, a coluna do nome tinha
           120 px e a conta "2 na mão · 2 jogadas" só cabia nela em 9 px —
           abaixo do piso de leitura. Empilhado, o nome tem a largura toda e as
           cartas também. */
        <div key={id} className="plateia-jogador">
          <div className="plateia-quem">
            {nome && <Avatar avatar={nome.avatar} tamanho={20} />}
            <span className="plateia-nome">
              {/* A vez de quem é continua marcada aqui: quem assiste acompanha
                  a ordem tanto quanto quem joga. */}
              {partida.activePlayerId === id && (
                <Icone nome="avancar" tamanho={11} traco={3} className="feltro-assento-seta" />
              )}
              {nome?.nickname ?? '—'}
            </span>
            {/* A conta em números, para não depender de contar retângulos. */}
            <span className="fraco plateia-conta">
              {naMao.length} na mão · {jogadas.length} {jogadas.length === 1 ? 'jogada' : 'jogadas'}
            </span>
          </div>

          {/* Rola na horizontal em vez de espremer: sete cartas `mini` na mão
              mais as jogadas passam dos 300 px de uma tela de 360. Espremer
              devolveria o mesmo problema que fez este painel existir. */}
          <div className="plateia-cartas">
            {/* O que AINDA dá para fazer vem primeiro, e é a informação que
                interessa a quem acompanha: o que já saiu é história. */}
            {naMao.map((c) => (
              <Carta key={c.id} carta={c} tamanho="mini" rotulo={`${nome?.nickname ?? ''} · ${c.rank} · na mão`} />
            ))}

            {jogadas.length > 0 && naMao.length > 0 && (
              // Separador, e não só a opacidade: opacidade sozinha some numa
              // tela clara, e "meio apagado" não diz o que a diferença
              // significa (`08` §2 — nunca só a cor).
              <span aria-hidden className="plateia-separador" />
            )}

            {jogadas.map(({ carta, mao }) => (
              <span key={carta.id} className="plateia-jogada">
                <span style={{ display: 'block', opacity: 0.4, filter: 'saturate(0.5)' }}>
                  <Carta
                    carta={carta}
                    tamanho="mini"
                    rotulo={`${nome?.nickname ?? ''} · ${carta.rank} · jogada na mão ${String(mao)}`}
                  />
                </span>
                {/* O número da mão em que ela saiu. É o que responde "quando",
                    e sem ele as jogadas viram um monte indistinto assim que
                    passam de duas. */}
                <span aria-hidden className="plateia-mao numero">{mao}</span>
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
