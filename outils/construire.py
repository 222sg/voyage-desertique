"""Assemble jeu/*.js et jeu/page.html en une seule page jouable : docs/index.html"""
import glob, os, re
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
lire = lambda p: open(os.path.join(R, p), encoding='utf-8').read()
code = '\n'.join(open(f, encoding='utf-8').read() for f in sorted(glob.glob(os.path.join(R, 'jeu', '[0-9]*.js'))))
s = lire('jeu/page.html').replace('/*CODE*/', code)
s = s.replace('https://cdn.jsdelivr.net/npm/three@0.170.0/', './three/')
s = re.sub(r'<link[^>]*fonts\.(googleapis|gstatic)\.com[^>]*>', '', s)
css = ''.join("@font-face{font-family:Overpass;font-weight:%d;src:url(fonts/overpass-latin-%d-normal.woff2) format('woff2')}" % (w, w) for w in (500, 700, 800, 900))
s = s.replace('</title>', '</title>\n<style>' + css + '</style>', 1)
s = s.replace('Le multijoueur ne marche que dans le jeu ouvert depuis Claude, en étant connecté à ton compte.', 'Le multijoueur n’est pas disponible dans cette version.')
s = s.replace("addEventListener('visibilitychange', () =>", "addEventListener('pagehide', () => { try { saveNow(); } catch { } });\naddEventListener('visibilitychange', () =>", 1)
open(os.path.join(R, 'docs', 'index.html'), 'w', encoding='utf-8').write(s)
print('docs/index.html :', len(s) // 1024, 'Ko')
