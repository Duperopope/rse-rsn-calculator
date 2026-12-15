import React, { useState, useEffect } from 'react';
import { Joyride, STATUS, ACTIONS, EVENTS } from 'react-joyride';

/* ============================================================
   GuidedTour v4.0 — 4 etapes adaptees a la visibilite DOM
   Quatre etapes courtes, uniquement sur des cibles toujours disponibles.
   Les fonctions avancees restent decouvrables dans le contexte d usage.
   ============================================================ */

const STEPS = [
  ['header', 'Bienvenue sur FIMO Check', 'Préparez vos horaires et vérifiez les temps de conduite et de repos. Cette simulation est un outil pédagogique.'],
  ['params', 'Paramétrez votre trajet', 'Modifiez le service, le pays et le nombre de conducteurs. Vous pouvez aussi coller des horaires au format CSV.'],
  ['input', 'Renseignez vos horaires', 'Partez d’un modèle ou entrez vos activités dans l’ordre. Utilisez des horaires fictifs sur la démonstration publique.'],
  ['analyse', 'Consultez votre bilan', 'Lancez l’analyse pour obtenir le détail des alertes et télécharger un PDF. Les horaires sont envoyés au serveur pour le calcul.'],
].map(([id, title, content]) => ({ target: '[data-tour="' + id + '"]', title, content, placement: id === 'analyse' ? 'top' : 'bottom', skipBeacon: true }));
var HIDE_DASHBOARD_STEPS = [];

var JOYRIDE_OPTIONS = {
  arrowColor: '#ffffff',
  backgroundColor: '#ffffff',
  overlayColor: 'rgba(10,30,62,.55)',
  primaryColor: '#2563eb',
  textColor: '#102749',
  zIndex: 10000,
  showProgress: true,
  spotlightPadding: 12,
  scrollOffset: 100,
  blockTargetInteraction: true,
  buttons: ['back', 'close', 'primary', 'skip'],
  overlayClickAction: 'close',
  dismissKeyAction: 'close'
};

var JOYRIDE_STYLES = {
  tooltip: {
    backgroundColor: '#ffffff',
    color: '#102749',
    borderRadius: '16px',
    padding: '20px',
    boxShadow: '0 20px 60px rgba(0,20,60,.18)',
    border: '1px solid rgba(59, 130, 246, 0.2)',
    maxWidth: '420px'
  },
  tooltipContainer: {
    textAlign: 'left'
  },
  tooltipTitle: {
    fontSize: '1.1rem',
    fontWeight: 700,
    marginBottom: '8px',
    color: '#102749'
  },
  tooltipContent: {
    fontSize: '15px',
    lineHeight: 1.6,
    color: '#334f75'
  },
  buttonPrimary: {
    backgroundColor: '#2563eb',
    borderRadius: '10px',
    color: '#fff',
    fontWeight: 600,
    fontSize: '14px',
    padding: '8px 20px'
  },
  buttonBack: {
    color: '#405677',
    fontWeight: 500,
    fontSize: '14px',
    marginRight: '8px'
  },
  buttonSkip: {
    color: '#405677',
    fontSize: '0.85rem'
  },
  buttonClose: {
    color: '#405677'
  },
  overlay: {
    backgroundColor: 'rgba(10,30,62,.55)'
  },
  spotlight: {
    stroke: '#3B82F6',
    strokeWidth: 3
  },
  floater: {
    filter: 'none'
  }
};

var LOCALE = {
  back: '\u2190 Retour',
  close: 'Fermer',
  last: 'C\'est parti !',
  next: 'Suivant \u2192',
  nextWithProgress: 'Suivant ({current} sur {total})',
  open: 'Ouvrir',
  skip: 'Passer le guide',
};

function setDashboardHidden(hidden) {
  var el = document.querySelector('[data-tour-sticky="dashboard"]');
  if (!el) return;
  if (hidden) {
    el.setAttribute('data-tour-hidden', 'true');
  } else {
    el.removeAttribute('data-tour-hidden');
  }
}

function shouldHideDashboard(stepIndex) {
  return HIDE_DASHBOARD_STEPS.indexOf(stepIndex) !== -1;
}

export default function GuidedTour({ visible, onClose }) {
  var runState = useState(false);
  var run = runState[0];
  var setRun = runState[1];
  var stepState = useState(0);
  var stepIndex = stepState[0];
  var setStepIndex = stepState[1];

  useEffect(function () {
    if (visible) {
      setStepIndex(0);
      setDashboardHidden(false);
      var t = setTimeout(function () { setRun(true); }, 100);
      return function () { clearTimeout(t); };
    } else {
      setRun(false);
      setDashboardHidden(false);
    }
  }, [visible]);

  useEffect(function () {
    setDashboardHidden(shouldHideDashboard(stepIndex));
  }, [stepIndex]);

  function handleJoyrideEvent(data) {
    var status = data.status;
    var action = data.action;
    var index = data.index;
    var type = data.type;

    if (
      status === STATUS.FINISHED ||
      status === STATUS.SKIPPED ||
      action === ACTIONS.CLOSE ||
      action === 'close'
    ) {
      setRun(false);
      setStepIndex(0);
      setDashboardHidden(false);
      if (onClose) onClose();
      return;
    }

    if (type === EVENTS.STEP_AFTER) {
      var nextIndex = action === ACTIONS.PREV ? index - 1 : index + 1;
      var willHide = shouldHideDashboard(nextIndex);
      setDashboardHidden(willHide);
      setTimeout(function () {
        setStepIndex(nextIndex);
      }, willHide || shouldHideDashboard(index) ? 450 : 50);
      return;
    }

    if (type === EVENTS.TARGET_NOT_FOUND) {
      setStepIndex(index + 1);
    }
  }

  if (!visible) return null;

  return (
    <Joyride
      steps={STEPS}
      run={run}
      stepIndex={stepIndex}
      onEvent={handleJoyrideEvent}
      continuous={true}
      scrollToFirstStep={true}
      options={JOYRIDE_OPTIONS}
      styles={JOYRIDE_STYLES}
      locale={LOCALE}
    />
  );
}
