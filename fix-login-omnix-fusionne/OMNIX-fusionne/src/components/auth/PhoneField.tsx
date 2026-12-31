'use client';

import { useState } from 'react';
import { COUNTRY_CODES, DEFAULT_COUNTRY, type CountryCode } from './countryCodes';
import styles from './AuthForm.module.css';

export type PhoneValue = { country: CountryCode; local: string };

export default function PhoneField({
  value,
  onChange,
  error,
  touched,
}: {
  value: PhoneValue;
  onChange: (v: PhoneValue) => void;
  error?: string | null;
  touched: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor="phone-local">Numéro de téléphone</label>
      <div className={`${styles.phoneRow} ${touched && error ? styles.inputError : ''}`}>
        <button
          type="button"
          className={styles.countryTrigger}
          onClick={() => setOpen((o) => !o)}
          aria-haspopup="listbox"
          aria-expanded={open}
        >
          <span>{value.country.flag}</span>
          <span>{value.country.code}</span>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        <input
          id="phone-local"
          type="tel"
          inputMode="numeric"
          className={styles.phoneInput}
          placeholder={`Ex. ${'6'.padEnd(value.country.digits, '0')}`}
          value={value.local}
          onChange={(e) => onChange({ ...value, local: e.target.value.replace(/\D/g, '') })}
        />

        {open && (
          <ul className={styles.countryList} role="listbox">
            {COUNTRY_CODES.map((c) => (
              <li key={c.iso}>
                <button
                  type="button"
                  className={styles.countryOption}
                  onClick={() => { onChange({ ...value, country: c }); setOpen(false); }}
                >
                  <span>{c.flag}</span>
                  <span className={styles.countryName}>{c.name}</span>
                  <span className={styles.countryCode}>{c.code}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className={styles.hint}>
        {touched && error ? <span className={styles.errorText}>{error}</span> : `Format attendu : ${value.country.code} suivi de ${value.country.digits} chiffres`}
      </p>
    </div>
  );
}

export function validatePhone({ country, local }: PhoneValue): string | null {
  if (!local) return 'Le numéro de téléphone est requis.';
  if (local.length !== country.digits) {
    return `Un numéro ${country.name} doit compter ${country.digits} chiffres après ${country.code}.`;
  }
  return null;
}

export const defaultPhoneValue: PhoneValue = { country: DEFAULT_COUNTRY, local: '' };
