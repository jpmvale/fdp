import { Icone } from './Icone';

/**
 * Vidas como ícone repetido, não número solto: três corações se leem de
 * relance, "3" exige leitura. Acima de 5 o desenho vira coração `×N` — oito
 * corações em 360 px não cabem sem virar mancha.
 *
 * O coração e a caveira são desenhados (`Icone`), e não os caracteres ♥ e ☠:
 * caractere herda a fonte do sistema, e no celular o ♥ sai como emoji, com cor
 * e tamanho próprios. O desenho em si é decoração — quem diz quantas são é o
 * `aria-label`, que não mudou.
 */
export function Vidas({ quantas }: { quantas: number }) {
  if (quantas <= 0) {
    return (
      <span className="vidas vidas--zero" aria-label="sem vidas">
        <Icone nome="caveira" tamanho={16} traco={2} />
      </span>
    );
  }
  const rotulo = `${quantas} ${quantas === 1 ? 'vida' : 'vidas'}`;
  if (quantas > 5) {
    return (
      <span className="vidas" aria-label={rotulo}>
        <Icone nome="coracao" tamanho={14} /> ×{quantas}
      </span>
    );
  }
  return (
    <span className="vidas" aria-label={rotulo}>
      {Array.from({ length: quantas }, (_, i) => <Icone key={i} nome="coracao" tamanho={14} />)}
    </span>
  );
}
