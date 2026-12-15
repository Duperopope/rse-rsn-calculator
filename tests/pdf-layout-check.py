"""Inspect synthetic reports created by pdf-layout.js. Requires PyMuPDF.
Usage: python tests/pdf-layout-check.py /path/to/generated/reports
"""
import sys
from pathlib import Path
import fitz
root = Path(sys.argv[1])
for name in ('journee', 'charge'):
    with fitz.open(root / (name + '.pdf')) as doc:
        text = '\n'.join(page.get_text() for page in doc)
        assert 'Conduite totale' in text if name == 'journee' else 'JOUR-60' in text
        if name == 'journee':
            assert '45 min' in text and '8 h' in text and '0,8 h' not in text
            assert 'MARCHANDISES' in text and 'Pays : BE' in text and 'Aucune infraction détectée' in text
        if name == 'charge':
            assert 'Infractions détectées' in text and 'TEST-AVERTISSEMENT' in text
            assert 'TEST-FIN-TITRE.' in text
            assert '(suite)' in text
            for i in range(60):
                assert 'OBSERVATION-' + str(i) in text
        for i, page in enumerate(doc):
            assert f'{i+1} / {len(doc)}' in page.get_text()
            for block in page.get_text('blocks'):
                assert block[0] >= 45 and block[2] < 560 and block[3] < 825, (i, block)
        print(name, len(doc), 'pages, contenu et limites vérifiés')
