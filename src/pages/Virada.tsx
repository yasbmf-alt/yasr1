// Virada 2027: guarda tudo num arquivo (no aparelho e na nuvem) e recomeça os
// registros de estudo do zero, mantendo simulados, preferências e decoração.
import { useMemo, useState } from 'react';
import { useStore } from '../data/store';
import { useUI } from '../components/ui';
import { Icon } from '../components/Icon';
import { buildBackup, countsOf, keepPreRestore } from '../logic/backup';
import { viradaSnapshot } from '../logic/virada';
import { platformKind, resolveAssetUrl, saveDownload, supa } from '../platform/platform';
import { quietRewards } from '../components/useRewards';
import { today } from '../logic/dates';
import { play } from '../logic/sound';

const ANO = '2026';

export function ViradaSection() {
  const { data, snapshot, replaceAll, saveSettings } = useStore();
  const ui = useUI();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [feito, setFeito] = useState(false);
  const { resumo } = useMemo(() => viradaSnapshot(data, today()), [data]);
  const arquivos = data.settings.arquivos ?? [];

  const virar = async () => {
    const atual = snapshot();
    try {
      // 1. arquivo completo no aparelho (com imagens, sons e PDFs)
      setBusy('Juntando tudo para o arquivo…');
      const { json } = await buildBackup(atual, true, (d, t) => setBusy(`Juntando arquivos… ${d}/${t}`));
      setBusy('Salvando o arquivo no aparelho…');
      const r = await saveDownload(`yas-r1-arquivo-${ANO}-completo.json`, JSON.stringify(json));
      // 2. flashcards à parte, para reimportar quando quiser
      if (atual.cards.length) await saveDownload(`yas-r1-flashcards-${ANO}.json`, JSON.stringify({ app: 'yas-r1', tipo: 'flashcards', exportedAt: new Date().toISOString(), decks: atual.decks, cards: atual.cards }, null, 2));
      // 3. cópia dos dados na nuvem (os arquivos de imagem e PDF já estão lá e não são apagados)
      let assetId: string | undefined;
      if (platformKind() === 'supabase') {
        setBusy('Guardando uma cópia na nuvem…');
        const { json: soDados } = await buildBackup(atual, false);
        const blob = new Blob([JSON.stringify(soDados)], { type: 'application/json' });
        const up = await (await supa())?.uploadToStorage(blob, 'doc', `arquivo-${ANO}.json`);
        if (up && 'id' in up) assetId = up.id;
      }
      if (r !== 'ok' && !assetId) {
        ui.toast('Não consegui salvar o arquivo, então não apaguei nada. Tente de novo.', 'erro');
        setBusy(null);
        return;
      }
      // 4. recomeça: só os dados de estudo saem
      setBusy('Recomeçando o ano…');
      quietRewards();
      keepPreRestore(atual); // dá para desfazer em "Dados e backup"
      const { next } = viradaSnapshot(atual, today());
      next.settings = { ...next.settings, lastBackupAt: new Date().toISOString(), arquivos: [...arquivos, { ano: ANO, at: new Date().toISOString(), assetId, counts: countsOf(atual) }] };
      await replaceAll(next);
      play('chapter');
      setFeito(true);
      setOpen(false);
      ui.toast('Feliz 2027! O plano novo vai aparecer na sua trilha. ✨', 'diva');
    } catch {
      ui.toast('A virada não terminou. Nada se perdeu: o arquivo foi salvo e dá para desfazer em “Dados e backup”.', 'erro');
    }
    setBusy(null);
  };

  const baixarDaNuvem = async (assetId: string) => {
    const url = await resolveAssetUrl(assetId);
    if (url) window.open(url, '_blank', 'noopener'); else ui.toast('Não consegui abrir o arquivo agora.', 'erro');
  };

  const N = ({ n, l }: { n: number; l: string }) => (n ? <li><b>{n}</b> {l}</li> : null);
  return (
    <section className="card virada">
      <h2 className="h2">🎆 Virada 2027</h2>
      <p className="muted">Recomeça o ano do zero. Antes de apagar, tudo vai para um arquivo, no seu aparelho e na nuvem, para nunca sumir do mundo.</p>
      {feito && <p className="virada-ok">Pronto! Seu arquivo de {ANO} está guardado e o ano novo começou.</p>}
      {!open ? (
        <button className="btn btn-primary" onClick={() => setOpen(true)} disabled={!!busy}>Ver o que muda</button>
      ) : (
        <div className="virada-box">
          <div className="virada-cols">
            <div>
              <strong>✅ Fica</strong>
              <ul>
                <li><b>{resumo.fica.simulados}</b> simulados, com correção e mapas</li>
                <N n={resumo.fica.temas} l="temas usados nos simulados" />
                <N n={resumo.fica.eventos} l="compromissos de hoje em diante na agenda" />
                <li>seu nome, sons, tema, decoração, mimos e cartinhas</li>
              </ul>
            </div>
            <div>
              <strong>📦 Vai para o arquivo e sai do app</strong>
              <ul>
                <N n={resumo.sai.capitulos} l="capítulos" />
                <N n={resumo.sai.missoes} l="missões da trilha" />
                <N n={resumo.sai.registros} l="registros de estudo" />
                <N n={resumo.sai.flashcards} l="flashcards" />
                <N n={resumo.sai.temas} l="temas da biblioteca" />
                <N n={resumo.sai.lembretes} l="lembretes" />
                <N n={resumo.sai.macetes} l="macetes" />
                <N n={resumo.sai.erros} l="anotações de erros" />
                <N n={resumo.sai.eventos} l="compromissos que já passaram" />
                <N n={resumo.sai.jogo} l="dados do Yas Quest" />
              </ul>
            </div>
          </div>
          <p className="muted small">Depois, o Plano 2027 é montado de novo na sua trilha, começando do zero.</p>
          <div className="btn-row wrap">
            <button className="btn btn-primary" onClick={() => void virar()} disabled={!!busy}><Icon name="download" size={18} /> Salvar o arquivo e recomeçar</button>
            <button className="btn btn-quiet" onClick={() => setOpen(false)} disabled={!!busy}>Agora não</button>
          </div>
        </div>
      )}
      {busy && <p className="busy-line" role="status"><span className="save-spin" aria-hidden="true" /> {busy}</p>}
      {arquivos.length > 0 && (
        <div className="virada-arq">
          <strong>Arquivos dos anos anteriores</strong>
          <ul>
            {arquivos.map((a) => (
              <li key={a.at}>
                📦 {a.ano} · guardado em {new Date(a.at).toLocaleDateString('pt-BR')}
                {a.assetId && <button className="btn btn-quiet btn-sm" onClick={() => void baixarDaNuvem(a.assetId!)}>baixar da nuvem</button>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
