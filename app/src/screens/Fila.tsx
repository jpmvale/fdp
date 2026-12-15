import { useEffect, useRef, useState } from 'react';
import type { Avatar, ModoDeFila } from '@fdp/protocol';
import { entrarNaFila, type EstadoDaFila, type NaFila, type Pareamento } from '../net/fila';
import { Folha } from '../components/Folha';
import { Icone } from '../components/Icone';

/** O que a fila precisa saber de quem entra. Sem conta, vem daqui. */
export interface IdentidadeNaFila {
  nickname?: string | undefined;
  avatar?: Avatar | undefined;
}

const MINIMO = 4;
const MAXIMO = 8;

/**
 * A tela de espera (plano 03 §5).
 *
 * A tela existe enquanto o socket existe, e é isso que a mantém honesta: não há
 * estado de "na fila" guardado em lugar nenhum do cliente que pudesse sobreviver
 * a uma queda e mentir para a pessoa.
 */
export function Fila({ modo, identidade, aoParear, aoFechar }: {
  modo: ModoDeFila;
  identidade: IdentidadeNaFila;
  aoParear: (p: Pareamento) => void;
  aoFechar: () => void;
}) {
  const [espera, setEspera] = useState<EstadoDaFila | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [caiu, setCaiu] = useState(false);
  const [agora, setAgora] = useState(Date.now());
  const conexao = useRef<NaFila | null>(null);

  useEffect(() => {
    const ligacao = entrarNaFila(modo, identidade, {
      aoEsperar: setEspera,
      aoParear,
      aoRecusar: (motivo) => setErro(RECUSAS[motivo] ?? 'Não deu para entrar na fila.'),
      aoCair: () => setCaiu(true),
    });
    conexao.current = ligacao;
    return () => ligacao.sair();
    // `identidade` de propósito fora: ela não muda com a fila aberta, e
    // incluí-la faria um objeto novo a cada render reabrir o socket — a pessoa
    // perderia o lugar na fila a cada quadro.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modo]);

  /**
   * §5.2: trocar de aplicativo TIRA da fila.
   *
   * Aqui a regra é a oposta da RJ-117b, que vale em partida — e as duas estão
   * certas. Em partida, segundo plano não pausa nada, porque a pessoa está no
   * meio de um compromisso com outras quatro e o relógio dela tem de continuar
   * correndo. Na fila, o mesmo gesto significa outra coisa: quem foi para o
   * Instagram não está esperando partida, e cair numa mesa com quatro
   * estranhos que vão esperar 45 s por uma aposta que não vem é pior para todo
   * mundo do que perder o lugar na fila.
   *
   * Uma protege um compromisso já assumido; a outra evita assumir um que não
   * vai ser cumprido.
   */
  useEffect(() => {
    const aoEsconder = (): void => {
      if (document.visibilityState !== 'hidden') return;
      conexao.current?.sair();
      setCaiu(true);
      setEspera(null);
    };
    document.addEventListener('visibilitychange', aoEsconder);
    return () => document.removeEventListener('visibilitychange', aoEsconder);
  }, []);

  // Um relógio de um segundo só para o "esperando há X" andar. Não decide nada.
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const ranqueada = modo === 'RANQUEADA';
  const naFila = espera?.naFila ?? 0;
  const faltam = Math.max(0, MINIMO - naFila);
  const segundos = espera ? Math.max(0, Math.floor((agora - espera.desde) / 1000)) : 0;
  const janela = espera?.janelaAte ?? null;
  const paraFormar = janela === null ? null : Math.max(0, Math.ceil((janela - agora) / 1000));

  return (
    <Folha
      rotulo={ranqueada ? 'Fila ranqueada' : 'Fila'}
      aoFechar={aoFechar}
      cabecalho={
        <div className="fila-topo">
          {/* O emblema é o mesmo do botão que trouxe a pessoa até aqui: raio
              para a fila aberta, troféu dourado para a ranqueada. Quem entrou
              na errada percebe antes de a mesa formar. */}
          <span className={ranqueada ? 'fila-emblema fila-emblema--ranqueada' : 'fila-emblema'}>
            <Icone nome={ranqueada ? 'trofeu' : 'raio'} tamanho={18} />
          </span>
          <h2 className="fila-titulo">Procurando mesa</h2>
          {ranqueada && <span className="etiqueta etiqueta--ouro">ranqueada</span>}
        </div>
      }
    >
      {erro && (
        <div className="cartao fila-estado">
          <span className="fila-estado-icone fila-estado-icone--alerta">
            <Icone nome="alerta" tamanho={22} />
          </span>
          <p className="fila-estado-titulo">{erro}</p>
          <button className="fantasma" onClick={aoFechar}>Voltar</button>
        </div>
      )}

      {!erro && caiu && (
        <div className="cartao fila-estado">
          <span className="fila-estado-icone">
            <Icone nome="sair" tamanho={22} />
          </span>
          <p className="fila-estado-titulo">Você saiu da fila.</p>
          <p className="fraco">
            {/* Dizer o motivo, e não só o fato. "Saiu da fila" sem explicação
                lê como defeito — e o motivo é justamente o que faz a regra
                parecer razoável em vez de arbitrária. */}
            A fila só conta com quem está de olho na tela: trocar de aplicativo
            ou perder a conexão devolve o lugar para quem está esperando.
          </p>
          <button className="com-icone" onClick={() => { setCaiu(false); location.reload(); }}>
            <Icone nome="recarregar" tamanho={18} />
            Entrar na fila de novo
          </button>
        </div>
      )}

      {!erro && !caiu && (
        <>
          <div className="cartao fila-espera">
            <Assentos ocupados={naFila} />
            <span className="fila-conta numero">
              {naFila} {naFila === 1 ? 'pessoa' : 'pessoas'}
            </span>
            <span className="fila-situacao">
              {paraFormar !== null
                ? `Mesa fechando em ${paraFormar}s — ainda dá para chegar mais gente.`
                : faltam > 0
                  ? `Faltam ${faltam} para a mesa existir.`
                  : 'Formando a mesa…'}
            </span>
            <span className="fila-tempo numero">
              <Pontinhos />
              esperando há {segundos < 60 ? `${segundos}s` : `${Math.floor(segundos / 60)}min`}
            </span>
          </div>

          {/* RF-104: o custo do abandono aparece ANTES, e não depois.
              Descobrir a punição depois de tê-la levado é o desenho que faz
              alguém abandonar o jogo, e não a partida. */}
          {ranqueada && (
            <div className="recado recado--ouro">
              <Icone nome="alerta" tamanho={16} />
              <span>
                Sair no meio de uma ranqueada conta como último lugar, e ainda
                custa 25 pontos a mais. Queda de internet não conta: dá tempo de
                voltar antes de o assento virar bot.
              </span>
            </div>
          )}

          <div className="recado">
            <Icone nome="cartas" tamanho={16} />
            <span>A mesa começa direto, sem lobby — de 4 a 8 pessoas.</span>
          </div>

          <button className="fantasma com-icone fila-sair" onClick={aoFechar}>
            <Icone nome="sair" tamanho={18} />
            Sair da fila
          </button>
        </>
      )}
    </Folha>
  );
}

const RECUSAS: Record<string, string> = {
  RANQUEADA_EXIGE_CONTA: 'A fila ranqueada precisa de conta — é onde o seu elo mora.',
  SEM_APELIDO: 'Escolha um apelido antes de entrar na fila.',
  JA_ESTA_NA_FILA: 'Você já está nesta fila.',
};

/**
 * Os lugares da mesa que está se formando, um por pessoa na fila.
 *
 * O número ao lado diz quantos são; isto mostra o quanto FALTA, que é a
 * pergunta de quem espera. Os quatro primeiros são a mesa mínima e os outros
 * quatro, o que ainda cabe — menores, porque não seguram ninguém.
 *
 * Decoração: o texto logo abaixo diz a mesma coisa com palavras, e é ele que o
 * leitor de tela lê.
 */
function Assentos({ ocupados }: { ocupados: number }) {
  return (
    <div className="fila-assentos" aria-hidden="true">
      {Array.from({ length: MAXIMO }, (_, i) => {
        const classes = [
          'fila-assento',
          i < ocupados ? 'fila-assento--ocupado' : '',
          i >= MINIMO ? 'fila-assento--extra' : '',
        ].filter(Boolean).join(' ');
        return (
          <span key={i} className={classes}>
            {i < ocupados && <Icone nome="pessoa" tamanho={i >= MINIMO ? 12 : 18} />}
          </span>
        );
      })}
    </div>
  );
}

/** Três pontinhos que respiram. Só para a espera não parecer uma tela travada. */
function Pontinhos() {
  return (
    <span className="fila-pontinhos" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="pontinho-da-fila"
          style={{ animationDelay: `${i * 0.18}s` }}
        />
      ))}
    </span>
  );
}
