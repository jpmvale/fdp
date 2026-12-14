import { useEffect, useRef, useState } from 'react';
import { LIMITS, PROTOCOL_VERSION, type Avatar as AvatarProto, type ModoDeFila } from '@fdp/protocol';
import { conectar, type Conexao } from './net/socket';
import { createReconciler } from './net/reconcile';
import { reduzir } from './state/redutores';
import * as sessao from './net/sessao';
import { frase } from './net/mensagens';
import { quemSouEu, sairDaConta, salvarPerfilDaConta } from './net/sessao';
import { jogadaAutomatica } from './jogada';
import { alternarMudo, gravarMudos, lerMudos, limparOutrasSalas } from './mudos';
import { codigoDoConvite } from './convite';
import { carregarPreferenciaDeSom, despertarSomNoPrimeiroGesto } from './som';
import { useEstado, definir, ler, avisar, errar } from './state/loja';
import type { Retrato } from './state/tipos';
import type { Reconciler } from './net/reconcile';
import { BloqueioConexao, FaixaConexao, bloqueia } from './components/Conexao';
import { Home } from './screens/Home';
import { Fila } from './screens/Fila';
import { Perfil } from './screens/Perfil';
import { Conta } from './screens/Conta';
import { CriarConta } from './screens/CriarConta';
import { PerfilPublico } from './screens/PerfilPublico';
import { Folha } from './components/Folha';
import { Icone } from './components/Icone';
import { Menu } from './screens/Menu';
import { Regras } from './screens/Regras';
import { Lobby } from './screens/Lobby';
import { Mesa, Resolucao } from './screens/Mesa';
import { Pausa } from './screens/Pausa';
import { Fim } from './screens/Fim';

export function App() {
  const estado = useEstado();
  const conexao = useRef<Conexao | null>(null);
  /**
   * Já pedimos para sair. Entre o comando e o socket fechar existe uma janela
   * de milissegundos em que o servidor ainda responde — e responde que este
   * jogador não está mais na sala, o que é verdade e vira um erro vermelho na
   * cara de quem acabou de decidir ir embora. Depois do pedido, nada mais do
   * servidor precisa de reação.
   */
  const saindo = useRef(false);
  /**
   * `05` §3: decide, para cada quadro, entre aplicar, descartar e pedir o
   * estado inteiro. Estava escrito e testado desde o começo, e até agora não
   * era usado — o cliente pedia o retrato a cada evento, o que é sempre
   * correto e nunca aproveitava a versão que vem no quadro.
   */
  const reconciliador = useRef(createReconciler());
  const [regrasAbertas, setRegrasAbertas] = useState(false);
  // Três estados e não um booleano: entrar e cadastrar são telas irmãs, e o
  // recado do cadastro recém-feito precisa atravessar a troca.
  const [conta, setConta] = useState<
    { tela: 'entrar'; email?: string; recado?: string } | { tela: 'criar' } | null
  >(null);
  const [perfilPublico, setPerfilPublico] = useState<string | null>(null);
  // O que o Perfil vai fazer ao confirmar: criar sala, entrar numa, ou só
  // salvar (quando já se está na mesa).
  const [intencao, setIntencao] = useState<
    | { tipo: 'CRIAR' }
    | { tipo: 'ENTRAR'; codigo: string }
    | { tipo: 'SO_SALVAR' }
    | { tipo: 'FILA'; modo: ModoDeFila }
    | null
  >(null);
  const [perfilAberto, setPerfilAberto] = useState(false);
  /**
   * A fila aberta, ou `null`.
   *
   * Estado de tela e nada mais: quem sabe se você está na fila é o socket, que
   * vive dentro da `<Fila>`. Guardar "estou na fila" aqui criaria uma segunda
   * verdade que sobreviveria a uma queda e mentiria para a pessoa.
   */
  const [fila, setFila] = useState<ModoDeFila | null>(null);
  /** Apelido e avatar de quem entra na fila sem conta. */
  const [identidadeDaFila, setIdentidadeDaFila] = useState<
    { nickname: string; avatar: AvatarProto } | null
  >(null);

  /**
   * Quem eu escondi para mim (plano 03 §9.1).
   *
   * Nunca vai ao servidor. Mandar acrescentaria nada e traria o pior de dois
   * mundos: uma lista de quem-não-gosta-de-quem guardada em algum lugar, e a
   * chance de a outra pessoa descobrir que foi silenciada.
   */
  const [mudos, setMudos] = useState<Set<string>>(() => new Set());
  const codigoDaSala = estado.codigo;

  useEffect(() => {
    if (!codigoDaSala) { setMudos(new Set()); return; }
    setMudos(lerMudos(codigoDaSala));
    // Cada mesa de fila deixaria uma chave para trás; a limpeza acontece ao
    // entrar numa sala, que é quando já se sabe qual é a atual.
    limparOutrasSalas(codigoDaSala);
  }, [codigoDaSala]);

  const alternarMudoLocal = (playerId: string): void => {
    setMudos((atual) => {
      const novo = alternarMudo(atual, playerId);
      if (codigoDaSala) gravarMudos(codigoDaSala, novo);
      return novo;
    });
  };

  const entrar = (s: sessao.Sessao) => {
    saindo.current = false;
    sessao.guardar(s.roomCode, s.sessionToken);
    sessao.lembrarSala(s.roomCode);
    definir({ tela: 'sala', eu: s.playerId, codigo: s.roomCode });
    conexao.current?.fechar();
    // Socket novo: o estado local não vale mais nada até o próximo snapshot.
    reconciliador.current.reset();
    conexao.current = conectar(s.wsUrl, s.sessionToken, {
      aoReceber: (msg) => {
        if (!saindo.current) receber(msg, reconciliador.current, () => conexao.current);
      },
      aoMudarEstado: (c) => definir({ conexao: c }),
    });
  };

  // Retomar a sessão guardada é a primeira coisa que acontece: recarregar a
  // página não pode custar o lugar na mesa (CA-007).
  useEffect(() => {
    void sessao.retomar().then((s) => { if (s) entrar(s); });
    return () => conexao.current?.fechar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Versão do PROTOCOLO, não do build: um deploy comum atravessa a partida sem
  // incomodar ninguém (CA-046), e só uma incompatibilidade de verdade obriga a
  // recarregar. Conferido na entrada e a cada volta de foco — que é quando a
  // pessoa larga o celular no meio da partida e volta depois do deploy.
  useEffect(() => {
    const conferir = async () => {
      try {
        const r = await fetch('/api/health');
        const d = (await r.json()) as { protocolVersion?: number };
        if (typeof d.protocolVersion === 'number' && d.protocolVersion !== PROTOCOL_VERSION) {
          definir({ conexao: 'DESATUALIZADO' });
        }
      } catch {
        // Sem rede a checagem não diz nada; quem cuida disso é a reconexão.
      }
    };
    void conferir();
    const aoVoltar = () => { if (document.visibilityState === 'visible') void conferir(); };
    document.addEventListener('visibilitychange', aoVoltar);
    return () => document.removeEventListener('visibilitychange', aoVoltar);
  }, []);

  /**
   * A carta engatilhada sai sozinha quando a vez chega.
   *
   * Roda no cliente, e não no servidor, de propósito: é uma comodidade de
   * quem está jogando, não uma regra. Se a aba fechar, se a rede cair, se a
   * pessoa mudar de ideia — não há nada engatilhado do outro lado, e o que
   * acontece é o mesmo de sempre: o prazo corre e o auto-play resolve.
   *
   * A decisão em si mora em `jogadaAutomatica`, fora daqui e testável; o que
   * sobra neste efeito é o envio e o relógio.
   */
  /**
   * O áudio da mesa, ligado uma vez por sessão.
   *
   * Faltavam as duas pontas: a preferência salva nunca era lida de volta — quem
   * desligava o som ouvia tudo de novo ao recarregar —, e o contexto de áudio
   * nascia dentro de um efeito, que não é gesto do usuário. O navegador cria
   * esse contexto **suspenso** e não reclama: os avisos saíam mudos a sessão
   * inteira, sem nada no console para denunciar.
   */
  useEffect(() => {
    carregarPreferenciaDeSom();
    return despertarSomNoPrimeiroGesto();
  }, []);

  /**
   * Quem está logado, uma vez por carregamento.
   *
   * Não bloqueia nada: enquanto a resposta não chega, a tela é a de visitante,
   * que é o estado normal. Servidor sem banco cai aqui como visitante também —
   * conta é acréscimo, nunca pedágio (I-1).
   */
  useEffect(() => {
    void quemSouEu().then((conta) => { if (conta) definir({ conta }); });
  }, []);

  /**
   * A volta do SSO.
   *
   * Quem entra pelo Google sai desta aba e volta noutra navegação, então o
   * `quemSouEu` acima já pega o cookie novo. O que falta é dizer o que houve —
   * sem isso, cancelar no provedor devolve a pessoa à mesma tela sem nenhuma
   * explicação, e parece que o botão não funcionou.
   *
   * O parâmetro é limpo da URL depois: recarregar a página não pode repetir o
   * aviso, e `?sso=ok` num link compartilhado não significa nada.
   */
  useEffect(() => {
    const sso = new URLSearchParams(location.search).get('sso');
    if (!sso) return;

    if (sso === 'ok') avisar('Você entrou');
    else if (sso === 'cancelado') avisar('Login cancelado');
    else if (sso === 'falhou') errar('O provedor recusou o login. Tente de novo.');

    const url = new URL(location.href);
    url.searchParams.delete('sso');
    history.replaceState(null, '', url.toString());
  }, []);

  useEffect(() => {
    const p = estado.retrato?.match;
    if (!p) return;

    const decisao = jogadaAutomatica(
      p,
      estado.eu,
      estado.retrato?.status === 'PAUSADA',
      estado.cartaPreJogada,
    );

    if (decisao.acao === 'nada') return;
    if (decisao.acao === 'esquecer') { definir({ cartaPreJogada: null }); return; }

    const mandar = () => {
      definir({ cartaPreJogada: null, cartaSelecionada: null });
      enviar('move:playCard', {
        matchId: p.matchId,
        roundNumber: p.roundNumber,
        trickNumber: p.trickNumber,
        cardId: decisao.cardId,
      });
    };

    if (decisao.atrasoMs === 0) { mandar(); return; }
    const t = setTimeout(mandar, decisao.atrasoMs);
    return () => clearTimeout(t);
  }, [estado.retrato, estado.cartaPreJogada, estado.eu]);

  const voltarAoInicio = () => {
    if (estado.codigo) sessao.esquecer(estado.codigo);
    localStorage.removeItem('fdp.ultima');
    conexao.current?.fechar();
    definir({ tela: 'home', retrato: null, codigo: null, eu: null, conexao: 'CONECTADO' });
  };

  // "Jogar aqui": reabre o socket desta aba, que assume a sessão de volta.
  const jogarAqui = () => {
    const codigo = estado.codigo;
    if (!codigo) return voltarAoInicio();
    const token = sessao.guardado(codigo);
    if (!token) return voltarAoInicio();
    void sessao.retomarSessao(codigo, token).then(entrar).catch(voltarAoInicio);
  };

  const bloqueioAtual = (
    <BloqueioConexao
      estado={estado.conexao}
      codigo={estado.codigo}
      aoJogarAqui={jogarAqui}
      aoVoltar={voltarAoInicio}
    />
  );

  const enviar = (tipo: string, payload?: unknown) =>
    conexao.current?.enviar(tipo as never, payload);

  /**
   * Sair da mesa DE PROPÓSITO, que não é a mesma coisa que cair.
   *
   * Fechar o socket e ir embora faria o servidor tratar como queda: os outros
   * veriam "fulano caiu", a mesa esperaria por alguém que não vai voltar e, no
   * meio de uma partida, pausaria. O comando diz que a saída foi decidida, e a
   * sala trata como saída.
   *
   * O `setTimeout` existe porque fechar o socket no mesmo tique descartaria o
   * quadro recém-enfileirado: a mensagem sairia pela metade, ou não sairia.
   */
  const sairDaMesa = () => {
    saindo.current = true;
    enviar('player:leave');
    setTimeout(voltarAoInicio, 150);
  };

  const foraDaSala = estado.tela === 'home' || estado.tela === 'perfil';

  if (foraDaSala || !estado.retrato) {
    return (
      <Casca>
        <FaixaConexao estado={foraDaSala && !bloqueia(estado.conexao) ? 'CONECTADO' : estado.conexao} />

        {estado.tela === 'home' && (
          <Home
            codigoInicial={codigoDoConvite(location)}
            aoAbrirRegras={() => setRegrasAbertas(true)}
            conta={estado.conta}
            aoAbrirConta={() => setConta({ tela: 'entrar' })}
            aoEditarPerfil={() => { setIntencao({ tipo: 'SO_SALVAR' }); definir({ tela: 'perfil' }); }}
            aoVerPerfil={() => { if (estado.conta) setPerfilPublico(estado.conta.slug); }}
            aoSairDaConta={() => {
              void sairDaConta().catch(() => {});
              definir({ conta: null });
              avisar('Você saiu da conta');
            }}
            /* Logado, o servidor tira a identidade da conta e a tela do Perfil
               deixa de fazer sentido no caminho — ela pergunta quem você é, e
               isso já está respondido. */
            aoCriar={() => {
              if (estado.conta) { criar(estado.conta.apelido, estado.conta.avatar as AvatarProto, entrar); return; }
              setIntencao({ tipo: 'CRIAR' }); definir({ tela: 'perfil' });
            }}
            aoEntrar={(codigo) => {
              if (estado.conta) { juntar(codigo, estado.conta.apelido, estado.conta.avatar as AvatarProto, entrar); return; }
              setIntencao({ tipo: 'ENTRAR', codigo }); definir({ tela: 'perfil' });
            }}
            /* A fila normal não exige conta (D-1), mas exige apelido — e quem
               não tem conta ainda não escolheu um. Passa pelo Perfil, como
               criar sala já passava. */
            aoEntrarNaFila={(modo) => {
              if (modo === 'RANQUEADA' && !estado.conta) { setConta({ tela: 'entrar' }); return; }
              if (estado.conta) { setFila(modo); return; }
              setIntencao({ tipo: 'FILA', modo }); definir({ tela: 'perfil' });
            }}
            temConta={estado.conta !== null}
          />
        )}

        {conta?.tela === 'entrar' && (
          <Conta
            emailInicial={conta.email}
            recado={conta.recado}
            aoFechar={() => setConta(null)}
            aoCriarConta={() => setConta({ tela: 'criar' })}
            aoEntrar={(entrou) => {
              definir({ conta: entrou });
              setConta(null);
              avisar(`Olá, ${entrou.apelido}`);
            }}
          />
        )}

        {conta?.tela === 'criar' && (
          <CriarConta
            aoFechar={() => setConta(null)}
            aoVoltarParaEntrar={() => setConta({ tela: 'entrar' })}
            aoCriada={(email) => setConta({
              tela: 'entrar',
              email,
              recado: 'Conta criada. Entre com ela agora para confirmar que a senha está certa.',
            })}
          />
        )}

        {estado.tela === 'perfil' && (
          <Perfil
            /* Editando a conta, a tela parte da identidade DELA — mesmo motivo
               de R-4 do plano 01 §5.1 dentro da sala: o que se edita aqui é o
               que sobrevive à mesa. Nos outros dois caminhos não há conta, e o
               formulário começa vazio como sempre começou. */
            inicial={intencao?.tipo === 'SO_SALVAR' && estado.conta
              ? { nickname: estado.conta.apelido, avatar: estado.conta.avatar as AvatarProto }
              : undefined}
            comConta={intencao?.tipo === 'SO_SALVAR' && estado.conta !== null}
            {...(intencao?.tipo === 'SO_SALVAR'
              ? { rotulo: 'Salvar', subtitulo: 'quem você é em toda mesa' }
              : {})}
            aoVoltar={() => { setIntencao(null); definir({ tela: 'home' }); }}
            aoConfirmar={(apelido, avatar) => {
              if (intencao?.tipo === 'SO_SALVAR') {
                void salvarPerfilDaConta(apelido, avatar)
                  .then((r) => {
                    definir({ conta: r.conta, tela: 'home' });
                    setIntencao(null);
                    avisar('Perfil salvo');
                  })
                  .catch(() => errar('Não deu para salvar o seu perfil.'));
                return;
              }
              if (intencao?.tipo === 'FILA') {
                setIdentidadeDaFila({ nickname: apelido, avatar });
                setFila(intencao.modo);
                setIntencao(null);
                definir({ tela: 'home' });
                return;
              }
              if (intencao?.tipo === 'ENTRAR') juntar(intencao.codigo, apelido, avatar, entrar);
              else criar(apelido, avatar, entrar);
            }}
          />
        )}

        {fila && (
          <Fila
            modo={fila}
            identidade={estado.conta
              ? {}
              : {
                  nickname: identidadeDaFila?.nickname,
                  avatar: identidadeDaFila?.avatar,
                }}
            aoFechar={() => setFila(null)}
            /* Pareou: a fila sai da tela e a mesa entra pelo mesmo caminho de
               sempre. O token vem do servidor junto com o código, então não há
               um segundo pedido de sessão no meio — a partida já começou. */
            aoParear={(p) => {
              setFila(null);
              entrar({
                roomCode: p.roomCode,
                playerId: p.playerId,
                sessionToken: p.sessionToken,
                wsUrl: new URL(`/api/rooms/${p.roomCode}/ws`, location.href)
                  .toString().replace(/^http/, 'ws'),
                // Quem vem da fila SENTA. Espectador é quem chega com a
                // partida rolando, e aqui a partida acabou de começar por
                // causa desta pessoa.
                role: 'PLAYER',
              });
            }}
          />
        )}

        {estado.tela === 'sala' && !estado.retrato && <p className="fraco">Entrando na sala…</p>}

        {/* Também aqui, e não só dentro da sala: é na home que alguém abre o
            próprio perfil para olhar o histórico. */}
        <FolhaDePerfil
          slug={perfilPublico}
          meuSlug={estado.conta?.slug}
          aoFechar={() => setPerfilPublico(null)}
        />

        {/* Os avisos também aqui. Só o erro era desenhado neste ramo, e três
            `avisar()` de fora da sala — "Você entrou", "Perfil salvo", "Você
            saiu da conta" — mudavam o estado sem que nada na árvore olhasse
            para ele: a pessoa salvava o perfil e a tela não dizia nada. */}
        <Flutuantes avisos={estado.avisos} erro={estado.erro} />
        {bloqueioAtual}
        {/* Fora da sala não há mesa para voltar nem partida para abandonar:
            só as regras. O ☰ completo pressupõe as duas coisas. */}
        {regrasAbertas && (estado.retrato ? (
          <Menu
            retrato={estado.retrato}
            partida={estado.retrato.match}
            eu={estado.eu ?? ''}
            aoFechar={() => setRegrasAbertas(false)}
            aoSair={sairDaMesa}
            aoEncerrar={() => { enviar('host:endMatch'); setRegrasAbertas(false); }}
          />
        ) : (
          <Folha
            rotulo="Como se joga"
            aoFechar={() => setRegrasAbertas(false)}
            cabecalho={<h2 style={{ fontSize: 'var(--t-destaque)' }}>Como se joga</h2>}
          >
            <Regras />
            <button onClick={() => setRegrasAbertas(false)}>Voltar</button>
          </Folha>
        ))}
      </Casca>
    );
  }

  const retrato = estado.retrato;
  const eu = estado.eu!;
  const souEu = retrato.players.find((p) => p.id === eu);
  const partida = retrato.match;
  const acabou = partida?.endReason != null;
  const nome = (id: string) => retrato.players.find((p) => p.id === id)?.nickname ?? '—';

  return (
    /* Largo só com partida em curso e não terminada: no lobby e no resumo do
       fim não há chat lateral, e esticar a coluna só afastaria os botões. */
    <Casca largo={partida !== null && !acabou}>
      <FaixaConexao estado={estado.conexao} />

      {retrato.status === 'PAUSADA' && (
        <Pausa
          retrato={retrato}
          eu={eu}
          aoResolver={(action) => enviar('host:resolveAbsence', { action })}
        />
      )}

      {/* Perfil sobre a sala, como as regras: quem troca de cara no lobby
          quer voltar para o lobby, não recomeçar de algum lugar. */}
      <FolhaDePerfil
        slug={perfilPublico}
        meuSlug={estado.conta?.slug}
        aoFechar={() => setPerfilPublico(null)}
      />

      {perfilAberto && (
        <Folha rotulo="Trocar apelido e cara" semTopo aoFechar={() => setPerfilAberto(false)}>
          <Perfil
            /**
             * R-4 do plano 01 §5.1, e a armadilha desta fase.
             *
             * Logado, o editor parte da identidade da CONTA — nunca da que a
             * mesa mostra. Se a sala desempatou para "João (2)" porque já
             * havia um João, e este campo viesse do assento, salvar gravaria o
             * sufixo NA CONTA: a pessoa passaria a se chamar "João (2)" em
             * todas as salas, para sempre, por causa de uma mesa de uma noite.
             */
            inicial={estado.conta
              ? { nickname: estado.conta.apelido, avatar: estado.conta.avatar as AvatarProto }
              : souEu}
            jaNaMesa={retrato.players}
            eu={eu}
            comConta={estado.conta !== null}
            aoVoltar={() => setPerfilAberto(false)}
            aoConfirmar={(nickname, avatar) => {
              // A mesa muda sempre. A CONTA muda só se houver conta — e é ela
              // que sobrevive à sala.
              enviar('player:setProfile', { nickname, avatar });
              if (estado.conta) {
                void salvarPerfilDaConta(nickname, avatar)
                  .then((r) => definir({ conta: r.conta }))
                  .catch(() => errar('Não deu para salvar no seu perfil.'));
              }
              setPerfilAberto(false);
            }}
          />
        </Folha>
      )}

      {acabou && partida ? (
        <Fim
          retrato={retrato}
          eu={eu}
          partida={partida}
          aoRevanche={() => enviar('host:rematch')}
          aoSair={sairDaMesa}
          aoVoltarAoLobby={() => enviar('host:toLobby')}
        />
      ) : partida ? (
        <>
          <Mesa
            retrato={retrato}
            eu={eu}
            partida={partida}
            selecionada={estado.cartaSelecionada}
            aoSelecionar={(id) => definir({ cartaSelecionada: id })}
            aoApostar={(bet) => enviar('move:bet', {
              matchId: partida.matchId,
              roundNumber: partida.roundNumber,
              trickNumber: partida.trickNumber,
              bet,
            })}
            aoAbrirRegras={() => setRegrasAbertas(true)}
            aoEnviarChat={(text) => enviar('chat:send', { text })}
            aoAbrirPerfil={(slug) => setPerfilPublico(slug)}
            aoSilenciar={(playerId, silenciado) => enviar('host:silenciar', { playerId, silenciado })}
            mudos={mudos}
            aoAlternarMudo={alternarMudoLocal}
            aoExpulsar={(playerId) => enviar('host:kick', { playerId })}
            preJogada={estado.cartaPreJogada?.cardId ?? null}
            aoPreJogar={(cardId) => definir({
              // `null` é o toque que desarma. Armada, a carta anota a mão em
              // que foi armada — é o que impede um gatilho esquecido de
              // disparar numa rodada seguinte.
              cartaPreJogada: cardId === null ? null : {
                cardId,
                roundNumber: partida.roundNumber,
                trickNumber: partida.trickNumber,
              },
            })}
            aoJogar={(cardId) => {
              enviar('move:playCard', {
                matchId: partida.matchId,
                roundNumber: partida.roundNumber,
                trickNumber: partida.trickNumber,
                cardId,
              });
              definir({ cartaSelecionada: null });
            }}
          />
          {partida.phase === 'RESOLUCAO' && <Resolucao partida={partida} nome={nome} />}
        </>
      ) : (
        <Lobby
          retrato={retrato}
          eu={eu}
          aoIniciar={() => enviar('host:startMatch')}
          aoExpulsar={(playerId) => enviar('host:kick', { playerId })}
          aoAdicionarBot={(difficulty) => enviar('host:addBot', { difficulty })}
          aoRemoverBot={(playerId) => enviar('host:removeBot', { playerId })}
          aoAbrirPerfil={() => setPerfilAberto(true)}
          aoAbrirRegras={() => setRegrasAbertas(true)}
          aoSair={sairDaMesa}
          aoEnviarChat={(text) => enviar('chat:send', { text })}
          aoAssistir={(assistir) => enviar('player:setSpectator', { spectator: assistir })}
          aoDarPronto={(pronto) => enviar('player:setPronto', { pronto })}
          aoSilenciar={(playerId, silenciado) => enviar('host:silenciar', { playerId, silenciado })}
          mudos={mudos}
          aoAlternarMudo={alternarMudoLocal}
        />
      )}

      <Flutuantes avisos={estado.avisos} erro={estado.erro} />
      {bloqueioAtual}
      {regrasAbertas && (
        <Menu
          retrato={retrato}
          partida={partida}
          eu={eu}
          aoFechar={() => setRegrasAbertas(false)}
          aoSair={sairDaMesa}
          aoEncerrar={() => { enviar('host:endMatch'); setRegrasAbertas(false); }}
        />
      )}
    </Casca>
  );
}

/**
 * O perfil público, sobre a tela que estiver aberta.
 *
 * Vive numa função porque é renderizado nos **dois** ramos do `App` — o de
 * fora da sala e o de dentro dela. Ele estava só no de dentro, e por isso
 * "meu perfil" na home não abria nada: o botão mudava o estado e nada na
 * árvore daquele ramo olhava para ele.
 *
 * É o tipo de defeito que o typecheck não pega e o teste unitário não alcança,
 * porque nada está errado — só ausente.
 */
function FolhaDePerfil({ slug, meuSlug, aoFechar }: {
  slug: string | null;
  meuSlug: string | undefined;
  aoFechar: () => void;
}) {
  if (!slug) return null;
  // Sem embrulho: o `PerfilPublico` já abre a própria `Folha`, e uma
  // sobreposição em volta dela eram dois véus e duas rolagens empilhados.
  return <PerfilPublico slug={slug} meu={slug === meuSlug} aoFechar={aoFechar} />;
}

function Casca({ children, largo = false }: { children: React.ReactNode; largo?: boolean }) {
  return (
    <main
      /* Largura, respiro e áreas seguras vivem no CSS (`.casca`), e não aqui,
         porque dependem de media query — e `style` inline não tem media query.
         `largo` só é ligado na MESA: é a única tela com duas coisas para olhar
         ao mesmo tempo. */
      className={largo ? 'casca casca--mesa' : 'casca'}
    >
      {children}
    </main>
  );
}

/**
 * Os avisos que flutuam no alto: a narração da mesa e o erro.
 *
 * As duas regiões ficam SEMPRE montadas, mesmo vazias. Região viva que nasce
 * já com o texto dentro não é anunciada por metade dos leitores de tela — eles
 * observam mudança numa região que já conheciam, e não a chegada dela.
 *
 * `status` para a narração (espera a vez de falar) e `alert` para o erro
 * (interrompe): são urgências diferentes, e por isso dois nós e não um.
 */
function Flutuantes({ avisos, erro }: {
  avisos: { id: string; texto: string }[];
  erro: string | null;
}) {
  return (
    <div className="avisos-flutuantes">
      <div role="alert">
        {erro && (
          <div className="toast toast--erro">
            <Icone nome="alerta" tamanho={18} />
            <span>{erro}</span>
          </div>
        )}
      </div>
      <div role="status">
        {/* Três à vista, dos quatro que a loja guarda: quatro empilhados
            cobriam os assentos de cima da mesa em 360 px, e o quarto é sempre
            o mais velho — o que já deu tempo de ler. */}
        {avisos.slice(0, 3).map((a) => (
          <div key={a.id} className="toast">
            <Icone nome="info" tamanho={18} />
            <span>{a.texto}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * O erro de uma rota HTTP, dito em português.
 *
 * `ErroApi.message` cai no `code` quando a resposta não traz `motivo` — e
 * então a tela mostrava a palavra crua do protocolo. Quem batia no teto de
 * salas por hora lia **"RATE_LIMITED"**, em inglês, num produto que só fala
 * português (P6). O caminho do socket já passava por `frase()`; o do HTTP não,
 * e a diferença não tinha razão de ser.
 */
const erroEmPortugues = (e: unknown): string => {
  const erro = e as { codigo?: string; message?: string };
  return frase(erro.codigo, erro.codigo ?? erro.message ?? 'ERRO');
};

async function criar(apelido: string, avatar: AvatarProto, entrar: (s: sessao.Sessao) => void) {
  try { entrar(await sessao.criarSala(apelido, avatar)); }
  catch (e) { errar(erroEmPortugues(e)); }
}

async function juntar(codigo: string, apelido: string, avatar: AvatarProto, entrar: (s: sessao.Sessao) => void) {
  try { entrar(await sessao.entrarNaSala(codigo, apelido, avatar)); }
  catch (e) { errar(erroEmPortugues(e)); }
}

/**
 * O caminho de um quadro do servidor.
 *
 * Duas decisões em sequência, e elas são diferentes: o **reconciliador** olha a
 * versão e diz se este quadro pode ser aplicado; o **redutor** olha o conteúdo
 * e diz se sabe aplicá-lo. Qualquer um dos dois em dúvida termina no mesmo
 * lugar — pedir o retrato ao servidor, que é a autoridade.
 */
function receber(
  msg: { type: string; payload: unknown; stateVersion?: number },
  reconciliador: Reconciler,
  conexao: () => Conexao | null,
): void {
  if (msg.type === 'error') {
    const p = msg.payload as { code: string; params?: { motivo?: string } };

    // Versão de protocolo não é um erro de jogada: é o cliente inteiro velho
    // demais para falar com este servidor, e não há comando que vá funcionar
    // depois dele. Vira bloqueio de conexão — que é a tela que manda recarregar
    // — em vez de mais um aviso vermelho no rodapé (`05` §3).
    if (p.code === 'PROTOCOL_VERSION') {
      definir({ conexao: 'DESATUALIZADO' });
      return;
    }

    errar(frase(p.params?.motivo, p.code));
    return;
  }

  const decisao = reconciliador.receive({ type: msg.type, stateVersion: msg.stateVersion ?? 0 });

  if (decisao.action === 'RESYNC') {
    conexao()?.enviar('room:resync' as never, {});
    return;
  }
  if (decisao.action === 'DISCARD') return;

  if (msg.type === 'room:snapshot') {
    definir({ retrato: msg.payload as Retrato, cartaSelecionada: null });
    return;
  }

  narrar(msg);

  const atual = ler().retrato;
  const reduzido = atual ? reduzir(atual, msg) : null;

  if (reduzido) {
    definir({ retrato: reduzido });
    return;
  }

  // O redutor não soube: o retrato inteiro resolve, como sempre resolveu.
  conexao()?.enviar('room:resync' as never, {});
}

/** Nada que muda a mesa pode acontecer em silêncio. */
function narrar(msg: { type: string; payload: unknown }) {
  const p = (msg.payload ?? {}) as Record<string, never>;
  const retrato = ler().retrato;
  const nome = (id: string | undefined) => retrato?.players.find((x) => x.id === id)?.nickname ?? 'alguém';

  switch (msg.type) {
    case 'move:autoPlayed': {
      const kind = p['kind'] as unknown as string;
      const valor = p['value'] as unknown;
      avisar(`${nome(p['playerId'])} ficou sem tempo: ${kind === 'BET' ? `apostou ${String(valor)}` : 'jogou sozinho'}`);
      break;
    }
    // `trick:resolved` NÃO vira aviso genérico: quem anuncia a vaza é a faixa
    // do topo da Mesa, que aparece junto das cartas ainda na mesa e some
    // sozinha. Os dois juntos diziam a mesma coisa em dois lugares, e o de
    // baixo ficava depois do chat, longe do que estava sendo explicado.
    case 'match:resumed': avisar('Partida retomada'); break;
    case 'round:aborted': avisar('A rodada recomeçou sem quem saiu'); break;
    case 'round:revealed': avisar('Cartas na mesa'); break;
    case 'system:notice':
      if ((p['code'] as unknown as string) === 'PLAYER_DOOMED') {
        avisar(`${nome((p['params'] as unknown as { playerId: string }).playerId)} já era — cai nesta rodada`);
      }
      if ((p['code'] as unknown as string) === 'MATCH_DECIDED_EARLY') {
        const puladas = (p['params'] as unknown as { skippedTricks: number }).skippedTricks;
        avisar(`Já está decidido — ${puladas === 1 ? 'a última mão não muda' : `as ${puladas} mãos que faltam não mudam`} nada`);
      }
      if ((p['code'] as unknown as string) === 'ABANDONO_BOT_ASSUMIU') {
        const q = p['params'] as unknown as { apelido: string; bot: string };
        avisar(`${q.apelido} sumiu — ${q.bot} assumiu a mão e a aposta`);
      }
      if ((p['code'] as unknown as string) === 'EXPULSO_BOT_ASSUMIU') {
        const q = p['params'] as unknown as { apelido: string; bot: string };
        // "foi expulso"/"foi expulsa" obrigaria a adivinhar o gênero de um
        // apelido. A voz ativa não concorda com nada e diz a mesma coisa.
        avisar(`O host expulsou ${q.apelido} — ${q.bot} assumiu a mão e a aposta`);
      }
      break;
    default: break;
  }
}
