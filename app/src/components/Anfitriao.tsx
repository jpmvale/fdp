import { useState } from 'react';
import { Avatar } from './Avatar';
import { Icone } from './Icone';
import type { PublicPlayer } from '../state/tipos';

/**
 * O painel do host durante a partida (RF-096).
 *
 * **Por que um painel, e não um ✕ no assento.** O feltro é desenhado para
 * 360 px e cada assento tem 84: um botão de expulsar ali ficaria a poucos
 * pixels da carta que se joga, no dedo de quem só queria jogar. E o assento
 * escala junto com o zoom do desktop, então o alvo mudaria de tamanho com o
 * monitor. Aqui a lista é a mesma em qualquer tela.
 *
 * **Por que confirma.** Silenciar se desfaz; expulsar não. A confirmação
 * acontece na própria linha, com o nome dentro dela — um diálogo genérico
 * ("tem certeza?") é justamente o que se aprende a clicar sem ler.
 *
 * O painel não some com a partida em andamento: é exatamente aí que ele serve.
 */
export function Anfitriao({ jogadores, eu, souHost, aoExpulsar }: {
  jogadores: PublicPlayer[];
  eu: string;
  souHost: boolean;
  aoExpulsar: (playerId: string) => void;
}) {
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [aberto, setAberto] = useState(false);

  if (!souHost) return null;
  // O host não se expulsa, e bot sai de outro jeito.
  const alvos = jogadores.filter((p) => p.id !== eu && !p.bot);
  if (alvos.length === 0) return null;

  return (
    <div className={aberto ? 'cartao anfitriao anfitriao--aberto' : 'cartao anfitriao'}>
      {/* A coroa dourada é a marca do host no produto inteiro (`07` §2.3): o
          painel que só ele vê abre com ela. */}
      <button
        className="sutil anfitriao-alternar"
        onClick={() => { setAberto(!aberto); setConfirmando(null); }}
        aria-expanded={aberto}
      >
        <Icone nome="coroa" tamanho={18} className="anfitriao-coroa" />
        <span className="rotulo anfitriao-titulo">a mesa é sua</span>
        <Icone nome={aberto ? 'cima' : 'baixo'} tamanho={18} className="anfitriao-seta" />
      </button>

      {aberto && (
        <div className="anfitriao-corpo">
          {alvos.map((p) => (
            <div key={p.id} className="anfitriao-linha">
              <Avatar avatar={p.avatar} tamanho={28} />
              <span className="anfitriao-nome">{p.nickname}</span>
              {confirmando === p.id ? (
                <>
                  <button
                    className="perigo anfitriao-confirma"
                    onClick={() => { aoExpulsar(p.id); setConfirmando(null); }}
                  >
                    expulsar
                  </button>
                  <button
                    className="fantasma anfitriao-confirma"
                    onClick={() => setConfirmando(null)}
                  >
                    não
                  </button>
                </>
              ) : (
                <button
                  className="sutil so-icone anfitriao-tirar"
                  aria-label={`Expulsar ${p.nickname}`}
                  onClick={() => setConfirmando(p.id)}
                >
                  <Icone nome="fechar" tamanho={18} />
                </button>
              )}
            </div>
          ))}
          <p className="fraco anfitriao-nota">
            {/* Dizer o que acontece ANTES de acontecer. O host não deve
                descobrir que a rodada continua depois de já ter expulsado
                alguém — e "a rodada não recomeça" é a diferença entre uma
                expulsão e um estrago para os outros quatro. */}
            Um bot assume a mão, a aposta e as vidas de quem sair, e a rodada
            continua. Quem for expulso não volta nesta sala.
          </p>
        </div>
      )}
    </div>
  );
}
