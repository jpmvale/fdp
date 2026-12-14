/**
 * Os ícones do FDP, desenhados aqui.
 *
 * Antes eram caracteres: ☰ ✕ ← ✓ ↻ ⧉ ☠, e emoji para o resto (🔇 💬). Dois
 * problemas, e o segundo é o que decidiu:
 *
 * - Caractere herda a fonte do sistema. O ☰ do Android não é o do iPhone, o ✕
 *   muda de peso entre navegadores, e o ⧉ simplesmente não existe em metade
 *   deles — vira um quadrado vazio, que é o desenho de "falhou".
 * - Emoji tem cor própria e ignora a do texto. Um 🔇 não fica cinza quando o
 *   botão está desligado nem roxo quando está ativo: o estado do botão não
 *   chega ao ícone.
 *
 * SVG em linha, e não arquivo nem fonte de ícones: a CSP é fechada em `'self'`
 * (RF-077 já decidiu isso para as marcas de SSO), não há requisição a mais no
 * caminho do link até a primeira rodada, e `currentColor` faz o ícone seguir o
 * texto ao lado em todo estado — desligado, perigo, selecionado — sem uma
 * linha de CSS a mais.
 *
 * Todos na mesma grade de 24, traço de 1,75 e pontas redondas: é isso, e não o
 * desenho de cada um, que os faz parecer uma família.
 *
 * **Ícone é sempre decoração aqui.** Sai com `aria-hidden`, e o nome acessível
 * vem do texto ao lado ou do `aria-label` do botão. Não é preguiça: um
 * `role="img"` com rótulo ao lado de um texto que diz a mesma coisa faz o
 * leitor de tela falar tudo duas vezes — e RNF-031 já exige que a palavra
 * esteja lá.
 */

type Desenho = React.ReactNode;

const circulo = (cx: number, cy: number, r: number, cheio = false): Desenho => (
  <circle cx={cx} cy={cy} r={r} {...(cheio ? { fill: 'currentColor', stroke: 'none' } : {})} />
);

const DESENHOS = {
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  fechar: <path d="M6 6l12 12M18 6L6 18" />,
  voltar: <path d="M19 12H5M11 6l-6 6 6 6" />,
  avancar: <path d="M9 6l6 6-6 6" />,
  baixo: <path d="M6 9l6 6 6-6" />,
  cima: <path d="M6 15l6-6 6 6" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  mais: <path d="M12 5v14M5 12h14" />,
  copiar: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2.2" />
      <path d="M5 15V6.2A2.2 2.2 0 0 1 7.2 4H15" />
    </>
  ),
  compartilhar: <path d="M12 15V4M8 8l4-4 4 4M5 12v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />,
  link: (
    <path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1.2 1.2M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1.2-1.2" />
  ),
  coroa: <path d="M3.5 8l4.5 4 4-7 4 7 4.5-4-1.5 10.5h-14z" />,
  robo: (
    <>
      <rect x="5" y="8" width="14" height="11" rx="3" />
      <path d="M12 8V4.5M9.5 16.2h5M3 12.5v3M21 12.5v3" />
      {circulo(12, 3.6, 0.9, true)}
      {circulo(9.5, 12.6, 1.1, true)}
      {circulo(14.5, 12.6, 1.1, true)}
    </>
  ),
  olho: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      {circulo(12, 12, 3)}
    </>
  ),
  olhoCortado: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      {circulo(12, 12, 3)}
      <path d="M4 4l16 16" />
    </>
  ),
  som: <path d="M4 9.5v5h3.5L12 18V6L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.6 7.6 0 0 1 0 11" />,
  somMudo: <path d="M4 9.5v5h3.5L12 18V6L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5" />,
  sair: <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9" />,
  ajuda: (
    <>
      {circulo(12, 12, 9)}
      <path d="M9.4 9.4a2.7 2.7 0 1 1 3.9 2.4c-.8.45-1.3 1-1.3 1.9" />
      {circulo(12, 16.8, 0.6, true)}
    </>
  ),
  chat: (
    <path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-4.5 3.5V17H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" />
  ),
  enviar: <path d="M4 11.5L20 4.5l-6.2 15.5-2.7-6.4zM11.1 13.6L20 4.5" />,
  coracao: (
    <path
      d="M12 20.3S3.5 15.4 3.5 9.2A4.7 4.7 0 0 1 12 6.6a4.7 4.7 0 0 1 8.5 2.6c0 6.2-8.5 11.1-8.5 11.1z"
      fill="currentColor"
    />
  ),
  caveira: (
    <>
      <path d="M12 3.5a7.8 7.8 0 0 0-4.8 14V20h9.6v-2.5a7.8 7.8 0 0 0-4.8-14zM10.4 20v-2M13.6 20v-2" />
      {circulo(9.2, 11.6, 1.4, true)}
      {circulo(14.8, 11.6, 1.4, true)}
    </>
  ),
  trofeu: (
    <path d="M8 4h8v5a4 4 0 0 1-8 0zM8 5.5H4.8A3.2 3.2 0 0 0 8 9.6M16 5.5h3.2A3.2 3.2 0 0 1 16 9.6M12 13v4M8.5 20h7M9.8 17h4.4" />
  ),
  relogio: (
    <>
      {circulo(12, 12, 9)}
      <path d="M12 7v5l3.2 2" />
    </>
  ),
  pessoas: (
    <>
      {circulo(9, 8, 3.2)}
      <path d="M3.5 19c0-3 2.5-5 5.5-5s5.5 2 5.5 5M15.5 15.2c2.6-.5 5 1.3 5 3.8" />
      {circulo(17, 9, 2.4)}
    </>
  ),
  pessoa: (
    <>
      {circulo(12, 8, 3.6)}
      <path d="M5 20c0-3.6 3-6.2 7-6.2s7 2.6 7 6.2" />
    </>
  ),
  lapis: <path d="M4 20l1-4.2L16.2 4.6l3.2 3.2L8.2 19zM14 6.8l3.2 3.2" />,
  raio: <path d="M13 3L5 13.5h6L10 21l8-10.5h-6z" />,
  alerta: (
    <>
      <path d="M12 4.2L21.2 20H2.8zM12 10v4.6" />
      {circulo(12, 17.2, 0.6, true)}
    </>
  ),
  info: (
    <>
      {circulo(12, 12, 9)}
      <path d="M12 11v5.6" />
      {circulo(12, 7.8, 0.6, true)}
    </>
  ),
  recarregar: <path d="M20 12a8 8 0 1 1-2.5-5.8M20 4v4.6h-4.6" />,
  abas: (
    <>
      <rect x="8" y="8" width="12" height="12" rx="2.2" />
      <path d="M16 8V6.2A2.2 2.2 0 0 0 13.8 4H6.2A2.2 2.2 0 0 0 4 6.2v7.6A2.2 2.2 0 0 0 6.2 16H8" />
    </>
  ),
  cartas: (
    <>
      <rect x="8.5" y="3.5" width="11" height="15" rx="2.2" />
      <path d="M5 8v10.3a2.2 2.2 0 0 0 2.2 2.2H14.5" />
    </>
  ),
  lista: <path d="M9 7h11M9 12h11M9 17h11M4.5 7h.01M4.5 12h.01M4.5 17h.01" />,
  estrela: (
    <path d="M12 3.6l2.6 5.3 5.9.85-4.25 4.1 1 5.85L12 16.9l-5.25 2.8 1-5.85L3.5 9.75l5.9-.85z" />
  ),
  cadeado: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="2.2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  camera: (
    <>
      <path d="M8.6 7l1.4-2.4h4L15.4 7H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z" />
      {circulo(12, 13.4, 3.4)}
    </>
  ),
  lixeira: <path d="M5 7h14M9.5 7V4.8h5V7M7 7l.9 12.2h8.2L17 7" />,
  pausa: <path d="M9 6v12M15 6v12" />,
  alvo: (
    <>
      {circulo(12, 12, 8.6)}
      {circulo(12, 12, 4.4)}
      {circulo(12, 12, 0.9, true)}
    </>
  ),
  /** A cadeira: sentar-se à mesa, o contrário de só assistir. */
  cadeira: <path d="M7 4v9h10V4M7 13v7M17 13v7M7 9h10" />,
  sinal: <path d="M5 19v-3M10 19v-7M15 19V8M20 19V4" />,
  semSinal: <path d="M5 19v-3M10 19v-7M15 19v-4M20 19v-2M4 4l16 16" />,
} as const;

export type NomeDoIcone = keyof typeof DESENHOS;

export const NOMES_DOS_ICONES = Object.keys(DESENHOS) as NomeDoIcone[];

export function Icone({ nome, tamanho = 20, traco = 1.75, className, style }: {
  nome: NomeDoIcone;
  /** Lado, em px. 20 ao lado de texto de 15; 16 dentro de etiqueta; 24+ sozinho. */
  tamanho?: number;
  /** Em ícone pequeno (≤ 16) vale subir para 2: o traço de 1,75 some. */
  traco?: number;
  className?: string | undefined;
  style?: React.CSSProperties | undefined;
}) {
  return (
    <svg
      className={className ? `icone ${className}` : 'icone'}
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={traco}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      focusable="false"
      style={style}
    >
      {DESENHOS[nome]}
    </svg>
  );
}
