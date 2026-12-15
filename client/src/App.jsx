import React, { useEffect, useState } from 'react';
import GuidedDemo from './pages/GuidedDemo.jsx';
import Calculator from './pages/Calculator.jsx';
import './styles/global.css';

/**
 * FIMO Check
 * Shell minimal - tout le contenu est dans Calculator.jsx
 *
 * Architecture :
 *   App.jsx (shell) -> pages/Calculator.jsx -> composants modulaires
 *
 * Sources reglementaires :
 *   - CE 561/2006 (temps de conduite et repos)
 *   - L3312-1 / L3312-2 (travail de nuit)
 *   - C. transports R3312-9 (amplitude)
 *
 * @author Samir Medjaher
 */
export default function App() {
  const [demo,setDemo] = useState(() => window.location.hash === '#demo');
  useEffect(() => {
    const update = () => {
      const active=window.location.hash === '#demo';
      setDemo(active);
      if(!active)requestAnimationFrame(()=>document.getElementById('saisie')?.focus());
    };
    window.addEventListener('hashchange',update);
    return ()=>window.removeEventListener('hashchange',update);
  },[]);
  // Keep the real workspace mounted: unsaved CSV, options and selected day survive.
  return <><div hidden={demo}><Calculator /></div>{demo&&<GuidedDemo />}</>;

}