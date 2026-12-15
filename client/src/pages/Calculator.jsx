import React, { useEffect, useRef, useState } from 'react';
import { useAnalysis } from '../hooks/useAnalysis.js';
import { useLocalStorage } from '../hooks/useLocalStorage.js';
import { useTheme } from '../hooks/useTheme.js';
import { useServerHealth } from '../hooks/useServerHealth.js';
import { STORAGE_KEY, HISTORIQUE_MAX } from '../config/constants.js';
import { activitesToCSV } from '../utils/csv.js';
import { calculerStatsJour } from '../utils/stats.js';
import { Header } from '../components/layout/Header.jsx';
import { Footer } from '../components/layout/Footer.jsx';
import GuidedTour from '../components/layout/GuidedTour.jsx';
import { Icon } from '../components/icons/Icon.jsx';
import { ParametresPanel } from '../components/forms/ParametresPanel.jsx';
import { JourFormulaire } from '../components/forms/JourFormulaire.jsx';
import { CsvInput } from '../components/forms/CsvInput.jsx';
import { PanneauJauges } from '../components/gauges/PanneauJauges.jsx';
import { Timeline24h } from '../components/timeline/Timeline24h.jsx';
import { ResultPanel } from '../components/results/ResultPanel.jsx';
import { HistoriquePanel, getUnseenCount } from '../components/history/HistoriquePanel.jsx';
import { ErrorBoundary } from '../components/common/ErrorBoundary.jsx';
import { ScoreSummary } from '../components/dashboard/ScoreSummary.jsx';
import { MiniGauges } from '../components/dashboard/MiniGauges.jsx';
import { ContentTabs } from '../components/navigation/ContentTabs.jsx';
import { DriverTabs } from '../components/navigation/DriverTabs.jsx';
import styles from './Calculator.module.css';

const formatDate = new Intl.DateTimeFormat('fr-FR', { weekday:'long', day:'numeric', month:'long', year:'numeric' });
function today() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
}
function after(date) {
  const next = new Date((date || today()) + 'T12:00Z');
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0,10);
}
function useDays(key) {
  const [stored, save] = useLocalStorage(key, null);
  const valid = Array.isArray(stored) && stored.length && stored.every(day =>
    day && typeof day.date === 'string' && Array.isArray(day.activites) &&
    day.activites.every(a => a && typeof a.debut === 'string' && typeof a.fin === 'string' && typeof a.type === 'string'));
  return [valid ? stored : [{ date: today(), activites: [] }], save];
}
function DateBar({ days, index, selectDay, onEdit, onAdd, onDelete }) {
  const day = days[index];
  const date = new Date(day.date + 'T12:00');
  const label = Number.isFinite(date.getTime()) ? formatDate.format(date) : 'Choisir la date';
  return <>
    {days.length > 1 && <div className={styles.days} data-tour="jour-tabs" role="group" aria-label="Jours saisis">
      {days.map((item, i) => <button key={i} aria-pressed={i === index} onClick={() => selectDay(i)}>
        Jour {i + 1} <span>{item.date.split('-').reverse().slice(0,2).join('/')}</span>
      </button>)}
    </div>}
    <div className={styles.dateBar}>
      <label className={styles.date}>
        <Icon name="calendar" size={21}/><span>{label}</span><Icon name="down" size={16}/>
        <input aria-label={'Date du jour ' + (index + 1)} type="date" value={day.date}
          onClick={event => {
            try { event.currentTarget.showPicker?.(); } catch { /* use the native picker */ }
          }}
          onChange={event => onEdit(index, { ...day, date:event.target.value })}/>
      </label>
      <div className={styles.dateTools}>
        <button title="Dupliquer ce jour" aria-label="Dupliquer ce jour" onClick={() => onAdd(true)}><Icon name="copy" size={18}/></button>
        {days.length > 1 && <button title="Supprimer ce jour" aria-label="Supprimer ce jour" onClick={onDelete}><Icon name="trash" size={18}/></button>}
        <button className={styles.newDay} aria-label="Ajouter un jour" onClick={() => onAdd(false)}><Icon name="plus" size={17}/><span>Ajouter un jour</span></button>
      </div>
    </div>
  </>;
}

export default function Calculator() {
  const { theme, toggleTheme } = useTheme();
  const { online, loading: healthLoading } = useServerHealth();
  const { analyser, resultat, setResultat, erreur, chargement, reset } = useAnalysis();
  const [history, setHistory] = useLocalStorage(STORAGE_KEY, []);
  const entries = Array.isArray(history) ? history : [];
  const [showTour, setShowTour] = useState(false);
  const [typeService, setTypeService] = useState('REGULIER');
  const [pays, setPays] = useState('FR');
  const [equipage, setEquipage] = useState('solo');
  const [mode, setMode] = useState('formulaire');
  const [raw, setRaw] = useState(['', '']);
  const [driver, setDriver] = useState(1);
  const [showHistory, setShowHistory] = useState(false);
  const [days, saveDays] = useDays('rse_jours');
  const [days2, saveDays2] = useDays('rse_jours2');
  const [activeDay, setDay] = useState(0);
  const [detail, setDetail] = useState(true);
  const [tab, setTab] = useState('saisie');
  const [message, setMessage] = useState('');
  const [archived, setArchived] = useState(false);
  const [archiveDriver, setArchiveDriver] = useState(1);
  const advanced = useRef(null);
  const revision = useRef(0);
  const second = equipage === 'double' && driver === 2;
  const currentDays = second ? days2 : days;
  const save = second ? saveDays2 : saveDays;
  const index = Math.min(activeDay, currentDays.length - 1);
  const current = currentDays[index];
  const manual = mode === 'formulaire';
  const showSecond = archived ? archiveDriver === 2 : second;
  const report = showSecond ? resultat?.conducteur2 : resultat;
  const results = Boolean(report && tab === 'resultats');
  const dual = archived ? Boolean(resultat?.conducteur2) : equipage === 'double';
  const stats = calculerStatsJour(current.activites);
  const nbDerogConduite = currentDays.filter((day,i) =>
    i !== index && calculerStatsJour(day.activites).conduiteTotale > 540).length;
  const normal = typeService === 'REGULIER' ? 660 : 720;
  const context = { nbDerogConduite, amplMax: stats.amplitude > normal ? normal + 120 : normal };

  function clearAnalysis() {
    revision.current++;
    if (resultat || erreur) reset();
    setTab('saisie');
    setMessage('');
    setArchived(false);
  }
  function change(setter) {
    return value => { clearAnalysis(); setter(value); };
  }
  function editDay(i, day) {
    change(save)(currentDays.map((old,j) => i === j ? day : old));
  }
  function addDay(duplicate) {
    const next = [...currentDays];
    const target = duplicate ? index+1 : next.length;
    const date = after(next[target-1].date);
    next.splice(target, 0, { date, activites: duplicate ? current.activites.map(a => ({...a})) : [] });
    change(save)(next);
    setDay(target);
  }
  function removeDay() {
    if (currentDays.length < 2) return;
    if (current.activites.length && !window.confirm('Supprimer ce jour et ses activités ?')) return;
    change(save)(currentDays.filter((_,i) => i !== index));
    setDay(Math.max(0, index-1));
  }
  useEffect(() => {
    document.querySelector('[data-tour="jour-tabs"] [aria-pressed=true]')?.scrollIntoView({ block:'nearest', inline:'nearest' });
  }, [index,driver]);

  function selectDriver(value) {
    if (archived) { setArchiveDriver(value); return; }
    setDriver(value);
    setDay(0);
    setMessage('');
    if (value === 2 && !resultat?.conducteur2) setTab('saisie');
  }
  function focusWorkspace() {
    requestAnimationFrame(() => {
      const area = document.getElementById('saisie');
      area?.focus({ preventScroll:true });
      area?.scrollIntoView({ block:'start' });
    });
  }
  function showReport() {
    setDetail(true);
    setTab('resultats');
    focusWorkspace();
  }
  function openInput() {
    setTab('saisie');
    if (archived) clearAnalysis();
    focusWorkspace();
  }
  async function analyse() {
    if (chargement) return;
    const csv = manual ? activitesToCSV(days) : raw[0];
    const csv2 = equipage === 'double' ? (manual ? activitesToCSV(days2) : raw[1]) : null;
    const incomplete = manual && (equipage === 'double' ? [...days,...days2] : days)
      .some(d => !d.date || d.activites.some(a => !a.debut || !a.fin));
    if (equipage === 'double' && (!csv.trim() || (second && !csv2.trim()))) {
      setMessage('Ajoutez les horaires du conducteur ' + (!csv.trim() ? '1' : '2') + ' avant l’analyse.');
      return;
    }
    if (!csv.trim() || incomplete) {
      setMessage(!manual ? 'Collez vos horaires CSV ou utilisez l’exemple.' :
        incomplete ? 'Complétez la date et les heures de chaque activité.' : 'Saisissez vos horaires ou choisissez un modèle pour commencer.');
      return;
    }
    const token = ++revision.current;
    setMessage('');
    const data = await analyser(csv, csv2, typeService, pays, equipage);
    if (token !== revision.current) { reset(); return; }
    if (!data) return;
    showReport();
    const entry = {
      date:new Date().toISOString(), jours:manual ? days : null,
      jours2:manual && equipage === 'double' ? days2 : null,
      parametres:{ typeService, pays, equipage }, mode,
      score:data.score || 0, infractions:data.infractions?.length || 0, typeService, pays, equipage, data,
    };
    setHistory([entry, ...entries].slice(0, HISTORIQUE_MAX));
  }
  function reloadEntry(entry) {
    setShowHistory(false);
    if (!entry.jours?.length) { viewEntry(entry); return; }
    clearAnalysis();
    saveDays(entry.jours);
    if (entry.jours2?.length) saveDays2(entry.jours2);
    setDriver(1); setDay(0); setMode('formulaire');
    setTypeService(entry.parametres?.typeService || 'REGULIER');
    setPays(entry.parametres?.pays || 'FR');
    setEquipage(entry.parametres?.equipage || 'solo');
    focusWorkspace();
  }
  function viewEntry(entry) {
    if (!entry.data) return;
    setResultat(entry.data);
    setShowHistory(false);
    setArchiveDriver(1);
    setArchived(true);
    showReport();
  }
  function showTimeline(zone) {
    setTab('saisie');
    requestAnimationFrame(() => {
      if (!advanced.current) return;
      advanced.current.open = true;
      requestAnimationFrame(() => {
        const target = [...advanced.current.querySelectorAll('[data-zone-type]')].find(el => el.dataset.zoneType === zone);
        (target || advanced.current).scrollIntoView({ block:'center' });
      });
    });
  }
  return <div className={styles.app}>
    <GuidedTour visible={showTour} onClose={() => setShowTour(false)} />
    <Header theme={theme} onToggleTheme={toggleTheme} onHome={openInput}
      historiqueCount={getUnseenCount(entries.length)} onToggleHistorique={() => setShowHistory(true)}
      onStartTour={() => { if (archived) clearAnalysis(); setTab('saisie'); setShowTour(true); }}/>
    <main className={styles.main}>
      <section className={styles.demoEntry} aria-label="Découvrir FIMO Check">
        <div><strong>Votre premier bilan en une minute</strong><p>Un exemple fictif, sans toucher à votre feuille.</p></div>
        <a href="#demo">Essai guidé <Icon name="arrow" size={18}/></a>
      </section>
      <ParametresPanel typeService={typeService} onTypeServiceChange={change(setTypeService)}
        pays={pays} onPaysChange={change(setPays)} equipage={equipage}
        onEquipageChange={change(value => { setDriver(1); setDay(0); setEquipage(value); })}
        mode={mode} onModeChange={change(setMode)} />
      {dual && <DriverTabs activeDriver={archived ? archiveDriver : driver} onChange={selectDriver}/>}
      <div id="saisie" tabIndex={-1} className={styles.workspace}>
        <div className={styles.column}>
          {report && <ContentTabs activeTab={tab} onChange={v => { if (v === 'saisie' && archived) clearAnalysis(); else { setTab(v); if (v === 'resultats') setDetail(true); } }}/>}
          {results ? <div className={styles.report}>
            <ScoreSummary resultat={report} expanded={detail} onToggle={() => setDetail(value => !value)}/>
            <div id="bilan-detail" hidden={!detail}>
              <ResultPanel resultat={report} compact onBack={openInput}
                onNavigateTimeline={!archived && manual ? showTimeline : null} />
            </div>
          </div> : <div data-tour="input">
            {manual ? <div className={styles.sheet}>
              <DateBar days={currentDays} index={index} selectDay={setDay} onAdd={addDay} onDelete={removeDay} onEdit={editDay} />
              <JourFormulaire jour={current} index={index} key={driver+'-'+index+'-'+current.date} onUpdate={editDay}/>
            </div> : <CsvInput value={raw[driver-1]} onChange={change(value => setRaw(raw.map((old,i) => i === driver-1 ? value : old)))}/>}
          </div>}
        </div>
        <aside id="resume" tabIndex={-1} className={styles.summary} aria-label="Récapitulatif">
          {archived && results ? <><h2>Bilan enregistré</h2><p>Cette analyse provient de l’historique. Vos horaires en cours restent inchangés.</p>
            <button type="button" className={styles.analyse} onClick={openInput}>Reprendre la saisie</button></> : <>
            <h2><Icon name="chart" size={22} />{manual ? 'Résumé du jour' : 'Analyse du fichier'}</h2>
            {manual ? <MiniGauges stats={stats} context={context}/> :
              <p>Les horaires du fichier seront vérifiés ensemble. Choisissez le service et le pays avant de lancer l’analyse.</p>}
            {manual && stats.alertes.map((alert,i) => <p key={i} className={styles.alert}>{alert.message}</p>)}
            <button data-tour="analyse" type="button" className={styles.analyse} aria-label="Analyser la conformité"
              disabled={!online || chargement} onClick={analyse}>
              {chargement ? 'Analyse en cours…' : 'Analyser la conformité'}<Icon name="arrow" size={21}/>
            </button>
            {(message || erreur) && <p className={styles.error} role="alert">{message || erreur}</p>}
            {!online && <p role="status">{healthLoading ? 'Connexion au serveur…' : 'Hors ligne. La saisie reste disponible. L’analyse et le PDF nécessitent une connexion.'}</p>}
            <p className={styles.safety}><Icon name="info" size={17}/>Simulation pédagogique. Utilisez des horaires fictifs sur le site public.</p>
          </>}
        </aside>
      </div>
      {manual && stats.nbActivites > 0 && !archived && <details className={styles.advanced} ref={advanced}>
        <summary><Icon name="timer" size={21} />Jauges et chronologie<Icon name="down" size={19}/></summary>
        <PanneauJauges stats={stats} typeService={typeService} nbDerogConduite={nbDerogConduite} jours={currentDays} jourActifIndex={index} />
        <div data-tour="timeline"><ErrorBoundary><Timeline24h equipage={equipage} activites={current.activites} theme={theme}
          jours={currentDays} detailsJours={report?.details_jours || []} jourActifIndex={index} onJourClick={setDay}
          onInfractionClick={i => { setDay(i); if (report) showReport(); }} statistiques={report?.statistiques || null}
          onActiviteClick={i => { setTab('saisie'); requestAnimationFrame(() => document.querySelector('#activite-'+i+' select')?.focus()); }}/>
        </ErrorBoundary></div>
      </details>}
      <HistoriquePanel visible={showHistory} historique={entries} onClose={() => setShowHistory(false)}
        onReload={reloadEntry} onView={viewEntry}
        onDelete={i => { setHistory(entries.filter((_,j) => j !== i)); if (entries.length === 1) setShowHistory(false); }}
        onDeleteAll={() => { setHistory([]); setShowHistory(false); }}
        onRename={(id,nom) => setHistory(entries.map(entry => (entry.id || entry.date) === id ? { ...entry, nom } : entry))}/>
    </main>
    <Footer />
  </div>;
}
