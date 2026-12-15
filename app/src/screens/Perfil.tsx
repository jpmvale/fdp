import { useId, useRef, useState } from 'react';
import {
  AVATAR_COLORS, AVATAR_EMOJIS, LIMITS, NICKNAME_MAX, NICKNAME_MIN,
  type Avatar as AvatarProto,
} from '@fdp/protocol';
import { Avatar } from '../components/Avatar';
import { Icone } from '../components/Icone';
import type { PublicPlayer } from '../state/tipos';
import { enviarAvatar, removerAvatar, ErroApi } from '../net/sessao';

/** O teto em MB, para a frase — derivado do número, nunca escrito ao lado dele. */
const TETO_EM_MB = Math.round(LIMITS.avatarBytesMax / (1024 * 1024));

/**
 * Perfil: quem você é na mesa.
 *
 * Serve duas situações com a mesma tela — antes de entrar (escolhendo como
 * chegar) e já dentro da sala (trocando de ideia). A diferença é o botão e o
 * fato de que, dentro da sala, dá para saber quais cores já são de alguém.
 */
export function Perfil({ inicial, jaNaMesa, eu, aoConfirmar, aoVoltar, comConta, rotulo, subtitulo }: {
  inicial?: { nickname: string; avatar: AvatarProto } | undefined;
  /** Quem já está na sala, para não escolher a cara de outro. */
  jaNaMesa?: PublicPlayer[] | undefined;
  /** Meu id na sala, quando já estou nela: é por ele que eu me excluo. */
  eu?: string | undefined;
  aoConfirmar: (nickname: string, avatar: AvatarProto) => void;
  aoVoltar: () => void;
  /** Foto só existe com conta (RF-070). */
  comConta?: boolean | undefined;
  /**
   * O que o botão do fim promete.
   *
   * Antes era derivado de `jaNaMesa`, e por isso a tela só sabia dizer duas
   * coisas: "Entrar na mesa" ou "Salvar". Editando a conta fora de qualquer
   * sala nenhuma das duas serve — não há mesa para entrar, e a pessoa não está
   * a caminho de lugar nenhum (RF-078).
   */
  rotulo?: string | undefined;
  subtitulo?: string | undefined;
}) {
  const [apelido, setApelido] = useState(
    inicial?.nickname ?? localStorage.getItem('fdp.apelido') ?? '',
  );
  const [cor, setCor] = useState<string>(inicial?.avatar.color ?? AVATAR_COLORS[0]);
  const [imagem, setImagem] = useState<string | undefined>(inicial?.avatar.imagem);
  const [emoji, setEmoji] = useState<string>(inicial?.avatar.emoji ?? AVATAR_EMOJIS[0]);

  const avatar = { emoji, color: cor, ...(imagem ? { imagem } : {}) } as AvatarProto;
  const limpo = apelido.trim();
  const valido = limpo.length >= NICKNAME_MIN;

  // Identidade é única na mesa, e o SERVIDOR recusa (CA-375) — antes ele
  // reacomodava, e por isso esta tela só marcava as cores sem impedir nada.
  // Marcar e deixar clicar era o pior dos dois mundos: o toque parecia ter
  // funcionado e o erro só aparecia ao salvar.
  //
  // Eu me excluo pelo ID, não pelo apelido: comparar por nome fazia quem tinha
  // apelido igual ao de outro se ver como dono da cor alheia.
  const demais = (jaNaMesa ?? []).filter((p) => p.id !== eu);
  const donoDaCor = (c: string) => demais.find((p) => p.avatar.color === c);
  const donoDoEmoji = (e: string) => demais.find((p) => p.avatar.emoji === e);
  const donoDoApelido = demais.find(
    (p) => p.nickname.trim().toLocaleLowerCase('pt-BR') === limpo.toLocaleLowerCase('pt-BR'),
  );

  const idApelido = useId();
  const idAjuda = useId();
  // Curto demais só vira erro depois da primeira letra: acusar o campo vazio
  // de inválido antes de a pessoa tocar nele é ruído garantido.
  const curto = limpo.length > 0 && !valido;

  return (
    <div className="perfil">
      <div className="perfil-topo">
        <button className="fantasma so-icone" onClick={aoVoltar} aria-label="Voltar">
          <Icone nome="voltar" />
        </button>
        <div>
          <h1 className="perfil-titulo">Perfil</h1>
          <span className="fraco">{subtitulo ?? 'quem você é na mesa'}</span>
        </div>
      </div>

      {/* A prévia é o assento de verdade, não um enfeite: é exatamente assim
          que os outros vão te ver na mesa. Por isso ela é o destaque da tela,
          pousada num pedaço de feltro — o resto do formulário existe para
          mudar o que aparece aqui. O assento repete o desenho de `Assento`
          (`Feltro.tsx`), um pouco ampliado; vidas e placar são de exemplo. */}
      <div className="perfil-palco">
        <div className="perfil-assento">
          <div className="perfil-assento-quem">
            <Avatar avatar={avatar} tamanho={34} />
            <span className={limpo ? 'perfil-assento-nome' : 'perfil-assento-nome perfil-assento-nome--vazio'}>
              {limpo || 'sem nome'}
            </span>
          </div>
          <div className="perfil-assento-placar" aria-hidden>
            <span className="perfil-assento-vidas">
              <Icone nome="coracao" tamanho={13} />
              <Icone nome="coracao" tamanho={13} />
              <Icone nome="coracao" tamanho={13} />
            </span>
            <span className="numero"><b>2</b><span className="perfil-assento-aposta">/3</span></span>
          </div>
        </div>
        <p className="perfil-palco-legenda">é exatamente assim que os outros te veem</p>
      </div>

      {/* Um cartão só, com seções — e não um cartão por campo. Quatro caixas
          iguais empilhadas davam o mesmo peso ao apelido e ao 24º emoji. */}
      <div className="cartao perfil-ficha">
        <div className="perfil-secao">
          <label className="rotulo" htmlFor={idApelido}>apelido</label>
          <input
            id={idApelido}
            value={apelido}
            onChange={(e) => setApelido(e.target.value)}
            maxLength={NICKNAME_MAX}
            placeholder="Como te chamam"
            autoComplete="nickname"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="done"
            aria-invalid={curto || donoDoApelido !== undefined || undefined}
            aria-describedby={idAjuda}
          />
          {donoDoApelido ? (
            <span id={idAjuda} className="campo-ajuda campo-ajuda--erro">
              <Icone nome="alerta" tamanho={16} traco={2} />
              Esse apelido já é de alguém nesta mesa.
            </span>
          ) : (
            <span id={idAjuda} className={curto ? 'campo-ajuda campo-ajuda--erro' : 'campo-ajuda'}>
              {curto && <Icone nome="alerta" tamanho={16} traco={2} />}
              {limpo.length} de {NICKNAME_MAX} caracteres · mínimo {NICKNAME_MIN}
            </span>
          )}
        </div>

        <div className="perfil-secao">
          <span className="rotulo">cor</span>
          <div role="radiogroup" aria-label="cor do avatar" className="perfil-cores">
            {AVATAR_COLORS.map((c) => {
              const dono = donoDaCor(c);
              return (
                <button
                  key={c}
                  role="radio"
                  aria-checked={c === cor}
                  aria-label={dono ? `cor ${c}, já é de ${dono.nickname}` : `cor ${c}`}
                  disabled={dono !== undefined}
                  onClick={() => setCor(c)}
                  className="perfil-cor"
                  style={{ '--cor': `var(--avatar-${c})` } as React.CSSProperties}
                >
                  {/* Marca com símbolo, não só com anel ou opacidade: cor não
                      pode ser o único canal, e "apagado" sozinho não diz por
                      quê. */}
                  {c === cor
                    ? <Icone nome="check" tamanho={22} traco={2.6} />
                    : dono ? <Icone nome="fechar" tamanho={20} traco={2.4} /> : null}
                </button>
              );
            })}
          </div>
          {donoDaCor(cor) && (
            <span className="fraco">{cor} já é de {donoDaCor(cor)!.nickname} nesta sala</span>
          )}
        </div>

        {/* Foto só para quem tem conta (RF-070): é o que dá um nome ligado ao
            arquivo, e é a única moderação que existe hoje. */}
        {comConta && (
          <div className="perfil-secao">
            <span className="rotulo">foto</span>
            <p className="fraco">
              Entra por cima do emoji, e o emoji continua embaixo — é ele que
              aparece enquanto a foto carrega.
            </p>
            <FotoDoAvatar
              atual={imagem}
              aoTrocar={(url) => setImagem(url)}
            />
          </div>
        )}

        <div className="perfil-secao">
          <span className="rotulo">emoji</span>
          <div role="radiogroup" aria-label="emoji do avatar" className="perfil-emojis">
            {AVATAR_EMOJIS.map((e) => {
              const dono = donoDoEmoji(e);
              return (
                <button
                  key={e}
                  role="radio"
                  aria-checked={e === emoji}
                  aria-label={dono ? `emoji ${e}, já é de ${dono.nickname}` : `emoji ${e}`}
                  disabled={dono !== undefined}
                  onClick={() => setEmoji(e)}
                  className="perfil-emoji"
                >
                  <span className="perfil-emoji-cara">{e}</span>
                  {/* Símbolo junto do fundo e da opacidade: o escolhido leva
                      um ✓ no canto e o que já tem dono um ✕ — apagado sozinho
                      não diz por quê. */}
                  {e === emoji && (
                    <span aria-hidden className="perfil-emoji-marca">
                      <Icone nome="check" tamanho={11} traco={3} />
                    </span>
                  )}
                  {dono && (
                    <span aria-hidden className="perfil-emoji-marca perfil-emoji-marca--dono">
                      <Icone nome="fechar" tamanho={11} traco={3} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Gruda no rodapé (em `.perfil-acao`): o botão fica abaixo de 24 emojis,
          e quem só veio digitar o apelido não deveria rolar a tela inteira
          para achar por onde se entra. */}
      <div className="perfil-acao">
        <button
          className="grande"
          disabled={!valido || donoDoApelido !== undefined}
          onClick={() => {
            localStorage.setItem('fdp.apelido', limpo);
            aoConfirmar(limpo, avatar);
          }}
        >
          {rotulo ?? (jaNaMesa ? 'Salvar' : 'Entrar na mesa')}
        </button>
      </div>
    </div>
  );
}


/**
 * Escolher, enviar e tirar a foto.
 *
 * O envio é imediato — a foto vai para a conta assim que é escolhida, sem
 * esperar o "salvar" do resto do formulário. É porque o servidor precisa
 * processá-la para devolver o caminho, e não dá para montar o avatar antes de
 * saber o endereço final.
 */
function FotoDoAvatar({ atual, aoTrocar }: {
  atual: string | undefined;
  aoTrocar: (url: string | undefined) => void;
}) {
  const campo = useRef<HTMLInputElement>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function escolheu(arquivo: File | undefined): Promise<void> {
    if (!arquivo) return;
    setErro(null);

    // Recusa aqui o que o servidor recusaria de qualquer jeito: subir um
    // arquivo enorme pelo 4G para receber 413 no fim é gastar o dado da pessoa
    // à toa. O teto é o MESMO dos dois lados, de `@fdp/protocol`.
    if (arquivo.size > LIMITS.avatarBytesMax) {
      setErro(`A imagem passa de ${TETO_EM_MB} MB.`);
      return;
    }

    setOcupado(true);
    try {
      const r = await enviarAvatar(arquivo);
      aoTrocar(r.conta.avatar.imagem);
    } catch (e) {
      setErro(e instanceof ErroApi ? mensagemDaFoto(e.codigo) : 'Não deu para enviar.');
    } finally {
      setOcupado(false);
      if (campo.current) campo.current.value = '';
    }
  }

  return (
    <div className="perfil-foto">
      <input
        ref={campo}
        type="file"
        /* HEIC/HEIF junto: é o formato padrão da câmera do iPhone, e sem ele
           no `accept` a foto da pessoa nem aparecia como escolhível. */
        /* Sem HEIC: o servidor não sabe abrir esse formato (ver `avatar.ts`),
           e oferecê-lo aqui só levaria a pessoa até a recusa. */
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
        onChange={(e) => void escolheu(e.target.files?.[0])}
        style={{ display: 'none' }}
      />

      <div className="perfil-foto-botoes">
        <button
          className="fantasma com-icone"
          disabled={ocupado}
          aria-busy={ocupado || undefined}
          onClick={() => campo.current?.click()}
        >
          <Icone nome={ocupado ? 'recarregar' : 'camera'} tamanho={18} className={ocupado ? 'entrada-gira' : undefined} />
          {ocupado ? 'Enviando…' : atual ? 'Trocar a foto' : 'Escolher uma foto'}
        </button>

        {atual && (
          <button
            className="sutil com-icone"
            disabled={ocupado}
            onClick={() => {
              void removerAvatar().then(() => aoTrocar(undefined)).catch(() => {
                setErro('Não deu para tirar a foto.');
              });
            }}
          >
            <Icone nome="lixeira" tamanho={18} />
            Tirar
          </button>
        )}
      </div>

      {erro && (
        <p role="alert" className="recado recado--perigo">
          <Icone nome="alerta" tamanho={18} className="conta-icone-perigo" />
          <span>{erro}</span>
        </p>
      )}
    </div>
  );
}

/** Cada motivo do servidor vira uma frase que diz o que fazer. */
function mensagemDaFoto(codigo: string): string {
  switch (codigo) {
    case 'GRANDE_DEMAIS': return `A imagem passa de ${TETO_EM_MB} MB.`;
    case 'NAO_E_IMAGEM': return 'Esse arquivo não é uma imagem (JPEG, PNG, WebP, AVIF ou GIF).';
    // É imagem, e é a que o iPhone tira por padrão. A frase diz o que fazer,
    // porque "não é uma imagem" seria falso e não levaria a lugar nenhum.
    case 'HEIC_NAO_SUPORTADO':
      return 'Ainda não abrimos foto HEIC do iPhone. Mande como JPEG — em Ajustes › Câmera › Formatos, escolha "Mais compatível".';
    case 'IMAGEM_ABSURDA': return 'Essa imagem tem pixels demais. Reduza antes de enviar.';
    case 'FALHA_AO_PROCESSAR': return 'Não consegui abrir essa imagem. Ela pode estar corrompida.';
    case 'AVATAR_INDISPONIVEL': return 'O envio de foto está fora do ar.';
    // Distinto de FALHA_AO_PROCESSAR de propósito: a foto está boa, e mandar a
    // pessoa trocar de imagem seria mandá-la resolver o nosso problema.
    case 'DEPOSITO_INDISPONIVEL':
      return 'Não deu para guardar a foto agora — é problema nosso, não da imagem. Tente daqui a pouco.';
    case 'SEM_SESSAO': return 'Sua sessão expirou. Entre de novo.';
    case 'RATE_LIMITED': return 'Muitos envios. Espere um pouco.';
    default: return 'Não deu para enviar.';
  }
}
