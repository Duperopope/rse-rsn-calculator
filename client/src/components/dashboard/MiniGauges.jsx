import React from 'react';
import { Icon } from '../icons/Icon.jsx';
import styles from '../../pages/Calculator.module.css';

function duration(minutes = 0) {
  return Math.floor(minutes / 60) + ' h ' + String(minutes % 60).padStart(2, '0');
}

export function MiniGauges({ stats, context }) {
  const rows = [
    ['wheel', 'Conduite', stats.conduiteTotale, stats.conduiteTotale > 540 && context.nbDerogConduite < 2 ? 600 : 540],
    ['coffee', 'Pauses et repos', stats.pauseTotale],
    ['work', 'Travail total', stats.travailTotal],
    ['clock', 'Amplitude', stats.amplitude, context.amplMax],
  ];
  return <dl className={styles.totals} aria-label="Durées de la journée">
    {rows.map(([icon,label,value,max]) => (
      <div key={label} data-tone={icon}>
        <dt><span><Icon name={icon} size={20} /></span>{label}</dt>
        <dd style={max && value > max ? { color:'var(--danger)' } : undefined}>{duration(value)}</dd>
      </div>
    ))}
  </dl>;
}
