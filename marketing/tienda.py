#!/usr/bin/env python3
"""Separa en archivos el resultado guardado de esta consulta (una tienda por archivo, listo para plan.json):
  select jsonb_object_agg(slug, ag_shop(slug) || jsonb_build_object('rubro', rubro)) as j from ag_businesses where active;
  python3 marketing/tienda.py resultado.txt carpeta"""
import sys, json, re, pathlib
t = pathlib.Path(sys.argv[1]).read_text(); out = pathlib.Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
try: t = json.loads(t)['result']
except Exception: pass
j = json.loads(re.search(r'\[\{"j".*\}\]', t, re.S).group(0))[0]['j']; j = json.loads(j) if isinstance(j, str) else j
for k, v in j.items(): (out / f'{k}.json').write_text(json.dumps(v)); print(k, '|', v['name'], '|', v['rubro'], '| logo', bool(v.get('logo')), '| trabajos', len(v.get('works') or []), '| dirección', bool(v.get('address')), '| servicios', [(s['name'], s['price']) for s in v['services']])
