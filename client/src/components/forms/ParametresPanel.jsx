import React, { useState } from 'react';
import { TYPES_SERVICE, PAYS_LISTE } from '../../config/constants.js';
import { Icon } from '../icons/Icon.jsx';
import styles from './ParametresPanel.module.css';

export function ParametresPanel({
  typeService, onTypeServiceChange, pays, onPaysChange,
  equipage, onEquipageChange, mode, onModeChange,
}) {
  const [open, setOpen] = useState(false);
  const service = TYPES_SERVICE.find(item => item.code === typeService);
  const country = PAYS_LISTE.find(item => item.code === pays);
  return (
    <section className={styles.banner} data-tour="params">
      <div className={styles.scene}>
        <div className={styles.intro}>
          <h1>Ma feuille de route</h1>
          <p>Vérifiez vos temps de conduite, de pause et de repos.</p>
          <button type="button" className={styles.summary} onClick={() => setOpen(v => !v)}
            aria-expanded={open} aria-label="Modifier les paramètres" aria-describedby="service-summary">
            <span id="service-summary">
              <span><Icon name="bus" size={18}/>{service.short}</span>
              <span><Icon name="pin" size={17}/>{country.label}</span>
              <span><Icon name="person" size={17}/>{equipage === 'solo' ? 'Solo' : 'Duo'}</span>
              {mode === 'csv' && <span>CSV</span>}
            </span>
            <strong><Icon name="settings" size={17}/><span>{open ? 'Fermer' : 'Modifier'}</span></strong>
          </button>
        </div>
      </div>
      {open && <div className={styles.grid}>
        <div>
          <label htmlFor="type-service">Type de trajet</label>
          <select id="type-service" value={typeService} onChange={event => onTypeServiceChange(event.target.value)}>
            {TYPES_SERVICE.map(t => <option key={t.code} value={t.code}>{t.label}</option>)}
          </select>
          <small>{service.detail}</small>
        </div>
        <div>
          <label htmlFor="pays-reglementation">Pays</label>
          <select id="pays-reglementation" value={pays} onChange={event => onPaysChange(event.target.value)}>
            {PAYS_LISTE.map(p => <option key={p.code} value={p.code}>{p.label}</option>)}
          </select>
        </div>
        {[
          ['Équipage', equipage, onEquipageChange, [['solo','Solo'],['double','Duo']]],
          ['Saisie', mode, onModeChange, [['formulaire','Manuelle'],['csv','CSV']]],
        ].map(([label, choice, change, values]) => <div key={label}>
          <span>{label}</span>
          <div className={styles.switch} role="group" aria-label={label}>
            {values.map(([id,text]) => <button key={id} type="button" aria-pressed={choice === id} onClick={() => change(id)}>{text}</button>)}
          </div>
        </div>)}
      </div>}
    </section>
  );
}
