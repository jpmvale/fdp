import { useEffect, useRef } from 'react';
import { Icone } from './Icone';

/**
 * A folha: a sobreposição que o ☰, as regras, a conta e o perfil usam.
 *
 * Existe para haver UMA casca de diálogo. O menu da mesa e as regras na home
 * mostram conteúdos diferentes, mas são a mesma coisa para quem usa — cobre a
 * tela, rola sozinha, fecha no ✕ — e duas implementações disso divergem na
 * primeira correção de acessibilidade que alguém fizer só num dos lados.
 *
 * O desenho vive em `estilos.css` (`.folha`): tela cheia no celular, painel
 * centrado sobre um véu no monitor. A marcação é a mesma nos dois.
 *
 * Três comportamentos de diálogo que faltavam, e que só fazem sentido num
 * lugar só:
 *
 * - **Esc fecha.** No monitor é o primeiro gesto de quem quer sair, e não
 *   havia: o único caminho era achar o ✕ com o mouse.
 * - **A página de trás não rola.** Com a folha aberta, a roda do mouse movia a
 *   mesa escondida embaixo; ao fechar, a pessoa voltava para um lugar
 *   diferente do que deixou.
 * - **O foco entra e volta.** `aria-modal` promete que o resto da página está
 *   fora de alcance; sem mover o foco, o Tab continuava passeando pelos botões
 *   de trás, invisíveis. Ao fechar, o foco volta para quem abriu.
 */
export function Folha({ rotulo, cabecalho, aoFechar, children, semTopo = false }: {
  rotulo: string;
  /** Vai à esquerda do ✕, na faixa que gruda no topo. Abas, título, o que for. */
  cabecalho?: React.ReactNode;
  aoFechar: () => void;
  children: React.ReactNode;
  /** Para a tela que traz o próprio cabeçalho, com o próprio botão de voltar. */
  semTopo?: boolean;
}) {
  const painel = useRef<HTMLDivElement>(null);
  // Numa ref, para o efeito abaixo não reinstalar o ouvinte a cada render —
  // quase todo chamador passa uma função nova a cada vez.
  const fechar = useRef(aoFechar);
  fechar.current = aoFechar;

  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    // Um campo com `autoFocus` lá dentro já pegou o foco: não o tomar de volta.
    if (!painel.current?.contains(document.activeElement)) painel.current?.focus();

    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      // Só a folha de CIMA responde: perfil aberto sobre o menu fecha o perfil.
      const abertas = document.querySelectorAll('.folha');
      if (abertas[abertas.length - 1] !== painel.current?.parentElement) return;
      e.preventDefault();
      fechar.current();
    };
    document.addEventListener('keydown', aoTeclar);

    // Contador, e não liga/desliga: duas folhas empilhadas não podem devolver
    // a rolagem quando só a de cima fecha.
    const raiz = document.documentElement;
    const abertas = Number(raiz.dataset['folhas'] ?? '0') + 1;
    raiz.dataset['folhas'] = String(abertas);
    raiz.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', aoTeclar);
      const restam = Number(raiz.dataset['folhas'] ?? '1') - 1;
      raiz.dataset['folhas'] = String(restam);
      if (restam <= 0) { raiz.style.overflow = ''; delete raiz.dataset['folhas']; }
      // `isConnected`: quem abriu pode ter saído da tela enquanto isto estava
      // aberto (a fila pareou, a sala começou), e focar um nó solto não faz nada.
      if (antes?.isConnected) antes.focus({ preventScroll: true });
    };
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={rotulo}
      className={semTopo ? 'folha folha--crua' : 'folha'}
    >
      <div ref={painel} tabIndex={-1} className="folha-painel">
        {!semTopo && (
          <div className="folha-topo">
            <div>{cabecalho}</div>
            <button
              className="fantasma so-icone"
              onClick={aoFechar}
              aria-label="Fechar"
            >
              <Icone nome="fechar" />
            </button>
          </div>
        )}

        {children}
      </div>
    </div>
  );
}
