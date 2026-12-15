// Standalone synthetic layout regression. Run: node tests/pdf-layout.js [output-directory]
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { finished } = require('node:stream/promises');
const { genererRapportPDF } = require('../pdf-generator');
const output = process.argv[2] || require('node:os').tmpdir() + '/fimo-pdf-layout';
fs.mkdirSync(output, { recursive: true });
async function render(name, data) {
  const doc = genererRapportPDF(data);
  const pages = doc.bufferedPageRange();
  assert(pages.count > 0);
  for (let i=0;i<pages.count;i++) {
    doc.switchToPage(i);
    assert.equal(doc.page.width, 595.28);
    assert.equal(doc.page.height, 841.89);
  }
  const file=path.join(output,name+'.pdf');
  const stream=fs.createWriteStream(file);
  doc.pipe(stream); doc.end(); await finished(stream);
  assert(fs.readFileSync(file).subarray(0,5).equals(Buffer.from('%PDF-')));
  console.log(name, pages.count, 'pages', file);
  return pages.count;
}
(async()=>{
 const day={date:'2026-01-01',conduite_h:2,travail_h:3,pause_h:1,amplitude_estimee_h:6,repos_estime_h:12,infractions:[]};
 const short=await render('journee',{score:100,type_service:'MARCHANDISES',pays:'BE',statistiques:{conduite_totale_h:0,pause_totale_min:45,pause_totale_h:0.8,moyenne_travail_total_jour_min:479.9},details_jours:[day]});
 assert.equal(short,1);
 const long=await render('charge',{score:98,details_jours:Array.from({length:60},(_,i)=>({...day,date:'JOUR-'+(i+1),infractions:[{regle:'OBSERVATION-'+i+' '+ 'Texte fictif pour vérifier le retour à la ligne et la pagination. '.repeat(i===28?180:8)}]})),infractions:[{regle:'Titre fictif suffisamment long pour se poursuivre sur plusieurs lignes dans la colonne réservée aux observations du rapport',classe:'Test',message:'Message distinct sous le titre. TEST-FIN-TITRE.'}],avertissements:[{regle:'TEST-AVERTISSEMENT',message:'Observation fictive.'}]});
 assert(long>2);
})().catch(err=>{console.error(err);process.exitCode=1;});
