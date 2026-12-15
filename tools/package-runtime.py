#!/usr/bin/env python3
"""Package the already-built public runtime without installing or building anything."""
import argparse
import json
from pathlib import Path
import re
import stat
import zipfile

ROOT = Path(__file__).resolve().parents[1]
ASSET_TYPES = {'.js', '.css', '.svg', '.png', '.jpg', '.jpeg', '.webp', '.ico', '.woff', '.woff2', '.ttf', '.otf', '.avif'}
PUBLIC_TOP = {'index.html', 'favicon.svg', 'icon-192.svg', 'icon-512.svg', 'manifest.json', 'sw.js', 'route.webp', 'manrope.woff2', 'manrope-OFL.txt'}
GUIDE = '''FIMO Check — démarrage local

Installez Node.js 22 avec npm. Extrayez entièrement cette archive dans un nouveau dossier.
Ouvrez un terminal dans le dossier contenant package.json puis exécutez les commandes suivantes.

npm ci --omit=dev
npm start

Ouvrez http://127.0.0.1:3001 dans votre navigateur.
La première commande télécharge les dépendances depuis le registre npm et nécessite Internet.
Le client est déjà compilé. Aucun build n'est nécessaire.
Arrêtez le serveur avec Ctrl+C dans le terminal.
Consultez README.md et LICENSE pour les fonctionnalités, limites et conditions de redistribution.
'''

def regular(path):
    relative = path.relative_to(ROOT)
    for component in (path, *path.parents):
        if component == ROOT:
            break
        if component.is_symlink():
            raise ValueError(f'Symbolic link refused: {relative}')
    if not stat.S_ISREG(path.stat().st_mode):
        raise ValueError(f'Ordinary file required: {relative}')
    return path

def package(destination):
    version = json.loads(regular(ROOT/'package.json').read_text(encoding='utf-8'))['version']
    if not re.fullmatch(r'\d+\.\d+\.\d+(?:-[A-Za-z0-9.-]+)?', version):
        raise ValueError('Invalid package version')
    paths = [regular(ROOT/name) for name in ('server.js', 'pdf-generator.js', 'fix-engine.js', 'package.json', 'package-lock.json', 'LICENSE', 'README.md')]
    paths.extend(regular(path) for path in sorted((ROOT/'server').glob('*.js')))
    dist = ROOT/'client'/'dist'
    regular(dist/'index.html')
    for path in sorted(dist.rglob('*')):
        relative = path.relative_to(dist)
        if path.is_symlink():
            raise ValueError(f'Symbolic link refused: client/dist/{relative}')
        if any(part.startswith('.') for part in relative.parts):
            continue
        if path.is_dir():
            continue
        if (len(relative.parts) == 1 and relative.name in PUBLIC_TOP) or (relative.parts[0] == 'assets' and path.suffix.lower() in ASSET_TYPES):
            paths.append(regular(path))
    destination = Path(destination).absolute()
    if any(path.is_symlink() for path in (destination, *destination.parents)):
        raise ValueError('Output directory cannot contain symbolic links')
    destination.mkdir(parents=True, exist_ok=True)
    archive = destination/f'FIMO-Check-{version}.zip'
    # Exclusive creation preserves any existing release with this filename.
    with archive.open('xb') as stream:
        try:
            with zipfile.ZipFile(stream, 'w', compression=zipfile.ZIP_DEFLATED) as zipped:
                for path in paths:
                    zipped.write(path, path.relative_to(ROOT).as_posix())
                zipped.writestr('DEMARRAGE.txt', GUIDE)
        except Exception:
            stream.close()
            archive.unlink()
            raise
    with zipfile.ZipFile(archive) as zipped:
        if zipped.testzip() is not None:
            raise ValueError('Archive integrity check failed')
    return archive

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('destination', type=Path)
    print(package(parser.parse_args().destination))
