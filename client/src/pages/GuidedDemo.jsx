import React, { useEffect, useRef, useState } from 'react';
import { useAnalysis } from '../hooks/useAnalysis.js';
import { ResultPanel } from '../components/results/ResultPanel.jsx';
import { Icon } from '../components/icons/Icon.jsx';
import styles from './GuidedDemo.module.css';

// Deliberately independent of drafts, history, CSV inputs and saved parameters.
export function demoCSV(pause) {
  const restart = pause === 45 ? '12:15' : '12:00';
  const end = pause === 45 ? '15:15' : '15:00';
  return `2026-01-12;07:00;11:30;C\n2026-01-12;11:30;${restart};P\n2026-01-12;${restart};${end};C`;
}
export default function GuidedDemo() {
  const [pause,setPause] = useState(30);
  const [details,setDetails] = useState(false);
  const { analyser,resultat,erreur,chargement,reset } = useAnalysis({persist:false});
  const title = useRef(null), outcome = useRef(null);
  useEffect(() => { title.current?.focus(); window.scrollTo(0,0); },[]);
  useEffect(() => { if(resultat)outcome.current?.focus(); },[resultat]);
  function select(value) {setPause(value);reset();setDetails(false);}
  async function calculate() {setDetails(false);await analyser(demoCSV(pause),null,'MARCHANDISES','FR','solo');}
  const day = resultat?.details_jours?.[0];
  const infractions = resultat?.infractions || [];
  return <div className={styles.page}>
    <header className={styles.header}><a href="#saisie" className={styles.back}><Icon name="arrow" size={18}/>Retour à ma feuille</a><span>FIMO Check · Essai guidé</span></header>
    <main className={styles.main}>
      <p className={styles.eyebrow}>Environ une minute · Données fictives</p>
      <h1 ref={title} tabIndex={-1}>Une pause change le bilan.</h1>
      <p className={styles.intro}>Essayez une journée de conduite, calculez son bilan, puis comparez deux durées de pause.</p>
      <p className={styles.private}>Votre feuille et votre historique restent intacts. Seuls les horaires fictifs ci-dessous sont envoyés au moteur de calcul, lorsque vous le demandez. Cet essai n’est pas enregistré.</p>
      <div className={styles.columns}>
        <section className={styles.sheet} aria-labelledby="demo-step1">
          <p className={styles.step}>1 · Observer et choisir</p>
          <h2 id="demo-step1">La journée d’exemple</h2>
          <p className={styles.context}>Lundi 12 janvier 2026 · Poids lourd · France · Solo</p>
          <ol className={styles.schedule}>
            <li><span>07:00 – 11:30</span><strong>Conduite · 4 h 30</strong></li>
            <li className={styles.pause}><span>11:30 – {pause===45?'12:15':'12:00'}</span><strong>Pause · {pause} min</strong></li>
            <li><span>{pause===45?'12:15 – 15:15':'12:00 – 15:00'}</span><strong>Conduite · 3 h</strong></li>
          </ol>
          <fieldset className={styles.choice} disabled={chargement}><legend>Quelle pause voulez-vous vérifier ?</legend>
            {[30,45].map(value=><label key={value}><input type="radio" name="demo-pause" value={value} checked={pause===value} onChange={()=>select(value)}/><span>{value} minutes</span></label>)}
          </fieldset>
          <button type="button" className={styles.primary} onClick={calculate} disabled={chargement}>{chargement?'Calcul en cours…':'Calculer cet exemple'}<Icon name="arrow" size={19}/></button>
          {erreur&&<p role="alert" className={styles.error}>{erreur} Vous pouvez réessayer ; vos vraies données restent inchangées.</p>}
          {chargement&&<p role="status">Le serveur peut prendre un moment au premier démarrage.</p>}
        </section>
        <section className={styles.outcome} aria-labelledby="demo-step2" aria-busy={chargement}>
          <p className={styles.step}>2 · Comprendre le résultat</p>
          <h2 id="demo-step2" ref={outcome} tabIndex={-1}>{resultat?'Le moteur a calculé votre exemple':'Lancez votre premier calcul'}</h2>
          {resultat?<>
            <p className={styles.result} role="status">{infractions.length?`${infractions.length} infraction${infractions.length>1?'s':''} détectée${infractions.length>1?'s':''}`:'Aucune infraction détectée dans cet exemple'}</p>
            <dl className={styles.numbers}><div><dt>Conduite calculée</dt><dd>{Number.isFinite(day?.conduite_min)?`${Math.floor(day.conduite_min/60)} h ${String(day.conduite_min%60).padStart(2,'0')}`:'Voir le bilan détaillé'}</dd></div><div><dt>Pause calculée</dt><dd>{Number.isFinite(day?.pause_min)?`${day.pause_min} min`:'Voir le bilan détaillé'}</dd></div></dl>
            <p>{pause===30?'La pause de 30 minutes est le point à examiner : consultez l’alerte, puis choisissez 45 minutes et relancez le calcul.':'Comparez ce bilan à celui obtenu avec 30 minutes. Le résultat porte uniquement sur cette journée fictive et les paramètres affichés.'}</p>
            {infractions.slice(0,2).map((infraction,i)=><p key={i} className={styles.finding}>{infraction.message||infraction.description||infraction.detail||infraction.regle||infraction.type}</p>)}
            <button type="button" className={styles.secondary} aria-expanded={details} aria-controls="demo-details" onClick={()=>setDetails(value=>!value)}>{details?'Masquer le bilan détaillé':'Comprendre le bilan détaillé'}</button>
            <button type="button" className={styles.secondary} onClick={()=>select(pause===30?45:30)}>Essayer avec {pause===30?'45':'30'} minutes</button>
          </>:<p>Le même moteur que celui de la feuille de route analysera les horaires. Aucun résultat n’est simulé ou prérempli.</p>}
          <p className={styles.limit}>Outil pédagogique : un résultat sur une seule journée ne certifie pas une semaine complète ni les repos réels.</p>
        </section>
      </div>
      {resultat&&details&&<section id="demo-details" className={styles.details} aria-label="Bilan détaillé de l’exemple fictif"><ResultPanel resultat={resultat} compact/></section>}
      <section className={styles.finish} aria-labelledby="demo-step3"><div><p className={styles.step}>3 · À vous</p><h2 id="demo-step3">Passer à votre feuille de route</h2><p>Retrouvez votre saisie telle que vous l’avez laissée. Pour des horaires réels, privilégiez l’installation locale ; sur le site public, gardez des données fictives.</p></div><a href="#saisie" className={styles.primary}>Reprendre ma feuille<Icon name="arrow" size={19}/></a></section>
      <button type="button" className={styles.secondary} disabled={chargement} onClick={()=>{select(30);title.current?.focus();window.scrollTo(0,0);}}>Recommencer l’essai</button>
      <p className={styles.share}>Cet essai est facultatif et rejouable : <a href="#demo">lien direct vers l’essai guidé</a>.</p>
    </main>
  </div>;
}
