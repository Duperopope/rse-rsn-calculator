/**
 * pdf-generator.js - Generateur de rapport PDF
 * FIMO Check
 * 
 * Utilise pdfkit pour generer un rapport professionnel
 * contenant: score, infractions, sanctions, fix-engine, recommandations
 * 
 * Sources reglementaires:
 * - CE 561/2006: https://eur-lex.europa.eu/legal-content/FR/TXT/HTML/?uri=CELEX:32006R0561
 * - UE 2024/1258: https://eur-lex.europa.eu/legal-content/FR/TXT/?uri=CELEX:02006R0561-20240522
 * - Code des transports: https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000033021297
 */

var PDFDocument = require('pdfkit');
var APP_VERSION = require('./package.json').version;

// Couleurs du theme
var COLORS = {
  primary: '#102c55',
  accent: '#08795b',
  red: '#b52828',
  orange: '#956000',
  gray: '#405572',
  lightGray: '#465c78',
  white: '#ffffff',
  black: '#000000',
  bgLight: '#f1f6fd',
  border: '#c5d7ee'
};

function formatDuration(source, key) {
  const minutes = source[key + '_min'];
  if (!Number.isFinite(minutes)) {
    const hours = source[key + '_h'];
    return hours != null && Number.isFinite(Number(hours))
      ? Number(hours).toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' h' : '-';
  }
  const total = Math.round(minutes);
  const h = Math.floor(total / 60), m = total % 60;
  return h ? h + ' h' + (m ? ' ' + String(m).padStart(2, '0') : '') : m + ' min';
}

function drawHorizontalLine(doc, y, width) {
  doc.strokeColor(COLORS.border).lineWidth(0.5);
  doc.moveTo(50, y).lineTo(50 + width, y).stroke();
}

function checkPageBreak(doc, needed) {
  if (doc.y + needed > doc.page.height - 60) {
    doc.addPage();
    return true;
  }
  return false;
}

/**
 * Genere un rapport PDF a partir des donnees d'analyse
 * @param {Object} resultat - Objet resultat de /api/analyze
 * @param {Object} options - Options supplementaires (typeService, pays, etc.)
 * @returns {PDFDocument} Stream PDF
 */
function genererRapportPDF(resultat, options) {
  options = options || {};
  
  var doc = new PDFDocument({
    size: 'A4',
    bufferPages: true,
    lang: 'fr-FR',
    margins: { top: 50, bottom: 50, left: 50, right: 50 },
    info: {
      Title: 'Rapport FIMO Check - Analyse temps de conduite',
      Author: 'FIMO Check v' + APP_VERSION,
      Subject: 'Synthèse des résultats fournis par FIMO Check',
      Creator: 'FIMO Check - Samir Medjaher'
    }
  });
  
  var pageWidth = doc.page.width - 100;
  var score = resultat.score || 0;
  var infractions = resultat.infractions || [];
  var avertissements = resultat.avertissements || [];
  var stats = resultat.statistiques || {};
  var amende = resultat.amende_estimee || 0;
  var periode = resultat.periode || '';
  var equipage = resultat.equipage || 'solo';
  var fixEngine = resultat._fix_engine || null;
  var details = resultat.details_jours || [];
  var typeService = resultat.type_service || options.typeService || 'Non précisé';
  var pays = resultat.pays || options.pays || 'Non précisé';
  
  // ========================================
  // EN-TETE
  // ========================================
  doc.roundedRect(50, 50, 7, 42, 3).fill('#1655cf');
  doc.fontSize(22).font('Helvetica-Bold').fillColor(COLORS.primary);
  doc.text('Bilan de conduite', 70, 50, { width: pageWidth - 20 });
  doc.fontSize(15).fillColor('#1655cf');
  doc.text('FIMO Check', 50, 54, { width: pageWidth, align: 'right' });
  doc.fontSize(11).font('Helvetica').fillColor(COLORS.gray);
  doc.text('Temps de conduite et de repos  /  Rapport pédagogique', 70, 79, { width: pageWidth - 20 });
  
  doc.moveDown(0.5);
  drawHorizontalLine(doc, doc.y, pageWidth);
  doc.moveDown(0.5);
  
  // Informations generales
  var dateRapport = new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
  var heureRapport = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  
  doc.fontSize(9).font('Helvetica').fillColor(COLORS.gray);
  doc.text('Date du rapport : ' + dateRapport + ' à ' + heureRapport, 50, doc.y);
  doc.text('Période analysée : ' + (periode || 'Non précisée'), 50, doc.y + 2);
  doc.text('Type de service : ' + typeService + ' | Pays : ' + pays + ' | Équipage : ' + equipage, 50, doc.y + 2);
  doc.text('Jours analysés : ' + details.length + ' | Générateur : FIMO Check v' + APP_VERSION, 50, doc.y + 2);
  
  doc.moveDown(1);
  
  // ========================================
  // SCORE PRINCIPAL
  // ========================================
  var review = avertissements.length > 0 || score < 90;
  var scoreColor = infractions.length ? COLORS.red : review ? COLORS.orange : COLORS.accent;
  var scoreLabel = infractions.length ? 'Infractions détectées' : review ? 'Points à vérifier' : 'Aucune infraction détectée';
  var scoreY = doc.y;
  
  // Fond du bloc score
  doc.roundedRect(50, scoreY, pageWidth, 70, 8).fillColor('#eaf3ff').fill();
  
  // Score chiffre
  doc.fontSize(36).font('Helvetica-Bold').fillColor(scoreColor);
  doc.text(score + '%', 70, scoreY + 12, { width: 120, align: 'center' });
  
  // Label et details
  doc.fontSize(14).font('Helvetica-Bold').fillColor(scoreColor);
  doc.text(scoreLabel, 200, scoreY + 10);
  
  doc.fontSize(10).font('Helvetica').fillColor(COLORS.gray);
  doc.text(infractions.length + ' infraction' + (infractions.length > 1 ? 's' : '') + '  /  ' +
    avertissements.length + ' avertissement' + (avertissements.length > 1 ? 's' : ''), 200, scoreY + 30);
  
  if (amende > 0) {
    doc.fontSize(11).font('Helvetica-Bold').fillColor(COLORS.red);
    doc.text('Amende estimée : ' + amende.toLocaleString('fr-FR') + ' EUR', 200, scoreY + 46);
  } else {
    doc.fontSize(11).font('Helvetica-Bold').fillColor(COLORS.accent);
    doc.text('Aucune amende estimée', 200, scoreY + 46);
  }
  
  doc.y = scoreY + 80;
  
  // ========================================
  // STATISTIQUES
  // ========================================
  if (Object.keys(stats).length > 0) {
    checkPageBreak(doc, 136);
    doc.fontSize(14).font('Helvetica-Bold').fillColor(COLORS.primary);
    doc.text('Synthèse des horaires', 50, doc.y);
    doc.moveDown(0.3);
    
    var statsData = [
      ['Conduite totale', formatDuration(stats, 'conduite_totale')],
      ['Autre travail', formatDuration(stats, 'travail_autre_total')],
      ['Pauses', formatDuration(stats, 'pause_totale')],
      ['Disponibilité', formatDuration(stats, 'disponibilite_totale')],
      ['Moy. conduite/jour', formatDuration(stats, 'moyenne_conduite_jour')],
      ['Moy. travail/jour', formatDuration(stats, 'moyenne_travail_total_jour')]
    ];
    
    var colWidth = pageWidth / 3;
    var startY = doc.y;
    
    for (var si = 0; si < statsData.length; si++) {
      var col = si % 3;
      var row = Math.floor(si / 3);
      var sx = 50 + (col * colWidth);
      var sy = startY + (row * 47);
      doc.fontSize(10).font('Helvetica').fillColor(COLORS.gray);
      doc.text(statsData[si][0], sx, sy, { width: colWidth });
      doc.fontSize(15).font('Helvetica-Bold').fillColor(COLORS.primary);
      doc.text(statsData[si][1], sx, sy + 14, { width: colWidth });
    }

    doc.y = startY + (Math.ceil(statsData.length / 3) * 47);
    drawHorizontalLine(doc, doc.y, pageWidth);
    doc.moveDown(0.5);
  }
  
  // ========================================
  // FIX-ENGINE
  // ========================================
  if (fixEngine && !fixEngine.error && fixEngine.retirees > 0) {
    checkPageBreak(doc, 80);
    doc.fontSize(13).font('Helvetica-Bold').fillColor(COLORS.primary);
    doc.text('CORRECTION INTELLIGENTE (Fix-Engine v' + (fixEngine.version || '?') + ')', 50, doc.y);
    doc.moveDown(0.3);
    
    var originales = fixEngine.originales || 0;
    var retirees = fixEngine.retirees || 0;
    var finales = fixEngine.finales || 0;
    var tauxFiltrage = originales > 0 ? Math.round((retirees / originales) * 100) : 0;
    
    doc.fontSize(10).font('Helvetica').fillColor(COLORS.gray);
    doc.text('Infractions brutes détectées : ' + originales, 70, doc.y);
    doc.text('Faux positifs retirés : ' + retirees + ' (-' + tauxFiltrage + '%)', 70, doc.y + 2);
    doc.text('Infractions finales retenues : ' + finales, 70, doc.y + 2);
    
    if (fixEngine.repos_corriges > 0) {
      doc.text('Repos recalculés : ' + fixEngine.repos_corriges, 70, doc.y + 2);
    }
    
    // Détail des corrections
    var detail = fixEngine.retirees_detail || [];
    if (detail.length > 0) {
      doc.moveDown(0.3);
      doc.fontSize(9).font('Helvetica-Bold').fillColor(COLORS.gray);
      doc.text('Détail des corrections :', 70, doc.y);
      
      var raisonsMap = {};
      detail.forEach(function(d) {
        var r = d.raison || 'autre';
        if (!raisonsMap[r]) raisonsMap[r] = 0;
        raisonsMap[r]++;
      });
      
      var raisonLabels = {
        'faux_positif_0h': 'Faux positif (valeur 0h)',
        'faux_positif_estimation': 'Estimation imprecise',
        'ancien_fixengine': 'Regle obsolete',
        'doublon': 'Doublon',
        'seuil_minimal': 'Sous le seuil',
        'autre': 'Autre'
      };
      
      Object.keys(raisonsMap).forEach(function(raison) {
        var label = raisonLabels[raison] || raison;
        doc.fontSize(8).font('Helvetica').fillColor(COLORS.lightGray);
        doc.text('  - ' + label + ' : ' + raisonsMap[raison], 80, doc.y + 1);
      });
    }
    
    doc.moveDown(0.5);
    drawHorizontalLine(doc, doc.y, pageWidth);
    doc.moveDown(0.5);
  }
  
  // ========================================
  // INFRACTIONS
  // ========================================
  if (infractions.length > 0) {
    checkPageBreak(doc, 40);
    doc.fontSize(13).font('Helvetica-Bold').fillColor(COLORS.red);
    doc.text('INFRACTIONS (' + infractions.length + ')', 50, doc.y);
    doc.moveDown(0.3);
    
    infractions.forEach(function(inf, idx) {
      checkPageBreak(doc, 60);
      
      var infY = doc.y;
      
      // Numero + regle
      doc.fontSize(10).font('Helvetica-Bold').fillColor(COLORS.primary);
      doc.text((idx + 1) + '. ' + (inf.regle || 'Infraction'), 60, infY, { width: pageWidth - 120 });
      
      var titleBottom = doc.y;
      // Classe
      var classe = inf.classe || '';
      if (classe) {
        doc.fontSize(8).font('Helvetica').fillColor(COLORS.red);
        doc.text(classe, 60 + pageWidth - 120, infY, { width: 100, align: 'right' });
      }
      
      // Details
      var detailY = Math.max(titleBottom, doc.y) + 2;
      doc.fontSize(9).font('Helvetica').fillColor(COLORS.gray);
      
      if (inf.message || inf.description) {
        doc.text(inf.message || inf.description, 70, detailY, { width: pageWidth - 40 });
        detailY = doc.y + 1;
      }
      
      var infoLine = [];
      if (inf.limite) infoLine.push('Limite : ' + inf.limite);
      if (inf.constate) infoLine.push('Constate : ' + inf.constate);
      if (inf.depassement) infoLine.push('Depassement : ' + inf.depassement);
      if (inf.date) infoLine.push('Date : ' + inf.date);
      
      if (infoLine.length > 0) {
        doc.fontSize(8).font('Helvetica').fillColor(COLORS.lightGray);
        doc.text(infoLine.join(' | '), 70, detailY, { width: pageWidth - 40 });
      }
      
      // Amende
      if (inf.amende_forfaitaire) {
        doc.fontSize(8).font('Helvetica-Bold').fillColor(COLORS.red);
        doc.text('Amende forfaitaire : ' + inf.amende_forfaitaire + ' EUR', 70, doc.y + 1);
      }
      
      // Reference legale
      if (inf.ref_legale) {
        doc.fontSize(8).font('Helvetica-Oblique').fillColor(COLORS.lightGray);
        doc.text('Ref: ' + inf.ref_legale, 70, doc.y + 1);
      }
      
      doc.moveDown(0.4);
    });
    
    drawHorizontalLine(doc, doc.y, pageWidth);
    doc.moveDown(0.5);
  }
  
  // ========================================
  // AVERTISSEMENTS
  // ========================================
  if (avertissements.length > 0) {
    checkPageBreak(doc, 40);
    doc.fontSize(13).font('Helvetica-Bold').fillColor(COLORS.orange);
    doc.text('AVERTISSEMENTS (' + avertissements.length + ')', 50, doc.y);
    doc.moveDown(0.3);
    
    avertissements.forEach(function(av, idx) {
      checkPageBreak(doc, 35);
      
      doc.fontSize(9).font('Helvetica-Bold').fillColor(COLORS.primary);
      doc.text((idx + 1) + '. ' + (av.regle || 'Avertissement'), 60, doc.y, { width: pageWidth - 20 });
      
      if (av.message || av.description) {
        doc.fontSize(8).font('Helvetica').fillColor(COLORS.gray);
        doc.text(av.message || av.description, 70, doc.y + 1, { width: pageWidth - 40 });
      }
      
      doc.moveDown(0.3);
    });
    
    drawHorizontalLine(doc, doc.y, pageWidth);
    doc.moveDown(0.5);
  }
  
  // ========================================
  // DETAIL PAR JOUR (resume)
  // ========================================
  if (details.length > 0 && details.length <= 60) {
    checkPageBreak(doc, 40);
    doc.fontSize(13).font('Helvetica-Bold').fillColor(COLORS.primary);
    doc.text('Détail par jour', 50, doc.y);
    doc.moveDown(0.3);
    
    // En-tete tableau
    var tableY = doc.y;
    var cols = [
      { label: 'Date', width: 75, x: 50 },
      { label: 'Conduite', width: 55, x: 125 },
      { label: 'Travail', width: 50, x: 180 },
      { label: 'Pause', width: 45, x: 230 },
      { label: 'Amplitude', width: 55, x: 275 },
      { label: 'Repos', width: 45, x: 330 },
      { label: 'Infractions', width: 175, x: 375 }
    ];
    
    // Header
    doc.fontSize(8).font('Helvetica-Bold').fillColor(COLORS.primary);
    cols.forEach(function(c) {
      doc.text(c.label, c.x, tableY, { width: c.width });
    });
    
    tableY = doc.y + 3;
    drawHorizontalLine(doc, tableY, pageWidth);
    tableY += 3;
    
    // Measure and split every cell before drawing. A long label can span pages.
    function wrapCell(value, width) {
      var lines = [], line = '';
      String(value).split(/\s+/).forEach(function(word) {
        if (line && doc.widthOfString(line + ' ' + word) <= width - 5) {
          line += ' ' + word; return;
        }
        if (line) { lines.push(line); line = ''; }
        for (var ch of word) {
          if (doc.widthOfString(line + ch) > width - 5 && line) {
            lines.push(line); line = '';
          }
          line += ch;
        }
      });
      if (line.trim()) lines.push(line.trim());
      return lines.length ? lines : ['-'];
    }
    details.forEach(function(jour) {
      var hasInf = jour.infractions && jour.infractions.length > 0;
      var values = [jour.date || '-', formatDuration(jour, 'conduite'),
        formatDuration(jour, 'travail'), formatDuration(jour, 'pause'),
        formatDuration(jour, 'amplitude_estimee'), formatDuration(jour, 'repos_estime'),
        hasInf ? jour.infractions.map(function(i) { return i.regle || '?'; }).join(', ') : 'OK'];
      doc.fontSize(8).font('Helvetica');
      var cells = values.map(function(value, i) { return wrapCell(value, cols[i].width); });
      var lines = Math.max.apply(null, cells.map(function(cell) { return cell.length; }));
      for (var line = 0; line < lines; line++) {
        if (tableY + 12 > doc.page.height - 65) {
          doc.addPage(); tableY = 50;
          doc.fontSize(8).font('Helvetica-Bold').fillColor(COLORS.primary);
          cols.forEach(function(c) { doc.text(c.label, c.x, tableY, { width: c.width, lineBreak: false }); });
          tableY += 17;
          if (line > 0) {
            doc.font('Helvetica').fontSize(8).fillColor(COLORS.gray);
            doc.text((jour.date || '-') + ' (suite)', 50, tableY, { width: pageWidth, lineBreak: false });
            tableY += 14;
          }
          drawHorizontalLine(doc, tableY - 4, pageWidth);
        }
        doc.fontSize(8).font('Helvetica').fillColor(hasInf ? COLORS.red : COLORS.gray);
        cells.forEach(function(cell, i) {
          if (cell[line]) doc.text(cell[line], cols[i].x, tableY, { width: cols[i].width, lineBreak: false });
        });
        tableY += 12;
      }
      tableY += 5;
    });

    doc.y = tableY;
    doc.moveDown(0.5);
    drawHorizontalLine(doc, doc.y, pageWidth);
    doc.moveDown(0.5);
  }
  
  // ========================================
  // PIED DE PAGE - SOURCES
  // ========================================
  checkPageBreak(doc, 164);
  doc.fontSize(9).font('Helvetica-Bold').fillColor(COLORS.primary);
  doc.text('Références réglementaires', 50, doc.y);
  doc.moveDown(0.2);
  
  doc.fontSize(8).font('Helvetica').fillColor(COLORS.gray);
  doc.text('CE 561/2006 - Temps de conduite et repos des conducteurs', 60, doc.y);
  doc.text('  https://eur-lex.europa.eu/legal-content/FR/TXT/HTML/?uri=CELEX:32006R0561', 60, doc.y + 1);
  doc.text('UE 2024/1258 - Modification du règlement CE 561/2006 (transport occasionnel)', 60, doc.y + 3);
  doc.text('  https://eur-lex.europa.eu/legal-content/FR/TXT/?uri=CELEX:02006R0561-20240522', 60, doc.y + 1);
  doc.text('Code des transports - Art. L3312-1 (travail de nuit)', 60, doc.y + 3);
  doc.text('  https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000033021297', 60, doc.y + 1);
  
  doc.moveDown(1);
  drawHorizontalLine(doc, doc.y, pageWidth);
  doc.moveDown(0.3);
  
  doc.fontSize(8).font('Helvetica-Oblique').fillColor(COLORS.lightGray);
  doc.text('Les repos sont estimés. Rapport généré automatiquement par FIMO Check v' + APP_VERSION + '.', 50, doc.y, { align: 'center', width: pageWidth });
  doc.text('Il ne constitue pas un document officiel et ne remplace pas l\'avis d\'un expert en réglementation sociale.', 50, doc.y + 1, { align: 'center', width: pageWidth });
  doc.text('Auteur : Samir Medjaher | https://rse-rsn-calculator.onrender.com', 50, doc.y + 1, { align: 'center', width: pageWidth });
  
  var pages = doc.bufferedPageRange();
  for (var pageIndex = pages.start; pageIndex < pages.start + pages.count; pageIndex++) {
    doc.switchToPage(pageIndex);
    var bottomMargin = doc.page.margins.bottom;
    doc.page.margins.bottom = 20;
    doc.font('Helvetica').fontSize(8).fillColor(COLORS.gray);
    doc.text('FIMO Check | ' + (pageIndex + 1) + ' / ' + pages.count,
      50, doc.page.height - 35, { width: pageWidth, align: 'right', lineBreak: false });
    doc.page.margins.bottom = bottomMargin;
  }
  return doc;
}

module.exports = { genererRapportPDF: genererRapportPDF };