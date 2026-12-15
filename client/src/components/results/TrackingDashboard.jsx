import React, { useState } from 'react';
import { formatDuree } from './CalendrierSynthese.jsx';
import styles from './TrackingDashboard.module.css';

/**
 * TrackingDashboard v10 — Version enrichie FIX-08
 * Affiche : metriques, repos hebdo detailles, dette compensation, rappels
 * Ref: CE 561/2006 Art.7-8, Decret 2020-1088
 */
export function TrackingDashboard({ tracking }) {
  if (!tracking) return null;

  const [showReposDetail, setShowReposDetail] = useState(false);
  const [showDetteDetail, setShowDetteDetail] = useState(false);

  const reposReduits = tracking.repos_reduits_journaliers || { compteur: 0, max: 3 };
  const reposHebdo = tracking.repos_hebdomadaires || [];
  const dette = tracking.dette_compensation || { total_h: 0, details: [] };
  const nuit = tracking.conduite_nuit_21h_6h || [];
  const rappels = tracking.rappels || [];
  const derogations = tracking.derogations || {};

  const reposHebdoNormaux = reposHebdo.filter(function(r) { return r.type === 'normal'; }).length;
  const reposHebdoReduits = reposHebdo.filter(function(r) { return r.type === 'reduit'; }).length;
  const reposHebdoInsuffisants = reposHebdo.filter(function(r) { return r.type === 'insuffisant'; }).length;
  const nuitJours = nuit.filter(function(n) { return n.duree_continue_max_min > 0; }).length;
  const nuitMax = nuit.length > 0 ? Math.max.apply(null, nuit.map(function(n) { return n.duree_continue_max_min; })) : 0;

  var statusReduits = 'ok';
  if (reposReduits.compteur >= reposReduits.max) { statusReduits = 'danger'; }
  else if (reposReduits.compteur >= reposReduits.max - 1) { statusReduits = 'warning'; }

  var statusDette = dette.total_h > 0 ? 'warning' : 'ok';
  if (dette.total_h > 20) { statusDette = 'danger'; }

  var statusHebdo = 'ok';
  if (reposHebdoInsuffisants > 0) { statusHebdo = 'danger'; }
  else if (reposHebdoReduits > 2) { statusHebdo = 'warning'; }

  function formatDate(dateStr) {
    if (!dateStr) return '—';
    var parts = dateStr.split('-');
    if (parts.length === 3) return parts[2] + '/' + parts[1] + '/' + parts[0];
    return dateStr;
  }

  function getTypeLabel(type) {
    if (type === 'normal') return 'Normal';
    if (type === 'reduit') return 'Réduit';
    if (type === 'insuffisant') return 'Insuffisant';
    return type || '—';
  }

  function getTypeClass(type) {
    if (type === 'normal') return styles.tagNormal;
    if (type === 'reduit') return styles.tagReduit;
    if (type === 'insuffisant') return styles.tagInsuffisant;
    return '';
  }

  function ucfirst(s) {
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
  }

  return (
    <div data-tour="tracking" className={styles.dashboard}>
      <div className={styles.sectionTitle}>Suivi réglementaire</div>

      {/* --- METRIQUES PRINCIPALES --- */}
      <div className={styles.metricsGrid}>
        <div className={styles.metricCard + ' ' + styles['metric' + ucfirst(statusReduits)]}>
          <div className={styles.metricLabel}>Repos réduits journaliers</div>
          <div className={styles.metricValue}>{reposReduits.compteur}/{reposReduits.max}</div>
          <div className={styles.metricSub}>entre deux repos hebdomadaires</div>
        </div>

        <div className={styles.metricCard + ' ' + styles['metric' + ucfirst(statusHebdo)]}
             onClick={function() { setShowReposDetail(reposHebdo.length > 0 && !showReposDetail); }}
             role={reposHebdo.length ? "button" : undefined} tabIndex={reposHebdo.length ? 0 : undefined} aria-expanded={reposHebdo.length ? showReposDetail : undefined} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setShowReposDetail(reposHebdo.length > 0 && !showReposDetail); } }}>
          <div className={styles.metricLabel}>Repos hebdomadaires</div>
          <div className={styles.metricValue}>{reposHebdo.length}</div>
          <div className={styles.metricSub}>{reposHebdo.length ? reposHebdoNormaux + ' normaux · ' + reposHebdoReduits + ' réduits' + (reposHebdoInsuffisants ? ' · ' + reposHebdoInsuffisants + ' insuffisants' : '') : 'Aucun repos hebdomadaire relevé'}</div>
        </div>

        <div className={styles.metricCard + ' ' + styles['metric' + ucfirst(statusDette)]}
             onClick={function() { setShowDetteDetail((dette.details || []).length > 0 && !showDetteDetail); }}
             role={(dette.details || []).length ? "button" : undefined} tabIndex={(dette.details || []).length ? 0 : undefined} aria-expanded={(dette.details || []).length ? showDetteDetail : undefined} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setShowDetteDetail((dette.details || []).length > 0 && !showDetteDetail); } }}>
          <div className={styles.metricLabel}>Compensation</div>
          <div className={styles.metricValue}>{formatDuree(undefined, dette.total_h || 0)}</div>
          <div className={styles.metricSub}>{(dette.details || []).length ? (dette.details || []).length + ' compensation' + ((dette.details || []).length > 1 ? 's' : '') + ' à suivre' : 'Aucune compensation à suivre'}</div>
        </div>

        <div className={styles.metricCard + ' ' + (nuitJours > 0 ? styles.metricInfo : styles.metricOk)}>
          <div className={styles.metricLabel}>Nuit (21 h – 6 h)</div>
          <div className={styles.metricValue}>{nuitJours} jour{nuitJours > 1 ? 's' : ''}</div>
          <div className={styles.metricSub}>Maximum {formatDuree(nuitMax)}</div>
        </div>
      </div>

      {/* --- DETAIL REPOS HEBDOMADAIRES --- */}
      {showReposDetail && reposHebdo.length > 0 ? (
        <div className={styles.detailSection}>
          <div className={styles.detailTitle}>Repos hebdomadaires ({reposHebdo.length} blocs)</div>
          <div className={styles.reposTable}>
            <div className={styles.reposHeader}>
              <span>Date</span>
              <span>Durée</span>
              <span>Type</span>
              <span>Bloc</span>
              <span>Avant</span>
              <span>Après</span>
              <span>Travail</span>
            </div>
            {reposHebdo.map(function(r, i) {
              return (
                <div key={i} className={styles.reposRow + ' ' + (r.type === 'reduit' ? styles.reposRowReduit : r.type === 'insuffisant' ? styles.reposRowInsuffisant : '')}>
                  <span className={styles.reposDate}>{formatDate(r.date_debut)}</span>
                  <span className={styles.reposDuree}>{formatDuree(undefined, r.duree_h)}</span>
                  <span><span className={getTypeClass(r.type)}>{getTypeLabel(r.type)}</span></span>
                  <span>{r.jours_repos_bloc || 1} j</span>
                  <span className={styles.reposResiduel}>{formatDuree(undefined, r.repos_avant_h)}</span>
                  <span className={styles.reposResiduel}>{formatDuree(undefined, r.repos_apres_h)}</span>
                  <span>{r.jours_travail_avant || 0} j</span>
                </div>
              );
            })}
          </div>
          {reposHebdo.some(function(r) { return r.repos_avant_h !== undefined; }) ? (
            <div className={styles.legendeResiduel}>
              Avant = fin service veille &rarr; minuit | Apres = minuit &rarr; debut service lendemain (CE 561/2006 Art.8)
            </div>
          ) : null}
        </div>
      ) : null}

      {/* --- DETAIL DETTE COMPENSATION --- */}
      {showDetteDetail && dette.details && (dette.details || []).length > 0 ? (
        <div className={styles.detailSection}>
          <div className={styles.detailTitle}>Dette de compensation ({formatDuree(undefined, dette.total_h || 0)})</div>
          <div className={styles.detteList}>
            {dette.details.map(function(d, i) {
              return (
                <div key={i} className={styles.detteItem}>
                  <span className={styles.detteDate}>{formatDate(d.date_repos)}</span>
                  <span className={styles.detteH}>{formatDuree(undefined, d.dette_h)}</span>
                  <span className={styles.detteEcheance}>{formatDate(d.echeance)}</span>
                  <span className={styles.detteStatut + ' ' + (d.statut === 'compense' ? styles.detteCompense : styles.detteEnCours)}>
                    {d.statut === 'compense' ? 'Compensé' : 'En cours'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* --- RAPPELS REGLEMENTAIRES --- */}
      {rappels.length > 0 ? (
        <div className={styles.rappelsSection}>
          {rappels.map(function(r, i) {
            return (
              <div key={i} className={styles.rappelItem}>{r}</div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
