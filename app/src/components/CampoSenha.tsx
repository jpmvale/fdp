import { useId, useState } from 'react';
import { Icone } from './Icone';

/**
 * Campo de senha com alternador de visibilidade.
 *
 * Não é conveniência: **este produto não tem recuperação de senha** (D-5 do
 * plano 01). Errar um caractere no cadastro e só descobrir depois custa a conta
 * e o histórico junto. Poder conferir o que se digitou é a defesa mais barata
 * contra isso, e é o que a pessoa já espera de qualquer campo de senha.
 *
 * O estado nasce escondido e volta a esconder ao desmontar por construção —
 * ninguém deixa a senha à mostra numa tela que ficou aberta.
 */
export function CampoSenha({
  rotulo, valor, aoMudar, autoComplete, ajuda, invalido, aoEnter,
}: {
  rotulo: string;
  valor: string;
  aoMudar: (v: string) => void;
  autoComplete: 'new-password' | 'current-password';
  ajuda?: React.ReactNode;
  invalido?: boolean | undefined;
  aoEnter?: (() => void) | undefined;
}) {
  const [visivel, setVisivel] = useState(false);
  const id = useId();

  return (
    <div className="campo">
      <label className="rotulo" htmlFor={id}>{rotulo}</label>
      <div className="campo-senha">
        <input
          id={id}
          type={visivel ? 'text' : 'password'}
          value={valor}
          onChange={(e) => aoMudar(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && aoEnter) aoEnter(); }}
          autoComplete={autoComplete}
          // Com a senha à mostra o campo vira `text`, e o teclado do celular
          // voltaria a corrigir e a pôr maiúscula no começo — numa senha.
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          // "Ir" só onde o Enter envia; nos outros o teclado oferece "seguinte".
          enterKeyHint={aoEnter ? 'go' : 'next'}
          aria-invalid={invalido ?? undefined}
        />
        <button
          type="button"
          onClick={() => setVisivel((v) => !v)}
          // O estado vai no rótulo, não só no ícone: quem usa leitor de tela
          // precisa saber se a senha está à mostra antes de decidir mostrar.
          aria-label={visivel ? 'Esconder a senha' : 'Mostrar a senha'}
          aria-pressed={visivel}
          className="sutil so-icone campo-olho"
        >
          {/* O ícone mostra o que o TOQUE faz, como o rótulo: olho para
              mostrar, olho cortado para esconder. */}
          <Icone nome={visivel ? 'olhoCortado' : 'olho'} />
        </button>
      </div>
      {ajuda}
    </div>
  );
}
