'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import PhoneField, { validatePhone, defaultPhoneValue, type PhoneValue } from './PhoneField';
import { login, register } from '../../lib/auth-client';
import styles from './AuthForm.module.css';

type Mode = 'login' | 'register';

export default function AuthForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('register');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phone, setPhone] = useState<PhoneValue>(defaultPhoneValue);
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const phoneError = mode === 'register' ? validatePhone(phone) : null;
  const passwordError = password.length > 0 && password.length < 8 ? '8 caractères minimum.' : null;
  const confirmError =
    mode === 'register' && confirmPassword.length > 0 && confirmPassword !== password
      ? 'Les mots de passe ne correspondent pas.'
      : null;
  const canSubmit =
    email.trim() &&
    password.length >= 8 &&
    (mode === 'login' || (username.trim() && !phoneError && confirmPassword === password));

  function markTouched(field: string) {
    setTouched((t) => ({ ...t, [field]: true }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!canSubmit) {
      setTouched({ username: true, email: true, password: true, confirmPassword: true, phone: true });
      return;
    }
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login({ email, password });
      } else {
        // L'inscription connecte automatiquement : register() stocke déjà le jeton reçu.
        await register({
          email,
          password,
          username,
          phone: phone.country.code + phone.local,
        });
      }
      router.push('/');
    } catch (err: any) {
      setFormError(err?.message || 'Une erreur est survenue. Réessaie dans un instant.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={styles.card}>
      <div className={styles.tabs} role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'register'}
          className={`${styles.tab} ${mode === 'register' ? styles.tabActive : ''}`}
          onClick={() => { setMode('register'); setFormError(null); }}
        >
          Créer un compte
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'login'}
          className={`${styles.tab} ${mode === 'login' ? styles.tabActive : ''}`}
          onClick={() => { setMode('login'); setFormError(null); }}
        >
          Se connecter
        </button>
      </div>

      <p className={styles.cardHint}>
        {mode === 'register'
          ? 'Quelques infos suffisent, tu seras connecté automatiquement juste après.'
          : 'Content de te revoir.'}
      </p>

      <form onSubmit={onSubmit} className={styles.form} noValidate>
        {mode === 'register' && (
          <div className={styles.field}>
            <label className={styles.label} htmlFor="username">Nom d'utilisateur</label>
            <input
              id="username"
              className={`${styles.input} ${touched.username && !username.trim() ? styles.inputError : ''}`}
              placeholder="Comment on t'appelle sur OMNIX"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              onBlur={() => markTouched('username')}
              autoComplete="username"
            />
            {touched.username && !username.trim() && <p className={styles.errorText}>Choisis un nom d'utilisateur.</p>}
          </div>
        )}

        <div className={styles.field}>
          <label className={styles.label} htmlFor="email">Adresse e-mail</label>
          <input
            id="email"
            type="email"
            className={`${styles.input} ${touched.email && !email.trim() ? styles.inputError : ''}`}
            placeholder="toi@exemple.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onBlur={() => markTouched('email')}
            autoComplete="email"
          />
          {touched.email && !email.trim() && <p className={styles.errorText}>L'adresse e-mail est requise.</p>}
        </div>

        {mode === 'register' && (
          <PhoneField
            value={phone}
            onChange={setPhone}
            error={phoneError}
            touched={!!touched.phone}
          />
        )}

        <div className={styles.field}>
          <label className={styles.label} htmlFor="password">Mot de passe</label>
          <input
            id="password"
            type="password"
            className={`${styles.input} ${touched.password && passwordError ? styles.inputError : ''}`}
            placeholder={mode === 'register' ? 'Au moins 8 caractères' : 'Ton mot de passe'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onBlur={() => { markTouched('password'); markTouched('phone'); }}
            autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
          />
          {touched.password && passwordError && <p className={styles.errorText}>{passwordError}</p>}
        </div>

        {mode === 'register' && (
          <div className={styles.field}>
            <label className={styles.label} htmlFor="confirm-password">Confirmer le mot de passe</label>
            <input
              id="confirm-password"
              type="password"
              className={`${styles.input} ${touched.confirmPassword && confirmError ? styles.inputError : ''}`}
              placeholder="Retape ton mot de passe"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              onBlur={() => markTouched('confirmPassword')}
              autoComplete="new-password"
            />
            {touched.confirmPassword && confirmError && <p className={styles.errorText}>{confirmError}</p>}
          </div>
        )}

        {formError && <p className={styles.formError}>{formError}</p>}

        <button type="submit" className={styles.submit} disabled={submitting}>
          {submitting ? 'Un instant…' : mode === 'register' ? 'Créer mon compte' : 'Se connecter'}
        </button>
      </form>
    </div>
  );
}
