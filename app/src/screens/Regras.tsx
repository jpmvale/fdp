import { Icone, type NomeDoIcone } from '../components/Icone';

/** Da menor para a maior. O naipe não entra: ele não vale nada. */
const ORDEM = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

/**
 * As regras, acessíveis a qualquer momento sem sair da partida (RF-015).
 *
 * Sobreposição e não tela nova: quem abre as regras está jogando e
 * quer voltar para ela. Sair da partida para consultar como se aposta seria o
 * pior momento possível para perder a mesa de vista.
 *
 * O texto sai de `docs/02`, encurtado para o que se consulta no meio do jogo —
 * não é a especificação, é a cola. Cada afirmação aqui tem uma `RJ-###` por
 * trás; onde o resumo e o motor divergirem, o motor está certo.
 */
export function Regras() {
  return (
    <div className="pilha regras">
    <Bloco titulo="O objetivo" icone="alvo">
      Você começa com <b>5 vidas</b>. A cada rodada declara <b>quantas mãos
      vai ganhar</b>. Errou a aposta, perde uma vida por mão de diferença —
      para mais ou para menos. Zerou, está fora. Último de pé vence.
    </Bloco>

    <Bloco titulo="A aposta que ninguém quer" icone="cadeado">
      A soma das apostas da mesa <b>nunca pode fechar</b> com o número de
      mãos da rodada. Quem aposta por último fica proibido do valor que
      fecharia a conta — e é obrigado a estragar a vida de alguém, inclusive
      a própria. <b>Não existe rodada em que todo mundo acerta.</b>
    </Bloco>

    <Bloco titulo="Jogando as mãos" icone="cartas">
      Ganha a mão a <b>carta mais alta</b>, nesta ordem:
      {/* A ordem desenhada, e não numa frase: é a única tabela do jogo, e é
          ela que se consulta no meio da partida. As pontas dizem o sentido
          com palavras — sem isso, quem joga truco leria ao contrário. */}
      <div className="regras-ordem">
        <span className="regras-ordem-ponta">menor</span>
        <ol className="regras-ordem-cartas">
          {ORDEM.map((valor) => <li key={valor}>{valor}</li>)}
        </ol>
        <span className="regras-ordem-ponta">maior</span>
      </div>
      E é só isso:
      <ul className="regras-lista">
        <li><b>Naipe não vale nada</b> — é ilustração da carta.</li>
        <li><b>Não existe trunfo</b> nem manilha.</li>
        <li><b>Não precisa seguir naipe</b>: todas as suas cartas são sempre jogáveis.</li>
        <li>Empate na maior carta? <b>Ninguém leva a mão.</b></li>
      </ul>
    </Bloco>

    <Bloco titulo="A rodada de uma carta só" icone="olhoCortado">
      Na rodada de 1 carta, você <b>não vê a sua própria carta</b>. Ela fica
      virada para fora, à vista de todos os outros. Você aposta olhando a
      cara e as cartas deles — e eles, a sua.
    </Bloco>

    <Bloco titulo="Já era" icone="caveira">
      Quando alguém não tem mais como acertar a aposta e vai perder mais
      vidas do que tem, a mesa mostra <b>☠ já era</b>. É conta pública:
      qualquer um faria, e esconder só penalizaria quem não faz de cabeça.
    </Bloco>

    <Bloco titulo="Se alguém cair" icone="pausa">
      A partida <b>pausa</b> e espera. Passado um tempo, o host decide entre
      seguir sem a pessoa ou encerrar. Quem volta antes disso senta de novo
      no mesmo lugar, com as mesmas cartas.
    </Bloco>

    </div>
  );
}

function Bloco({ titulo, icone, children }: {
  titulo: string;
  icone: NomeDoIcone;
  children: React.ReactNode;
}) {
  return (
    <section className="cartao regras-bloco">
      <div className="regras-bloco-topo">
        <span className="regras-bloco-icone"><Icone nome={icone} tamanho={18} /></span>
        <h2 className="regras-bloco-titulo">{titulo}</h2>
      </div>
      {/* `div`, e não `p`: o bloco das mãos traz listas, e lista dentro de
          parágrafo é HTML inválido — o navegador fecha o `p` sozinho e o
          estilo do texto para de valer no meio do bloco. */}
      <div className="regras-bloco-texto">{children}</div>
    </section>
  );
}
