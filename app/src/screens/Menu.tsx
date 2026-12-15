import { useState } from 'react';
import { Folha } from '../components/Folha';
import { Regras } from './Regras';
import { Log } from './Log';
import { Icone } from '../components/Icone';
import { alternarSom, somLigado } from '../som';
import type { PlayerView, Retrato } from '../state/tipos';

/**
 * O ☰: as regras e o log da partida, na mesma gaveta.
 *
 * Juntos porque são a mesma necessidade em dois tempos — "como isso funciona?"
 * e "o que aconteceu até agora?". Separar em dois botões gastaria o topo da
 * tela mais apertada do produto para uma distinção que ninguém faz na cabeça.
 *
 * Abre no log quando há partida: no meio do jogo a pergunta quase sempre é o
 * que rolou, e quem quer as regras clica uma vez. Sem partida, só há regras.
 */
export function Menu({ retrato, partida, eu, aoFechar, aoSair, aoEncerrar }: {
  retrato: Retrato;
  partida: PlayerView | null;
  eu: string;
  aoFechar: () => void;
  aoSair: () => void;
  aoEncerrar: () => void;
}) {
  const [aba, setAba] = useState<'log' | 'regras'>(partida ? 'log' : 'regras');
  const [confirmando, setConfirmando] = useState(false);
  const [som, setSom] = useState(somLigado);

  const emPartida = partida !== null && partida.endReason === null;

  /**
   * Encerrar a partida só aparece quando **não há outra pessoa na mesa** — só
   * eu e bots.
   *
   * O comando é do host e sempre existiu (`host:endMatch`), mas nunca teve
   * botão, e é por bom motivo: com gente jogando, encerrar por conta própria
   * tira a partida de todo mundo sem que ninguém possa discordar. Contra bots
   * não há de quem discordar, e ficar preso numa partida que já não interessa
   * é o problema real.
   */
  const souHost = retrato.hostId === eu;
  const outrosHumanos = retrato.players.filter(
    (p) => !p.bot && !p.isSpectator && p.id !== eu && p.connection !== 'SAIU' && p.connection !== 'REMOVIDO',
  ).length;
  const podeEncerrar = emPartida && souHost && outrosHumanos === 0;

  return (
    <Folha
      rotulo="Regras e log da partida"
      aoFechar={aoFechar}
      cabecalho={
        <div role="tablist" aria-label="Seções" className="segmentado menu-abas">
          <Aba atual={aba} valor="log" aoEscolher={setAba}>O que rolou</Aba>
          <Aba atual={aba} valor="regras" aoEscolher={setAba}>Como se joga</Aba>
        </div>
      }
    >
        {aba === 'log'
          ? <Log retrato={retrato} partida={partida} />
          : <Regras />}

        {/* Três degraus, de cima para baixo: voltar ao jogo (o que quase todo
            mundo veio fazer depois de ler), o ajuste do som, e — separadas por
            um fio — as duas saídas, que são raras e custam caro. Antes eram
            quatro botões iguais empilhados, e "Sair da mesa" tinha o mesmo
            peso de "Voltar para a mesa", a um dedo de distância. */}
        <div className="menu-acoes">
          <button className="com-icone" onClick={aoFechar}>
            <Icone nome="voltar" />
            Voltar para a mesa
          </button>

          {/* O som promete ser desligável desde que existe, e não tinha onde.
              Fica aqui, junto do resto das opções da mesa, e não num ícone
              solto: é ajuste, não ação de jogo. O rótulo diz o ESTADO atual e o
              `aria-pressed` repete isso para quem usa leitor de tela — botão que
              só diz "Som" deixa a pessoa adivinhar se está ligando ou
              desligando. A chavinha à direita é desenho: repete o estado para o
              olho, e sai do mesmo `aria-pressed` no CSS. */}
          <button
            className="fantasma menu-som"
            aria-pressed={som}
            onClick={() => setSom(alternarSom())}
          >
            <Icone nome={som ? 'som' : 'somMudo'} />
            <span className="menu-som-texto">
              {som ? 'Avisos sonoros: ligados' : 'Avisos sonoros: desligados'}
            </span>
            <span className="menu-chave" aria-hidden />
          </button>
        </div>

        <div className="menu-raras">
          {/* Sair no meio da partida é RETIRADA (RJ-154): as cartas e as vidas
              vão embora e a rodada é refeita sem a pessoa. Por isso o segundo
              toque — não é cerimônia, é que um toque acidental aqui custaria a
              partida de quem tocou e atrapalharia a mesa inteira. */}
          {podeEncerrar && !confirmando && (
            <button className="sutil com-icone" onClick={aoEncerrar}>
              <Icone nome="cadeira" />
              Encerrar a partida e voltar ao lobby
            </button>
          )}

          {confirmando ? (
            <div className="cartao menu-confirma">
              <div className="menu-confirma-aviso">
                <span className="menu-confirma-icone" aria-hidden>
                  <Icone nome="alerta" tamanho={22} />
                </span>
                <p>
                  {emPartida
                    ? 'Sair agora é desistir: suas vidas e cartas vão embora e a rodada recomeça sem você.'
                    : 'Você sai da mesa e volta ao início.'}
                </p>
              </div>
              <div className="menu-confirma-botoes">
                <button className="perigo com-icone" onClick={aoSair}>
                  <Icone nome="sair" />
                  {emPartida ? 'Desistir e sair' : 'Sair da mesa'}
                </button>
                <button className="fantasma" onClick={() => setConfirmando(false)}>
                  Ficar
                </button>
              </div>
            </div>
          ) : (
            <button className="sutil com-icone menu-sair" onClick={() => setConfirmando(true)}>
              <Icone nome="sair" />
              Sair da mesa
            </button>
          )}
        </div>
    </Folha>
  );
}

function Aba({ atual, valor, aoEscolher, children }: {
  atual: 'log' | 'regras';
  valor: 'log' | 'regras';
  aoEscolher: (v: 'log' | 'regras') => void;
  children: React.ReactNode;
}) {
  // O desenho da aba escolhida sai do `aria-selected` (`.segmentado`), e não
  // de uma classe: os dois não têm como discordar.
  const ativa = atual === valor;
  return (
    <button
      role="tab"
      aria-selected={ativa}
      onClick={() => aoEscolher(valor)}
    >
      {children}
    </button>
  );
}
