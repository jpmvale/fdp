import { Icone } from '../components/Icone';
import type { PlayerView, Retrato } from '../state/tipos';

/**
 * Log da partida (RF-016): o que aconteceu, da rodada atual para trás.
 *
 * É montado a partir do RETRATO, e não de uma pilha de eventos acumulada no
 * cliente. A diferença aparece no pior momento: recarregar a página, cair a
 * rede, entrar como espectador no meio. Uma pilha local começaria vazia nos
 * três casos, e o log ficaria mentindo por omissão justamente para quem mais
 * precisa saber o que perdeu. O retrato vem do servidor, que é a autoridade —
 * e chega inteiro em toda reconexão.
 *
 * A ordem é do mais recente para o mais antigo: no meio de uma partida, "o que
 * acabou de acontecer" é a pergunta, e ela não pode custar rolagem.
 */
export function Log({ retrato, partida }: { retrato: Retrato; partida: PlayerView | null }) {
  if (!partida) {
    return (
      <div className="log-vazio">
        <span className="log-vazio-icone" aria-hidden><Icone nome="lista" tamanho={24} /></span>
        <p className="fraco">A partida ainda não começou. Aqui vai ficar tudo o que rolar nela.</p>
      </div>
    );
  }

  const nome = (id: string | null | undefined) =>
    retrato.players.find((p) => p.id === id)?.nickname ?? 'alguém';

  const vazasDaRodada = [...partida.resolvedTricks].reverse();
  const rodadasAnteriores = [...partida.history].reverse();

  return (
    <div className="pilha log">
      {/* A rodada em curso primeiro, e ela não tem resumo ainda — tem o que já
          aconteceu dentro dela. */}
      <section className="cartao cartao--destaque log-rodada log-rodada--agora">
        <div className="entre log-cabeca">
          <span className="rotulo">rodada {partida.roundNumber} · agora</span>
          <span className="fraco numero">
            {partida.cardsThisRound} {partida.cardsThisRound === 1 ? 'carta' : 'cartas'}
          </span>
        </div>

        {Object.keys(partida.bets).length > 0 && (
          <Linha>
            <b>Apostas:</b>{' '}
            {partida.playerOrder
              .filter((id) => partida.bets[id] !== undefined)
              .map((id) => `${nome(id)} ${partida.bets[id]}`)
              .join(' · ')}
          </Linha>
        )}

        {vazasDaRodada.map((vaza, i) => {
          const numero = vazasDaRodada.length - i;
          const cartas = vaza.plays
            .map((j) => `${nome(j.playerId)} ${j.card.rank}`)
            .join(', ');
          return (
            <Linha key={numero}>
              <b>Mão {numero}:</b> {cartas}.{' '}
              {vaza.annulledValue !== null
                ? <span className="log-desfecho log-desfecho--empate">Empate em {vaza.annulledValue} — de ninguém.</span>
                : <span className="log-desfecho">{nome(vaza.winnerId)} levou.</span>}
            </Linha>
          );
        })}

        {vazasDaRodada.length === 0 && Object.keys(partida.bets).length === 0 && (
          <Linha><span className="fraco">Ainda não rolou nada nesta rodada.</span></Linha>
        )}
      </section>

      {rodadasAnteriores.map((rodada) => {
        const jogadores = partida.playerOrder.filter((id) => rodada.bets[id] !== undefined);
        return (
          <section
            key={rodada.roundNumber}
            className={rodada.aborted ? 'cartao log-rodada log-rodada--abortada' : 'cartao log-rodada'}
          >
            <div className="entre log-cabeca">
              <span className="rotulo">rodada {rodada.roundNumber}</span>
              {rodada.aborted
                ? <span className="etiqueta">abortada</span>
                : (
                  <span className="fraco numero">
                    {`${rodada.cardsThisRound} ${rodada.cardsThisRound === 1 ? 'carta' : 'cartas'}`}
                  </span>
                )}
            </div>

            {rodada.aborted ? (
              <Linha>
                <span className="fraco">
                  Alguém saiu no meio: a rodada foi refeita e ninguém perdeu vida.
                </span>
              </Linha>
            ) : (
              /* Uma grade só para a rodada inteira, e não uma linha flex por
                 jogador: assim "apostou · fez" e o resultado caem na mesma
                 vertical em todas as linhas, e a mesa de 8 lê-se de cima a
                 baixo como uma tabela, sem ser uma. */
              <div className="log-placar">
                {jogadores.map((id) => {
                  const apostou = rodada.bets[id] ?? 0;
                  const fez = rodada.tricksWon[id] ?? 0;
                  const perdeu = rodada.livesLost[id] ?? 0;
                  return (
                    <div key={id} className="log-placar-linha">
                      <span className="log-placar-nome">{nome(id)}</span>
                      <span className="log-placar-conta numero">
                        apostou {apostou} · fez {fez}
                      </span>
                      {perdeu > 0 ? (
                        <span className="log-placar-perda numero">
                          <Icone nome="coracao" tamanho={13} traco={2} />
                          −{perdeu}
                          <span className="sr-only"> {perdeu === 1 ? 'vida' : 'vidas'}</span>
                        </span>
                      ) : (
                        <span className="log-placar-acerto">
                          <Icone nome="check" tamanho={16} traco={2.25} />
                          <span className="sr-only">acertou</span>
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {rodada.annulledTricks > 0 && (
              <Linha>
                <span className="fraco">
                  {rodada.annulledTricks === 1
                    ? '1 mão empatou e não foi de ninguém.'
                    : `${rodada.annulledTricks} mãos empataram e não foram de ninguém.`}
                </span>
              </Linha>
            )}

            {rodada.eliminatedThisRound.length > 0 && (
              <div className="recado recado--perigo log-queda">
                <Icone nome="caveira" tamanho={16} traco={2} />
                <span>
                  {rodada.eliminatedThisRound.map(nome).join(' e ')} zerou as vidas nesta rodada.
                </span>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

function Linha({ children }: { children: React.ReactNode }) {
  return (
    <p className="log-linha">{children}</p>
  );
}
