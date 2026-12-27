"""Bundle the project into ONE self-contained file: python3 build.py  ->  dist/RUTA-v4.html
Local <link>/<script> files are inlined in order. CDN links (MapLibre) stay as they are."""
import re, os
here = os.path.dirname(os.path.abspath(__file__))
html = open(os.path.join(here, "index.html"), encoding="utf-8").read()
rd = lambda p: open(os.path.join(here, p), encoding="utf-8").read()
css = "".join(rd(p) for p in re.findall(r'<link rel="stylesheet" href="(src/[^"]+)">', html))
js = "\n".join(re.sub(r'^"use strict";\n', "", rd(p)) for p in re.findall(r'<script src="(src/[^"]+)"></script>', html))
html = re.sub(r'<link rel="stylesheet" href="src/[^"]+">\n', "", html)
html = re.sub(r'<script src="src/[^"]+"></script>\n', "", html)
html = html.replace("</head>", "<style>\n" + css + "</style>\n</head>", 1)
html = html.replace("</body>", '<script>\n"use strict";\n' + js + "</script>\n</body>", 1)
os.makedirs(os.path.join(here, "dist"), exist_ok=True)
out = os.path.join(here, "dist", "RUTA-v4.html")
open(out, "w", encoding="utf-8").write(html)
print("built", out, len(html), "bytes")
