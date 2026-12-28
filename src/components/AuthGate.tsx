// Tela de entrada do site próprio. Só aparece na versão hospedada com Supabase.
import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Mascot } from '../assets/art';
import { supa } from '../platform/platform';

type Mode = 'entrar' | 'criar' | 'esqueci' | 'nova-senha' | 'link';

// o link do e-mail chega com "type=recovery" no endereço; o Supabase limpa o
// endereço logo ao abrir, então guardamos antes se veio do "esqueci a senha"
const LINK_ERROR = (() => {
  if (typeof location === 'undefined') return null;
  const q = new URLSearchParams((location.hash.replace(/^#/, '').split('#').pop() ?? '') + '&' + location.search.replace(/^\?/, ''));
  const code = q.get('error_code') || q.get('error');
  if (!code) return null;
  return code.includes('expired') || code === 'access_denied'
    ? 'Esse link já foi usado ou expirou. Peça um novo em “Esqueci a senha” e abra só o último e-mail, direto no Safari.'
    : `O link não funcionou (${code}). Peça um novo em “Esqueci a senha”.`;
})();
const CAME_TO_RESET = typeof location !== 'undefined' && /type=recovery|nova-senha/.test(location.hash + location.search);

export function AuthGate({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<'checking' | 'out' | 'in' | 'recovery'>('checking');
  const [uid, setUid] = useState<string | null>(null);

  useEffect(() => {
    let off: (() => void) | undefined;
    void supa()!.then(async (m) => {
      const s = await m.currentSession();
      setUid(s?.user.id ?? null);
      setState(s ? (CAME_TO_RESET || location.hash.includes('nova-senha') ? 'recovery' : 'in') : 'out');
      off = m.onAuthChange((ns, event) => {
        const id = ns?.user.id ?? null;
        setUid((prev) => {
          // trocou de conta ou saiu: recarrega para não misturar dados
          if (prev && prev !== id) setTimeout(() => location.reload(), 50);
          return id;
        });
        if (!ns) setState('out');
        else if (event === 'PASSWORD_RECOVERY' || location.hash.includes('nova-senha')) setState('recovery');
        else setState((st) => (st === 'out' ? 'in' : st));
      });
    });
    return () => off?.();
  }, []);

  if (state === 'checking')
    return (
      <div className="loading">
        <span className="loading-dot" />
        <span className="loading-dot" />
        <span className="loading-dot" />
        <span className="sr-only">Abrindo o Yas R1</span>
      </div>
    );
  if (state === 'in' && uid) return <>{children}</>;
  return <Login initial={state === 'recovery' ? 'nova-senha' : 'entrar'} onDone={() => { history.replaceState(null, '', location.pathname + '#trilha'); setState('in'); }} />;
}

function Login({ initial, onDone }: { initial: Mode; onDone: () => void }) {
  const [mode, setMode] = useState<Mode>(initial);
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [show, setShow] = useState(initial === 'nova-senha');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'erro' | 'ok'; text: string } | null>(LINK_ERROR ? { tone: 'erro', text: LINK_ERROR } : null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const m = await supa()!;
    let err: string | null = null;
    if (mode === 'entrar') err = await m.signIn(email.trim().toLowerCase(), pass);
    else if (mode === 'criar') {
      err = await m.signUp(email.trim(), pass);
      if (err === 'confirm') {
        setBusy(false);
        setMsg({ tone: 'ok', text: 'Conta criada! Abra o e-mail de confirmação e depois entre aqui.' });
        setMode('entrar');
        return;
      }
    } else if (mode === 'esqueci') {
      err = await m.resetPassword(email.trim().toLowerCase());
      if (!err) {
        setBusy(false);
        setMsg({ tone: 'ok', text: 'Se esse e-mail tiver conta, chegou um link para criar uma senha nova.' });
        return;
      }
    } else if (mode === 'link') {
      err = await m.signInWithLink(email.trim().toLowerCase());
      if (!err) {
        setBusy(false);
        setMsg({ tone: 'ok', text: 'Pronto! Abra o e-mail neste aparelho e toque no link: você entra direto, sem senha. 💛' });
        return;
      }
    } else if (mode === 'nova-senha') {
      err = await m.updatePassword(pass);
      if (!err) setMsg({ tone: 'ok', text: 'Senha nova salva! 💛' });
    }
    setBusy(false);
    if (err) setMsg({ tone: 'erro', text: err });
    else onDone();
  };

  const titles: Record<Mode, string> = {
    entrar: 'Entrar no Yas R1',
    criar: 'Criar sua conta',
    esqueci: 'Esqueci minha senha',
    'nova-senha': 'Escolha uma senha nova',
    link: 'Entrar sem senha',
  };

  return (
    <div className="login-page">
      <motion.form className="login-card" onSubmit={submit} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 22 }}>
        <div className="login-mascot"><Mascot /></div>
        <p className="login-brand">Yas <span>R1</span></p>
        <h1 className="h2">{titles[mode]}</h1>
        {mode !== 'nova-senha' && (
          <label className="field">
            <span className="field-label">E-mail</span>
            <input id="login-email" type="email" autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
        )}
        {mode === 'link' && <p className="muted small">Mandamos um link para o seu e-mail. Tocou nele, entrou.</p>}
        {mode !== 'esqueci' && mode !== 'link' && (
          <label className="field">
            <span className="field-label">{mode === 'nova-senha' ? 'Senha nova' : 'Senha'}</span>
            <span className="login-pass">
              <input id="login-pass" type={show ? 'text' : 'password'} autoComplete={mode === 'entrar' ? 'current-password' : 'new-password'} autoCapitalize="none" autoCorrect="off" spellCheck={false} required minLength={mode === 'entrar' ? 1 : 8} value={pass} onChange={(e) => setPass(e.target.value)} />
              <button type="button" className="login-eye" onClick={() => setShow((v) => !v)} aria-label={show ? 'Esconder a senha' : 'Mostrar a senha'}>{show ? '🙈' : '👁️'}</button>
            </span>
          </label>
        )}
        {msg && <p className={msg.tone === 'erro' ? 'form-error' : 'login-ok'} role="alert">{msg.text}</p>}
        <button className="btn btn-primary btn-lg" type="submit" disabled={busy}>
          {busy ? 'Um instante…' : mode === 'entrar' ? 'Entrar' : mode === 'criar' ? 'Criar conta' : mode === 'esqueci' || mode === 'link' ? 'Enviar link' : 'Salvar senha'}
        </button>
        <div className="login-links">
          {mode === 'entrar' && (
            <>
              <button type="button" className="link" onClick={() => { setMode('esqueci'); setMsg(null); }}>Esqueci a senha</button>
              <button type="button" className="link" onClick={() => { setMode('criar'); setMsg(null); }}>Primeira vez? Criar conta</button>
            </>
          )}
          {mode === 'entrar' && <button type="button" className="link login-magic" onClick={() => { setMode('link'); setMsg(null); }}>✉️ Entrar com link no e-mail (sem senha)</button>}
          {(mode === 'criar' || mode === 'esqueci' || mode === 'link') && <button type="button" className="link" onClick={() => { setMode('entrar'); setMsg(null); }}>Voltar para entrar</button>}
        </div>
        <p className="muted small login-note">Seus dados ficam guardados na sua conta, protegidos por senha. Ninguém mais consegue vê-los.</p>
      </motion.form>
    </div>
  );
}
