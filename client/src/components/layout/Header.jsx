import React from 'react';
import { Icon } from '../icons/Icon.jsx';
import styles from './Header.module.css';

export function Header({ theme, onToggleTheme, historiqueCount, onToggleHistorique, onStartTour, onHome }) {
  const toggleLabel = theme === 'light' ? 'Mode sombre' : 'Mode clair';
  return (
    <header data-tour="header" className={styles.header}>
      <a className={styles.skip} href="#saisie">Aller à la saisie</a>
      <div className={styles.bar}>
        <div className={styles.logo}><img src="/favicon.svg" width="38" height="38" alt="" />FIMO<span>Check</span></div>
        <nav className={styles.nav} aria-label="Navigation principale">
          <button type="button" className={styles.current} onClick={onHome} aria-current="page"><Icon name="route"/>Feuille de route</button>
          <button type="button" onClick={onToggleHistorique} aria-label="Historique des analyses" aria-haspopup="dialog">
            <Icon name="history" /><span>Historique</span>{historiqueCount > 0 && <b>{historiqueCount}</b>}
          </button>
        </nav>
        <div className={styles.tools}>
          <button type="button" onClick={onStartTour} aria-label="Aide" title="Guide de prise en main"><Icon name="book"/><span>Guide</span></button>
          <button type="button" onClick={onToggleTheme} aria-label={toggleLabel} title={toggleLabel}><Icon name={theme === 'light' ? 'moon' : 'sun'} /></button>
        </div>
      </div>
    </header>
  );
}
