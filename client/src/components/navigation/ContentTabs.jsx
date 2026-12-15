import React from 'react';
import styles from '../../pages/Calculator.module.css';

export function ContentTabs({ activeTab, onChange }) {
  function handleKeyDown(event) {
    const tabs = Array.from(event.currentTarget.querySelectorAll('[role="tab"]'));
    const index = tabs.indexOf(document.activeElement);
    let next;
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') next = (index + 1) % tabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    else return;
    event.preventDefault();
    tabs[next].focus();
    onChange(next === 0 ? 'saisie' : 'resultats');
  }
  return (
    <div data-tour="bottom-tabs" className={styles.bottomTabs} role="tablist" onKeyDown={handleKeyDown} aria-label="Saisie et résultats">
      <button
        role="tab"
        aria-selected={activeTab === 'saisie'}
        tabIndex={activeTab === 'saisie' ? 0 : -1}
        className={styles.bottomTab + (activeTab === 'saisie' ? ' ' + styles.bottomTabActive : '')}
        onClick={() => onChange('saisie')}
      >
        Saisie
      </button>
      <button
        role="tab"
        aria-selected={activeTab === 'resultats'}
        tabIndex={activeTab === 'resultats' ? 0 : -1}
        className={styles.bottomTab + (activeTab === 'resultats' ? ' ' + styles.bottomTabActive : '')}
        onClick={() => onChange('resultats')}
      >
        Résultats
      </button>
    </div>
  );
}
