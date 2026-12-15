import { useEffect, useState } from 'react';
import { CORES } from '../desempenho';
import { faixaDe } from '@fdp/rules';
import { Avatar } from '../components/Avatar';
import { Icone } from '../components/Icone';
import { Posicao } from './Fim';
import { Folha } from '../components/Folha';
import { perfilPublico, type ContaPublica } from '../net/sessao';
import { agruparPorDia, dataPorExtenso } from '../datas';
import type { Avatar as AvatarProto } from '@fdp/protocol';

interface PartidaNoPerfil {
  quando: number;
  rodadas: number;
  jogadores: number;
  colocacao: number | null;
  nota: number | null;
  acertos: number;
  jogadas: number;
  /** `null` fora da ranqueada — e `null`, não zero: zero é um delta. */
  eloDelta: number | null;
  abandonou: boolean;
  ranqueada: boolean;
}

/** `null` para quem nunca jogou ranqueada. A seção some, e é a resposta certa. */
interface EloNoPerfil {
  pontos: number;
  faixa: string;
  partidas: number;
  melhorPontos: number;
}

/** Onde a página começa, e se ainda há o que buscar. Vem do servidor. */
interface Pagina {
  pular: number;
  limite: number;
  temMais: boolean;
}

interface Resumo {
  partidas: number;
  vitorias: number;
  notaMedia: number | null;
}

/**
 * O perfil de alguém, aberto pelo assento na mesa (D-4).
 *
 * Público para quem tem o link, sem listagem nem busca: dá para mandar o seu
 * para um amigo, e ninguém acha você por apelido.
 *
 * O que NÃO aparece aqui é tão decidido quanto o que aparece — nada de e-mail,
 * nada do id interno da conta, e nada de quem jogou junto. Um perfil público
 * não é lugar de listar com quem a pessoa joga.
 */
/** Quantas partidas por vez. O servidor tem o mesmo padrão e um teto de 50. */
const POR_PAGINA = 10;

export function PerfilPublico({ slug, aoFechar, meu = false }: {
  slug: string;
  aoFechar: () => void;
  /** É o meu próprio perfil? Só muda o título — o conteúdo é o mesmo (D-4). */
  meu?: boolean;
}) {
  const [dados, setDados] = useState<
    {
      conta: ContaPublica;
      resumo: Resumo;
      elo: EloNoPerfil | null;
      partidas: PartidaNoPerfil[];
      pagina: Pagina;
    } | null
  >(null);
  const [erro, setErro] = useState<string | null>(null);
  /**
   * O "agora" congelado na abertura da folha.
   *
   * `Date.now()` no meio do render mudaria a cada quadro, e uma folha aberta na
   * virada da meia-noite veria "hoje" virar "ontem" debaixo do dedo de quem
   * está lendo. Um instante só, fixo enquanto a tela existe.
   */
  const [agora] = useState(() => Date.now());
  const [buscandoMais, setBuscandoMais] = useState(false);

  useEffect(() => {
    let vivo = true;
    void perfilPublico(slug)
      .then((r) => { if (vivo) setDados(r as never); })
      .catch(() => { if (vivo) setErro('Não achei esse perfil.'); });
    return () => { vivo = false; };
  }, [slug]);

  /**
   * Busca a próxima página e ACRESCENTA à lista.
   *
   * Acrescentar, e não trocar: quem clicou em "ver mais" quer ver mais, e
   * substituir a lista faria as dez primeiras sumirem — que é o oposto do
   * pedido, e o tipo de coisa que faz alguém achar que perdeu histórico.
   */
  const verMais = (): void => {
    if (!dados || buscandoMais) return;
    setBuscandoMais(true);
    void perfilPublico(slug, { pular: dados.partidas.length, limite: POR_PAGINA })
      .then((r) => {
        const novo = r as unknown as { partidas: PartidaNoPerfil[]; pagina: Pagina };
        setDados((atual) => atual && {
          ...atual,
          partidas: [...atual.partidas, ...novo.partidas],
          pagina: novo.pagina,
        });
      })
      .catch(() => setErro('Não deu para buscar mais partidas.'))
      .finally(() => setBuscandoMais(false));
  };

  return (
    <Folha rotulo={meu ? 'Meu perfil' : 'Perfil do jogador'} aoFechar={aoFechar}>
      {erro && (
        <p className="recado recado--perigo perfilpub-erro">
          <Icone nome="alerta" tamanho={18} />
          <span>{erro}</span>
        </p>
      )}
      {!dados && !erro && (
        <div className="perfilpub-carregando">
          {/* O esqueleto do cabeçalho segura o lugar: quando os dados chegam,
              o perfil aparece onde o olho já estava, sem a folha pular. */}
          <div className="cartao perfilpub-cabeca perfilpub-esqueleto" aria-hidden>
            <span className="perfilpub-esqueleto-avatar" />
            <span className="perfilpub-esqueleto-linhas"><span /><span /></span>
          </div>
          <p className="fraco">Carregando…</p>
        </div>
      )}

      {dados && (
        <>
          <header className="cartao perfilpub-cabeca">
            <span className="perfilpub-avatar">
              <Avatar avatar={dados.conta.avatar as AvatarProto} tamanho={64} />
            </span>
            <div className="perfilpub-quem">
              <span className="perfilpub-apelido">{dados.conta.apelido}</span>
              <span className="fraco perfilpub-slug">/{dados.conta.slug}</span>
              {/* O selo repete a faixa que o cartão de elo escreve logo abaixo:
                  é o que se vê primeiro, junto do nome. Por isso fica fora da
                  árvore de acessibilidade — lido duas vezes, seria ruído. */}
              {dados.elo && (
                <span
                  className="perfilpub-selo"
                  style={{ '--faixa': CORES_DE_FAIXA[dados.elo.faixa] ?? 'var(--texto-medio)' } as React.CSSProperties}
                  aria-hidden
                >
                  <Icone nome="estrela" tamanho={13} traco={2} />
                  {dados.elo.faixa}
                </span>
              )}
            </div>
          </header>

          <div className="perfilpub-blocos">
            <Numero rotulo="partidas" valor={String(dados.resumo.partidas)} />
            <Numero rotulo="vitórias" valor={String(dados.resumo.vitorias)} />
            {/* Média de nada não é zero: zero é uma nota ruim, ausência não é
                nota. Por isso o traço, e não um 0,0 que mentiria. */}
            <Numero
              rotulo="nota média"
              valor={dados.resumo.notaMedia === null ? '—' : dados.resumo.notaMedia.toFixed(1)}
              cor={dados.resumo.notaMedia === null ? undefined : CORES[faixaDe(dados.resumo.notaMedia)].cor}
            />
          </div>

          {/* O elo (RF-105).

              Só aparece para quem jogou ranqueada. Mostrar "1000, Prata" para
              quem nunca entrou na fila daria a entender que a pessoa jogou e
              ficou exatamente no meio — e não há como desfazer essa leitura
              com uma legenda.

              Sem classificação global e sem "você é o Nº tal": elo aqui
              responde "quanto eu jogo bem", não "quem é o melhor". */}
          {dados.elo && (
            <div
              className="perfilpub-blocos perfilpub-blocos--elo"
              style={{ '--faixa': CORES_DE_FAIXA[dados.elo.faixa] ?? 'var(--linha)' } as React.CSSProperties}
            >
              <Numero rotulo="elo" valor={String(dados.elo.pontos)} cor={CORES_DE_FAIXA[dados.elo.faixa]} />
              <Numero rotulo="faixa" valor={dados.elo.faixa} cor={CORES_DE_FAIXA[dados.elo.faixa]} />
              <Numero rotulo="ranqueadas" valor={String(dados.elo.partidas)} />
              <Numero rotulo="recorde" valor={String(dados.elo.melhorPontos)} />
            </div>
          )}

          {dados.partidas.length === 0 ? (
            <div className="cartao perfilpub-vazio">
              <span className="perfilpub-vazio-icone" aria-hidden><Icone nome="cartas" tamanho={24} /></span>
              <p className="fraco">
                Nenhuma partida ainda. Só entram no histórico as que têm ao menos
                uma pessoa com conta na mesa.
              </p>
            </div>
          ) : (
            <section className="cartao perfilpub-historico">
              <div className="entre">
                <span className="rotulo">últimas partidas</span>
                {/* Quantas estão à vista de quantas existem. Sem isto, dez
                    linhas numa conta de quarenta partidas passam a impressão de
                    que o histórico só guarda dez. */}
                <span className="fraco numero">
                  {dados.partidas.length} de {dados.resumo.partidas}
                </span>
              </div>
              {/* Agrupado por dia (RF-108).

                  Uma coluna de data em cada linha não cabe: a linha já carrega
                  colocação, tamanho da mesa, rodadas, acertos, elo e nota, e a
                  tela é desenhada para 360 px. Um cabeçalho por dia não custa
                  largura nenhuma — e junta as quatro partidas da mesma noite,
                  que é como elas aconteceram. */}
              {agruparPorDia(dados.partidas, (p) => p.quando, agora).map((dia, d) => (
                /* A chave leva o índice porque o rótulo NÃO é único: o
                   agrupamento respeita a ordem que veio do servidor, então o
                   mesmo dia separado por outro dia rende dois grupos com o
                   mesmo nome. Hoje o servidor ordena por data e isso não
                   acontece — chave duplicada seria um defeito latente
                   esperando a primeira mudança de ordenação. */
                <div key={`${dia.rotulo}-${String(d)}`} className="perfilpub-dia">
                  {/* Separador, e não cabeçalho.

                      Com a mesma classe `.rotulo` de "últimas partidas", o dia
                      ficava com o peso visual de uma seção irmã — "HOJE" lia
                      como um título no mesmo nível, e não como uma divisão
                      DENTRO da lista. O fio à direita resolve sem inventar
                      tipografia nova: é a forma que já se reconhece como
                      divisória, em qualquer aplicativo de conversa. */}
                  <div className="perfilpub-dia-rotulo">
                    <span>{dia.rotulo}</span>
                    <span aria-hidden className="perfilpub-dia-fio" />
                  </div>
                  {dia.itens.map((p, i) => (
                <div
                  key={i}
                  /* A data completa fica no `title` e no rótulo acessível: o
                     cabeçalho do dia é curto de propósito, e curto perde a
                     hora — duas partidas do mesmo dia ficariam
                     indistinguíveis (RNF-038). */
                  title={dataPorExtenso(p.quando)}
                  aria-label={`Partida de ${dataPorExtenso(p.quando)}`}
                  className={p.colocacao === 1 ? 'perfilpub-partida perfilpub-partida--venceu' : 'perfilpub-partida'}
                >
                  {/* O pódio com a mesma medalha da tela de fim: um desenho só
                      para "2º lugar" no produto inteiro. Do 4º para baixo, o
                      número com o ordinal, como sempre foi. */}
                  <span className="perfilpub-lugar">
                    {p.colocacao !== null && p.colocacao <= 3
                      ? <Posicao lugar={p.colocacao} />
                      : <span className="numero">{p.colocacao === null ? '—' : `${p.colocacao}º`}</span>}
                  </span>
                  <span className="perfilpub-partida-meio">
                    <span className="perfilpub-partida-mesa">
                      {p.jogadores} na mesa · {p.rodadas} rodadas
                    </span>
                    <span className="perfilpub-partida-extra">
                      <span className="perfilpub-acertos numero">
                        <Icone nome="alvo" tamanho={13} traco={2} />
                        {p.acertos}/{p.jogadas}
                        <span className="sr-only"> em cheio</span>
                      </span>
                      {/* O delta de elo, só nas ranqueadas. O sinal é explícito
                          no positivo: "+12" e "12" leem diferente numa coluna em
                          que a metade dos números é negativa. */}
                      {p.ranqueada && p.eloDelta !== null && (
                        <span
                          title={p.abandonou ? 'você saiu no meio desta' : undefined}
                          className={p.eloDelta >= 0 ? 'perfilpub-delta numero' : 'perfilpub-delta perfilpub-delta--perda numero'}
                        >
                          {p.eloDelta >= 0 ? '+' : ''}{p.eloDelta}
                          {p.abandonou && ' ⚑'}
                        </span>
                      )}
                    </span>
                  </span>
                  <span
                    className="perfilpub-nota numero"
                    style={{ color: p.nota === null ? 'var(--texto-apagado)' : CORES[faixaDe(p.nota)].cor }}
                  >
                    {p.nota === null ? '—' : p.nota.toFixed(1)}
                  </span>
                </div>
                  ))}
                </div>
              ))}

              {dados.pagina.temMais && (
                <button
                  className="fantasma com-icone perfilpub-mais"
                  onClick={verMais}
                  disabled={buscandoMais}
                >
                  <Icone nome="baixo" />
                  {buscandoMais ? 'Buscando…' : 'Ver mais partidas'}
                </button>
              )}
            </section>
          )}
        </>
      )}
    </Folha>
  );
}

/**
 * As faixas, em cor.
 *
 * Reaproveita os tokens que já existem em vez de inventar cinco cores novas: o
 * jogo já tem uma paleta, e um segundo sistema de cor com outra lógica faria a
 * mesma tela falar duas línguas. Cor nunca é o único canal — o nome da faixa
 * está escrito ao lado (RNF-031).
 */
const CORES_DE_FAIXA: Record<string, string | undefined> = {
  Bronze: 'var(--texto-apagado)',
  Prata: 'var(--texto-medio)',
  Ouro: 'var(--nota-media)',
  Platina: 'var(--nota-alta)',
  Diamante: 'var(--nota-otima)',
};

function Numero({ rotulo, valor, cor }: { rotulo: string; valor: string; cor?: string | undefined }) {
  return (
    <div className="perfilpub-numero">
      <span className="perfilpub-numero-valor numero" style={cor ? { color: cor } : undefined}>
        {valor}
      </span>
      <span className="rotulo">{rotulo}</span>
    </div>
  );
}
