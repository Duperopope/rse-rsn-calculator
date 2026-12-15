import React, { useMemo, useId } from 'react';
import { exempleCSV, validerCSV } from '../../utils/csv.js';
import styles from './CsvInput.module.css';

/**
 * Zone de saisie CSV brut avec validation en temps reel
 * @param {string} value - Texte CSV
 * @param {Function} onChange - (newValue) => void
 */
export function CsvInput({ value, onChange }) {
  const fieldId = useId();
  const validation = useMemo(() => value.trim() ? validerCSV(value) : null, [value]);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <label htmlFor={fieldId} className={styles.label}>Horaires au format CSV</label>
        <div className={styles.actions}>
          <button className={styles.btn} onClick={() => onChange(exempleCSV())}>
            Exemple
          </button>
          <button className={styles.btn} onClick={() => onChange('')}>
            Effacer
          </button>
        </div>
      </div>
      <p className={styles.hint}>Collez votre relevé ou chargez un exemple pour découvrir le format.</p>
      <textarea
        id={fieldId}
        aria-describedby={fieldId + '-format'}
        className={styles.textarea}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={"DATE;HEURE_DEBUT;HEURE_FIN;TYPE\n2025-06-15;06:00;06:15;T\n2025-06-15;06:15;10:45;C\n..."}
        rows={10}
        spellCheck={false}
      />
      {validation ? (
        <div role="status" className={validation.valide ? styles.validOk : styles.validErr}>
          {validation.valide ? (
            <span>{validation.nbLignes} ligne{validation.nbLignes > 1 ? 's' : ''} · {validation.nbJours} jour{validation.nbJours > 1 ? 's' : ''} · Format valide</span>
          ) : (
            <div>
              <span>{validation.nbErreurs} erreur{validation.nbErreurs > 1 ? 's' : ''}</span>
              {validation.erreurs.slice(0, 3).map((err, i) => (
                <p key={i} className={styles.errLine}>{err}</p>
              ))}
              {validation.nbErreurs > 3 ? <p className={styles.errLine}>...et {validation.nbErreurs - 3} autre(s)</p> : null}
            </div>
          )}
        </div>
      ) : null}
      <div className={styles.format} id={fieldId + '-format'}>
        <strong>Une activité par ligne</strong>
        <code>DATE;HEURE_DEBUT;HEURE_FIN;TYPE</code>
        <p>C · Conduite &nbsp; T · Tâche &nbsp; P · Pause<br />D · Disponibilité &nbsp; R · Repos</p>
      </div>
    </div>
  );
}
