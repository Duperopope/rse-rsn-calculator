import React, { useState } from 'react';
import { TYPES_ACTIVITE, TEMPLATES } from '../../config/constants.js';
import { dureeMin as toMin, incH } from '../../utils/time.js';
import { Icon } from '../icons/Icon.jsx';
import styles from './JourFormulaire.module.css';

const templateIcons = { journeeType: 'sun', journeeLongue: 'sunset', serviceNuit: 'moon' };
const typeIcons = { C:'wheel', T:'work', P:'coffee', R:'moon', D:'clock', O:'route', F:'bus' };
const blank = { type: 'C', debut: '', fin: '' };

function duration(activity) {
  if (!activity.debut || !activity.fin) return '—';
  const minutes = (toMin(activity.fin) - toMin(activity.debut) + 1440) % 1440;
  if (minutes < 60) return minutes + ' min';
  return Math.floor(minutes / 60) + ' h ' + String(minutes % 60).padStart(2, '0');
}

export function JourFormulaire({ jour, index, onUpdate }) {
  const [backup, setBackup] = useState(null);
  const [missingTime, setMissingTime] = useState(false);
  const rows = jour.activites.length ? jour.activites : [blank];
  function save(activites) {
    setMissingTime(false);
    setBackup(null);
    onUpdate(index, { ...jour, activites });
  }
  function updateActivite(actIndex, field, value) {
    const acts = [...rows];
    const old = acts[actIndex];
    const updated = { ...old, [field]: value };

    // Si on change le debut: ajuster la fin pour garder la meme duree
    if (field === "debut" && old.debut && old.fin && value) {
      var oldDuree = toMin(old.fin) - toMin(old.debut);
      if (oldDuree < 0) oldDuree += 1440;
      if (oldDuree > 0) {
        var newFin = toMin(value) + oldDuree;
        if (newFin >= 1440) newFin -= 1440;
        var hh = String(Math.floor(newFin / 60)).padStart(2, "0");
        var mm = String(newFin % 60).padStart(2, "0");
        updated.fin = hh + ":" + mm;
      }
    }

    acts[actIndex] = updated;

    // Chainage: si on change la fin, ajuster le debut de la suivante
    if (field === "fin" && actIndex < acts.length - 1) {
      var next = acts[actIndex + 1];
      // Ne chainer que si le debut de la suivante = ancien fin (etait chaine)
      if (next.debut === old.fin || !next.debut) {
        var nextDuree = 0;
        if (next.debut && next.fin) {
          nextDuree = toMin(next.fin) - toMin(next.debut);
          if (nextDuree < 0) nextDuree += 1440;
        }
        acts[actIndex + 1] = { ...next, debut: value };
        // Ajuster aussi la fin de la suivante pour garder sa duree
        if (nextDuree > 0 && value) {
          var nf = toMin(value) + nextDuree;
          if (nf >= 1440) nf -= 1440;
          var hh2 = String(Math.floor(nf / 60)).padStart(2, "0");
          var mm2 = String(nf % 60).padStart(2, "0");
          acts[actIndex + 1] = { ...acts[actIndex + 1], fin: hh2 + ":" + mm2 };
        }
      }
    }

    // Chainage: si on change le debut, ajuster la fin du precedent
    if (field === "debut" && actIndex > 0) {
      var prev = acts[actIndex - 1];
      if (prev.fin === old.debut || !prev.fin) {
        acts[actIndex - 1] = { ...prev, fin: value };
      }
    }

    save(acts);
  }

  function add() {
    if (!jour.activites.length) {
      save([{ ...blank, debut:'06:00', fin:'06:15' }]);
      requestAnimationFrame(() => document.querySelector('#activite-0 input[name="debut"]')?.focus());
      return;
    }
    const last = rows[rows.length - 1];
    if (!last.debut || !last.fin) {
      setMissingTime(true);
      document.querySelector('#activite-' + (rows.length-1) + ' input[name="' + (last.debut ? 'fin' : 'debut') + '"]')?.focus();
      return;
    }
    save([...rows, { type: 'C', debut: last.fin, fin: incH(last.fin,15) }]);
    requestAnimationFrame(() => document.querySelector('#activite-' + rows.length + ' select')?.focus());
  }

  function applyTemplate(template) {
    setMissingTime(false);
    if (jour.activites.length) setBackup(jour.activites);
    onUpdate(index, { ...jour, activites: template.activites.map(activity => ({ ...activity })) });
  }

  return <section className={styles.form} aria-label="Activités de la journée">
    <div className={styles.intro}>
      <h2>Mes activités</h2>
      <span>{jour.activites.length} activité{jour.activites.length > 1 ? 's' : ''}</span>
    </div>
    <p className={styles.prompt}>Choisissez un modèle ou saisissez vos horaires.</p>
    <div data-tour="templates" className={styles.templates}>
      {Object.entries(TEMPLATES).map(([key,template]) => {
        const selected = template.activites.length === rows.length && rows.every((act,i) =>
          ['debut','fin','type'].every(prop => act[prop] === template.activites[i][prop]));
        return <button key={key} type="button" aria-pressed={selected}
          onClick={() => { if (!selected) applyTemplate(template); }}>
          <span className={styles.symbol}><Icon name={templateIcons[key]} size={23}/></span>
          <span>{template.label}<small>{template.activites[0].debut} – {template.activites.at(-1).fin}</small></span>
        </button>;
      })}
    </div>
    {backup && <div role="status" className={styles.undo}>Horaires remplacés. <button onClick={() => save(backup)}>Annuler</button></div>}
    <div data-tour="activite">
      <div className={styles.labels} aria-hidden="true"><span>Activité</span><span>Début</span><span>Fin</span><span>Durée</span></div>
      {rows.map((act,i) => {
        const overlap = i > 0 && act.debut && rows[i-1].fin && act.debut < rows[i-1].fin;
        return <div key={i} id={'activite-' + i} data-activite-index={i} className={styles.row}>
          <div className={styles.kind} data-type={act.type}>
            <Icon name={typeIcons[act.type]} />
            <select aria-label={'Type d’activité ' + (i+1)} value={act.type} onChange={event => updateActivite(i,'type',event.target.value)}>
              {TYPES_ACTIVITE.map(type => <option value={type.code} key={type.code}>{type.label}</option>)}
            </select>
            <Icon name="down" size={16}/>
          </div>
          {['debut','fin'].map(field => <label key={field}>
            <span>{field === 'debut' ? 'Début' : 'Fin'}</span>
            <input type="time" name={field} value={act[field]}
              aria-label={'Heure de ' + (field === 'debut' ? 'début' : 'fin') + ' de l’activité ' + (i+1)}
              onChange={event => updateActivite(i,field,event.target.value)}/>
          </label>)}
          <span className={styles.duration}>{duration(act)}</span>
          <button type="button" className={styles.delete} disabled={!jour.activites.length}
            aria-label={'Supprimer l’activité ' + (i+1)} title="Supprimer cette activité"
            onClick={() => save(rows.filter((_, n) => n !== i))}><Icon name="trash" size={18}/></button>
          {overlap && <p className={styles.warning}>Ce début précède la fin de l’activité précédente. Vérifiez les horaires.</p>}
        </div>;
      })}
    </div>
    {missingTime && <p className={styles.warning} role="alert">Complétez les heures de la dernière activité avant d’en ajouter une autre.</p>}
    <button className={styles.add} type="button" data-tour="ajouter" onClick={add}>
      <Icon name="plus" size={19} />Ajouter une activité
    </button>
  </section>;
}
