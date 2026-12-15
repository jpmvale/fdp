import { useEffect, useRef, useState } from 'react';
import { LIMITS } from '@fdp/protocol';
import type { ChatMessage } from '../state/tipos';
import { Icone } from './Icone';

/**
 * Chat da mesa (RF-017).
 *
 * O histórico vem do RETRATO do servidor, não de uma pilha local — mesma razão
 * do log da partida: recarregar a página, cair a rede ou entrar no meio não
 * podem apagar a conversa de quem chega (CA-334, CA-335).
 *
 * O texto é renderizado como TEXTO. O React escapa por padrão, e é isso que
 * cumpre CA-340 — este é o único lugar do produto onde alguém escreve algo que
 * aparece na tela dos outros, então é a superfície de injeção inteira.
 */
export function Chat({
  mensagens, eu, aoEnviar, inicialmenteAberto = false,
  souHost = false, silenciados, estouSilenciado = false, aoSilenciar,
  mudos, aoAlternarMudo,
}: {
  mensagens: ChatMessage[];
  eu: string;
  aoEnviar: (texto: string) => void;
  inicialmenteAberto?: boolean;
  /** RF-095: o host cala quem incomoda, ali onde a mensagem aparece. */
  souHost?: boolean;
  silenciados?: Set<string> | undefined;
  estouSilenciado?: boolean;
  aoSilenciar?: ((playerId: string, silenciado: boolean) => void) | undefined;
  /**
   * Silenciar para mim (plano 03 §9.1) — outra coisa do `silenciados` acima.
   *
   * Aquele é moderação do host: o servidor recusa a mensagem e a pessoa fica
   * sem voz para a mesa inteira. Este é alívio de quem lê: a mensagem chega,
   * chega a todo mundo, e só a MINHA tela deixa de mostrá-la. Existe porque
   * numa mesa de fila não há host (plano 03, D-8), e mesmo numa sala de amigos
   * nem todo incômodo merece uma decisão sobre a voz de alguém.
   */
  mudos?: Set<string> | undefined;
  aoAlternarMudo?: ((playerId: string) => void) | undefined;
}) {
  const [aberto, setAberto] = useState(inicialmenteAberto);
  const [texto, setTexto] = useState('');
  const fim = useRef<HTMLDivElement>(null);
  const vistas = useRef(mensagens.length);

  /**
   * Trava local de RNF-016.
   *
   * O servidor é quem manda — ele recusa com `RAPIDO_DEMAIS` de qualquer jeito.
   * Isto aqui existe para que a recusa não CHEGUE: apertar Enviar, ver a
   * mensagem sumir do campo e depois receber um erro vermelho é pior que o
   * botão simplesmente não estar disponível ainda. A margem de 150 ms cobre a
   * diferença entre o relógio desta aba e o do servidor, que é justamente onde
   * um envio no limite exato viraria erro.
   */
  const [emEspera, setEmEspera] = useState(false);
  useEffect(() => {
    if (!emEspera) return;
    const t = setTimeout(() => setEmEspera(false), LIMITS.chatMinIntervalMs + 150);
    return () => clearTimeout(t);
  }, [emEspera]);

  const limpo = texto.trim();
  const podeEnviar = !emEspera && limpo.length > 0 && limpo.length <= LIMITS.chatTextMax;

  // Rola para a última só com o painel aberto: rolar um painel fechado não faz
  // nada, e mexer no scroll da página por baixo seria pior que não fazer nada.
  useEffect(() => {
    if (aberto) fim.current?.scrollIntoView({ block: 'nearest' });
  }, [aberto, mensagens.length]);

  useEffect(() => {
    if (aberto) vistas.current = mensagens.length;
  }, [aberto, mensagens.length]);

  const naoLidas = aberto ? 0 : Math.max(0, mensagens.length - vistas.current);

  const enviar = () => {
    if (!podeEnviar) return;
    aoEnviar(limpo);
    setTexto('');
    setEmEspera(true);
  };

  /**
   * Falas seguidas da mesma pessoa viram um grupo só: o nome aparece uma vez,
   * e os botões de esconder e de calar também — eles agem sobre a PESSOA, e
   * repeti-los a cada linha punha dois alvos de toque em cima de cada frase.
   *
   * `nickname` e `spectator` entram na chave porque vêm congelados em cada
   * mensagem: quem troca de apelido ou senta à mesa no meio da conversa abre
   * um grupo novo, e o que foi dito antes continua assinado como foi dito.
   */
  const grupos: {
    chave: string; playerId: string; nickname: string; spectator: boolean; falas: ChatMessage[];
  }[] = [];
  for (const m of mensagens) {
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.playerId === m.playerId && ultimo.nickname === m.nickname
      && ultimo.spectator === Boolean(m.spectator)) {
      ultimo.falas.push(m);
    } else {
      grupos.push({
        chave: m.id, playerId: m.playerId, nickname: m.nickname,
        spectator: Boolean(m.spectator), falas: [m],
      });
    }
  }

  return (
    <div className={aberto ? 'cartao chat chat--aberto' : 'cartao chat'}>
      {/* `sutil`: o botão cru tem fundo roxo e brilho, e um cabeçalho de
          painel não é a ação principal de tela nenhuma. */}
      <button
        className="sutil chat-alternar"
        onClick={() => setAberto((v) => !v)}
        aria-expanded={aberto}
      >
        <Icone nome="chat" tamanho={18} />
        <span className="rotulo chat-titulo">chat da mesa</span>
        {naoLidas > 0 && (
          <span
            // `role`: sem ele a ARIA proíbe o rótulo num `<span>`, e o leitor
            // de tela lê só o número solto. Mesma armadilha do assento.
            role="img"
            aria-label={`${naoLidas} ${naoLidas === 1 ? 'mensagem nova' : 'mensagens novas'}`}
            className="chat-novas numero"
          >
            {naoLidas}
          </span>
        )}
        <Icone nome={aberto ? 'cima' : 'baixo'} tamanho={18} className="chat-seta" />
      </button>

      {aberto && (
        <div className="chat-corpo">
          <div role="log" aria-label="Mensagens da mesa" className="chat-lista">
            {mensagens.length === 0 ? (
              <div className="chat-vazio">
                <span className="chat-vazio-icone"><Icone nome="chat" tamanho={22} /></span>
                <p className="fraco">Ninguém falou nada ainda.</p>
              </div>
            ) : (
              grupos.map((g) => {
                const minha = g.playerId === eu;
                const escondida = mudos?.has(g.playerId) ?? false;
                const calado = silenciados?.has(g.playerId) ?? false;
                return (
                  // As minhas falas vão para a DIREITA, com a ponta da bolha
                  // do outro lado: posição e forma, e não só o tom roxo, é
                  // que dizem "isto fui eu" (RNF-031).
                  <div key={g.chave} className={minha ? 'chat-grupo chat-grupo--meu' : 'chat-grupo'}>
                    <div className="chat-autor">
                      <span className="chat-nome">{g.nickname}</span>
                      {/* Quem assiste vê a mão de todo mundo (RJ-159). "Joga o 3 de
                          paus" dito de dentro da mesa é palpite; dito de fora é
                          outra coisa, e quem lê precisa poder distinguir. */}
                      {g.spectator && (
                        <span className="etiqueta" title="assistindo — vê as cartas de todo mundo">
                          <Icone nome="olho" tamanho={12} traco={2.25} />
                          assiste
                        </span>
                      )}
                      {/* Os botões têm 44 px de alvo (RF-021) e um ícone de 16:
                          a margem negativa de `.chat-acao` deixa o alvo passar
                          da linha do nome sem engordá-la. Não se atropelam
                          porque há um par por GRUPO, e todo grupo tem ao menos
                          uma bolha entre um cabeçalho e o seguinte. */}
                      {/* Todo mundo pode calar para si. Não é privilégio: não
                          decide nada sobre ninguém. */}
                      {!minha && aoAlternarMudo && (
                        <button
                          className="chat-acao"
                          aria-pressed={escondida}
                          aria-label={escondida
                            ? `Voltar a ver as mensagens de ${g.nickname}`
                            : `Não ver mais as mensagens de ${g.nickname}`}
                          onClick={() => aoAlternarMudo(g.playerId)}
                        >
                          <Icone nome={escondida ? 'olhoCortado' : 'olho'} tamanho={16} />
                        </button>
                      )}
                      {/* RF-095. Aqui, e não numa lista de gente à parte: você
                          vê a mensagem que incomoda e cala o autor no mesmo lugar,
                          sem procurar quem é numa segunda tela. */}
                      {souHost && !minha && aoSilenciar && (
                        <button
                          className="chat-acao chat-acao--calar"
                          aria-pressed={calado}
                          aria-label={calado
                            ? `Devolver a voz a ${g.nickname}`
                            : `Silenciar ${g.nickname}`}
                          onClick={() => aoSilenciar(g.playerId, !calado)}
                        >
                          <Icone nome={calado ? 'somMudo' : 'som'} tamanho={16} />
                        </button>
                      )}
                    </div>

                    {g.falas.map((m) => (
                      /* A mensagem silenciada não SOME: vira uma linha apagada com
                         o nome de quem falou e um caminho de volta.

                         Apagar a linha inteira faria a conversa dos outros ficar
                         cheia de buracos — alguém responde a algo que você não vê,
                         e a mesa parece quebrada. E deixaria você sem como
                         desfazer, porque não haveria onde clicar. */
                      escondida ? (
                        <span key={m.id} className="chat-escondida">mensagem escondida</span>
                      ) : (
                        /* `text` entra como filho, nunca como HTML (CA-340). */
                        <span key={m.id} className="chat-bolha">{m.text}</span>
                      )
                    ))}
                  </div>
                );
              })
            )}
            <div ref={fim} />
          </div>

          <div className="chat-campo">
            <input
              value={texto}
              disabled={estouSilenciado}
              onChange={(e) => setTexto(e.target.value.slice(0, LIMITS.chatTextMax))}
              onKeyDown={(e) => { if (e.key === 'Enter') enviar(); }}
              maxLength={LIMITS.chatTextMax}
              // Diz o ESTADO no lugar onde a pessoa vai tentar escrever.
              // Um campo desabilitado sem explicação lê como defeito.
              placeholder={estouSilenciado
                ? 'O host silenciou você nesta mesa'
                : 'Escreva para a mesa'}
              aria-label="Mensagem para a mesa"
            />
            {/* Só o ícone: a palavra "Enviar" custava 64 px de um campo que em
                360 já é curto, e o aviso de quem foi silenciado não cabia nele.
                Calado, o ícone vira o alto-falante cortado — o botão desligado
                diz o porquê em vez de só ficar cinza. */}
            <button
              className="so-icone chat-enviar"
              onClick={enviar}
              disabled={!podeEnviar || estouSilenciado}
              aria-label={emEspera ? 'Espere um segundo para enviar de novo' : 'Enviar mensagem'}
            >
              <Icone nome={estouSilenciado ? 'somMudo' : 'enviar'} />
            </button>
          </div>

          {/* Só perto do teto: contador sempre visível é ruído em 99% das
              mensagens, e a régua só interessa a quem está encostando nela. */}
          {limpo.length > LIMITS.chatTextMax - 40 && (
            <span className="fraco numero chat-contagem">
              {limpo.length} de {LIMITS.chatTextMax}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
