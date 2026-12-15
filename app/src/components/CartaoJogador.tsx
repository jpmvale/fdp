import type { BotDifficulty } from '@fdp/protocol';
import { Avatar } from './Avatar';
import { Icone } from './Icone';
import { Vidas } from './Vidas';
import type { PlayerView, PublicPlayer } from '../state/tipos';

const ROTULO_BOT: Record<BotDifficulty, string> = {
  FACIL: 'fácil', MEDIO: 'médio', DIFICIL: 'difícil', REALISTA: 'realista',
};

/**
 * O elemento mais consultado do jogo. Tudo que ele diz precisa ser legível de
 * relance, em 360 px, com oito deles na tela.
 *
 * Duas linhas, e não uma: o NOME tem a primeira só para ele, e as etiquetas
 * descem para a segunda. Numa linha só, "bot · médio" e "host" disputavam a
 * largura com o apelido e ganhavam — sobrava "Bot B…" ao lado de uma etiqueta
 * inteira, que é a prioridade ao contrário. O desenho vive em `lobby.css`
 * (`.jogador`).
 */
export function CartaoJogador({ jogador, partida, souEu, ehHost, ausente }: {
  jogador: PublicPlayer;
  partida: PlayerView | null;
  souEu: boolean;
  ehHost: boolean;
  ausente: boolean;
}) {
  const vez = partida?.activePlayerId === jogador.id;
  const condenado = partida?.mortoEmVaza?.[jogador.id] != null;
  const aposta = partida?.bets?.[jogador.id];
  const vazas = partida?.tricksWon?.[jogador.id] ?? 0;
  const vidas = partida?.lives?.[jogador.id] ?? 0;
  // O pronto de RF-094 só existe antes da partida, e só para quem está
  // sentado: a plateia não confirma nada.
  const mostraPronto = partida === null && !jogador.isSpectator;
  const temMarcas = mostraPronto || ehHost || souEu || jogador.bot != null || ausente;

  const classes = ['jogador'];
  // A vez tem borda E seta, nunca só cor (RF-026).
  if (vez) classes.push('jogador--vez');
  if (condenado) classes.push('jogador--condenado');

  return (
    <div className={classes.join(' ')}>
      <Avatar avatar={jogador.avatar} tamanho={38} />

      <div className="jogador-corpo">
        <div className="jogador-topo">
          {vez && <Icone nome="avancar" tamanho={14} traco={2.5} className="jogador-seta" />}
          {/* O apelido sozinho no seu elemento: "você" é etiqueta, ao lado, e
              não um pedaço do nome — assim as reticências comem só o apelido,
              e nunca a palavra que diz qual das linhas é a sua. */}
          <span className="jogador-nome">{jogador.nickname}</span>
        </div>

        {temMarcas && (
          <div className="jogador-marcas">
            {/* Pronto de RF-094, visível para a mesa inteira.
                Palavra e não só ícone: um ✓ verde sozinho depende de cor, e
                metade de quem falta precisa ser identificada de relance.
                Vem PRIMEIRO na linha: assim os estados formam uma coluna, e
                achar quem falta é correr o olho por ela. */}
            {mostraPronto && (jogador.pronto ? (
              <span
                className="etiqueta etiqueta--sucesso"
                aria-label={`${jogador.nickname} está pronto`}
              >
                <Icone nome="check" tamanho={12} traco={2.5} />
                pronto
              </span>
            ) : (
              <span
                className="etiqueta"
                aria-label={`${jogador.nickname} ainda não deu pronto`}
              >
                aguardando
              </span>
            ))}
            {ehHost && (
              <span className="etiqueta etiqueta--ouro">
                <Icone nome="coroa" tamanho={12} traco={2.25} />
                host
              </span>
            )}
            {souEu && <span className="etiqueta etiqueta--acento">você</span>}
            {/* Quem é bot fica à vista, com a dificuldade junto: uma mesa que
                não sabe o que está enfrentando não sabe o que está jogando. */}
            {jogador.bot && (
              <span className="etiqueta">
                <Icone nome="robo" tamanho={12} traco={2.25} />
                bot · {ROTULO_BOT[jogador.bot.difficulty]}
              </span>
            )}
            {ausente && (
              <span className="etiqueta etiqueta--perigo">
                <Icone nome="semSinal" tamanho={12} traco={2.25} />
                caiu
              </span>
            )}
          </div>
        )}

        {partida && (
          <div className="jogador-placar">
            <Vidas quantas={vidas} />
            {aposta !== undefined ? (
              // `2/3` é A informação da tela: vazas ganhas contra aposta, sem
              // conta mental.
              <span className="numero">
                <b>{vazas}</b>
                <span className="jogador-aposta">/{aposta}</span>
              </span>
            ) : (
              <span className="jogador-aposta">—</span>
            )}
          </div>
        )}
      </div>

      {condenado && (
        <span className="etiqueta">
          <Icone nome="caveira" tamanho={12} traco={2.25} />
          já era
        </span>
      )}
    </div>
  );
}
