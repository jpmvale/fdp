import { useState } from 'react';
import { ROOM_CODE_LENGTH, type ModoDeFila } from '@fdp/protocol';
import { Icone } from '../components/Icone';

/**
 * Home: só a porta de entrada.
 *
 * Quem você é na mesa fica no Perfil, na tela seguinte. Juntei as duas por um
 * tempo para economizar um passo, mas separar é o que o design pede e tem uma
 * razão melhor: entrar por link não é a mesma coisa que criar sala, e a Home
 * enxuta deixa as duas portas do mesmo tamanho.
 *
 * O desenho vive em `estilos/entrada.css` (`.home-*`). A hierarquia é a dos
 * três pesos de botão: UMA ação principal (criar sala — ou entrar na sala,
 * para quem chegou por convite), as filas e o código como secundárias, e
 * conta e regras como linhas de lista no rodapé, sem contorno próprio.
 */
export function Home({
  aoCriar, aoEntrar, aoAbrirRegras, codigoInicial, conta, aoAbrirConta, aoSairDaConta,
  aoEditarPerfil, aoVerPerfil, aoEntrarNaFila, temConta,
}: {
  aoCriar: () => void;
  aoEntrar: (codigo: string) => void;
  aoAbrirRegras: () => void;
  codigoInicial: string;
  /** `null` é visitante, e é o estado normal (plano 01, I-1). */
  conta: { slug: string; apelido: string } | null;
  aoAbrirConta: () => void;
  aoSairDaConta: () => void;
  /** Só com conta: sem ela não há nada que sobreviva ao fim da sala. */
  aoEditarPerfil: () => void;
  /** O próprio perfil, com o histórico de partidas. */
  aoVerPerfil: () => void;
  /** As filas públicas (plano 03). Só a ranqueada exige conta (D-1). */
  aoEntrarNaFila: (modo: ModoDeFila) => void;
  temConta: boolean;
}) {
  const [codigo, setCodigo] = useState(codigoInicial.toUpperCase());
  const completo = codigo.length === ROOM_CODE_LENGTH;

  // Quem chegou por convite já traz o código inteiro, e para essa pessoa a
  // ação principal da tela é "Entrar na sala". Com "Criar sala" ainda em roxo
  // no topo, o primeiro botão que o olho encontra cria OUTRA mesa — vazia, com
  // os amigos esperando na de verdade. A ordem dos blocos não muda (é decisão
  // de produto); só o peso. Sai de `codigoInicial`, e não de `completo`, para
  // o botão do topo não trocar de cara enquanto alguém digita lá embaixo.
  const porConvite = codigoInicial.length === ROOM_CODE_LENGTH;

  return (
    <div className="home">
      <header className="home-topo">
        {/* A marca. `alt=""`: o nome está escrito no `<h1>` ao lado, e um
            leitor de tela dizendo "FDP, FDP" não ajuda ninguém.

            Dois arquivos que já existiam em `public/` (ícone do manifesto e
            do iOS), e nenhum novo: no celular comum (2x) o navegador escolhe o
            de 180 px, que pesa 19 KB; o de 512 (122 KB) só desce em tela de
            densidade maior, onde o pequeno ficaria borrado. `width`/`height`
            reservam o espaço antes de a imagem chegar — sem salto de layout no
            caminho do link até "Criar sala". */}
        <span className="home-marca" aria-hidden>
          <img
            src="/apple-touch-icon.png"
            srcSet="/apple-touch-icon.png 180w, /icone.png 512w"
            sizes="96px"
            width={96}
            height={96}
            alt=""
            decoding="async"
          />
        </span>
        <div className="home-titulo">
          <h1>FDP</h1>
          {/* O que sobrou das duas linhas de texto: quantas pessoas cabem. É a
              única coisa dali que alguém precisa saber antes de decidir entrar,
              e cabe num símbolo. */}
          <span className="home-lotacao numero">
            <Icone nome="pessoas" tamanho={18} />
            2–8
            <span className="sr-only">jogadores</span>
          </span>
        </div>
      </header>

      <button
        className={porConvite ? 'fantasma grande com-icone' : 'grande com-icone'}
        onClick={aoCriar}
      >
        <Icone nome="mais" />
        Criar sala
      </button>

      <div className="divisor">ou</div>

      {/* As filas ficam ABAIXO de "criar sala", e não acima.

          A sala por link é o caminho principal do FDP e continua sendo (plano
          03, I-1): a fila é mais um caminho, nunca o caminho. Pôr "Jogar agora"
          no topo transformaria um jogo que se joga com os amigos num jogo que
          se joga com estranhos, por decisão de layout. */}
      <div className="home-bloco">
        <span className="rotulo">jogar com quem estiver online</span>
        {/* Os dois lado a lado, e empilhados quando não couberem.

            `flex: 1` sozinho NÃO encolhe abaixo do conteúdo — `min-width: auto`
            segura o item no tamanho do texto —, e a 200% de zoom "Ranqueada"
            transbordava a tela em 19 px. Rolagem horizontal é falha de WCAG
            1.4.10, e foi o CA-144 que a encontrou.

            `flex-basis` com `wrap` (em `.home-filas`) resolve sem cortar
            palavra nem pôr reticências: enquanto os dois cabem ficam lado a
            lado, e quando não cabem empilham. */}
        <div className="home-filas">
          <button className="fantasma com-icone" onClick={() => aoEntrarNaFila('NORMAL')}>
            <Icone nome="raio" className="home-fila-raio" />
            Jogar agora
          </button>
          <button className="fantasma com-icone" onClick={() => aoEntrarNaFila('RANQUEADA')}>
            <Icone nome="trofeu" className="home-fila-trofeu" />
            Ranqueada
          </button>
        </div>
        <span className="home-dica">
          {/* Dizer o requisito ANTES do clique. Descobrir que precisa de conta
              depois de já ter escolhido é o passo em que se perde gente. */}
          {temConta
            ? 'Mesa de 4 a 8 pessoas, começando direto.'
            : 'A ranqueada precisa de conta — é onde o seu elo mora.'}
        </span>
      </div>

      <div className="divisor">ou</div>

      <div className="home-bloco">
        <span className="rotulo">entrar com código</span>
        <CaixasDeCodigo valor={codigo} aoMudar={setCodigo} />
        {/* Apagado enquanto falta letra, roxo quando o código fecha: é o botão
            de enviar deste pequeno formulário, e aceso só quando há o que
            enviar ele não disputa o olho com "Criar sala" na tela vazia. */}
        <button
          className={completo ? 'com-icone' : 'fantasma com-icone'}
          disabled={!completo}
          onClick={() => aoEntrar(codigo)}
        >
          Entrar na sala
          <Icone nome="avancar" tamanho={18} />
        </button>
      </div>

      <div className="home-rodape">
        {/* A conta fica ABAIXO das duas portas, e de propósito.

            Ela não é caminho para jogar: quem chega por link não passa por aqui,
            e pôr "Entrar na conta" acima de "Criar sala" faria o jogo parecer
            que pede cadastro (plano 01, I-1). É oferta, não portão. */}
        {conta ? (
          <div className="home-conta">
            <div className="home-conta-quem">
              {/* A Home só sabe o apelido (a cara mora na conta, e não chega
                  aqui), então a inicial faz as vezes de avatar. Decoração: o
                  nome está escrito ao lado. */}
              <span className="home-monograma" aria-hidden>
                {Array.from(conta.apelido.trim())[0] ?? '?'}
              </span>
              <span className="home-conta-nome">
                entrando como <b>{conta.apelido}</b>
              </span>
              <button className="sutil com-icone" onClick={aoSairDaConta}>
                <Icone nome="sair" tamanho={18} />
                sair
              </button>
            </div>
            {/* RF-078. Editar o perfil só existia DENTRO da sala, e isso deixava
                a conta sem dono: o apelido e a cara com que a pessoa entra em
                toda mesa só podiam ser trocados estando numa — e a foto, que é
                da conta e não da sala, junto. Aqui é o único lugar fora da
                partida em que a conta aparece, então é aqui que ela se edita. */}
            <div className="home-conta-acoes">
              {/* Ver o próprio perfil só existia DENTRO da partida, pelo assento
                  — e o assento é de quem está jogando, então quem não estava numa
                  mesa não tinha caminho nenhum até o próprio histórico. */}
              <button className="fantasma com-icone" onClick={aoVerPerfil}>
                <Icone nome="pessoa" tamanho={18} />
                meu perfil
              </button>
              <button className="fantasma com-icone" onClick={aoEditarPerfil}>
                <Icone nome="lapis" tamanho={18} />
                editar
              </button>
            </div>
          </div>
        ) : (
          <button className="sutil home-item" onClick={aoAbrirConta}>
            <Icone nome="pessoa" />
            <span>Entrar ou criar conta</span>
            <Icone nome="avancar" tamanho={18} className="home-item-seta" />
          </button>
        )}

        {/* `07` §2.1. Faltava aqui, que é o único lugar onde alguém chega sem
            nunca ter visto o jogo: no lobby e na mesa as regras já estavam no ☰,
            mas quem abre o link e não conhece FDP para nesta tela. */}
        <button className="sutil home-item" onClick={aoAbrirRegras}>
          <Icone nome="ajuda" />
          <span>Como se joga</span>
          <Icone nome="avancar" tamanho={18} className="home-item-seta" />
        </button>
      </div>
    </div>
  );
}

/**
 * Cinco caixas, um caractere cada.
 *
 * É UM campo só por baixo: cinco `<input>` de verdade dariam cinco alvos de
 * foco, colagem quebrada e teclado brigando com o autofill. As caixas são
 * desenho; quem guarda o texto é o campo invisível por cima delas.
 *
 * Como o campo é invisível, o anel de foco dele também é: quem mostra o foco
 * é o contêiner, com `:focus-within`, acendendo a caixa onde a próxima letra
 * vai cair (`.home-casa--vez`) — sem isso, quem navega por teclado chegava
 * aqui e não via nada mudar.
 */
function CaixasDeCodigo({ valor, aoMudar }: { valor: string; aoMudar: (v: string) => void }) {
  const casas = Array.from({ length: ROOM_CODE_LENGTH });
  // Com o código completo o cursor está depois da última letra, e é a última
  // caixa que segura o anel de foco.
  const vez = Math.min(valor.length, ROOM_CODE_LENGTH - 1);

  return (
    <div className="home-codigo">
      <div className="home-casas" aria-hidden>
        {casas.map((_, i) => (
          <span
            key={i}
            className={[
              'home-casa',
              valor[i] ? 'home-casa--cheia' : '',
              i === vez ? 'home-casa--vez' : '',
            ].join(' ')}
          >
            {valor[i] ?? ''}
          </span>
        ))}
      </div>

      <input
        className="home-codigo-campo"
        value={valor}
        onChange={(e) => aoMudar(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, ROOM_CODE_LENGTH))}
        maxLength={ROOM_CODE_LENGTH}
        inputMode="text"
        autoCapitalize="characters"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        aria-label="Código da sala"
      />
    </div>
  );
}
