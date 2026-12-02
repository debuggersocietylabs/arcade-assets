"""Curated Poly Haven acquisition. Downloads are parsed as data; no downloaded code is executed.
Uses the documented public API with an identifying User-Agent. 3 bounded workers, cache receipts,
MD5 verification, safe relative paths, 100 MB source cap, and temporary-source cleanup.
Run from tools: python expand-polyhaven.py [model|texture|hdri|all]
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor,as_completed
import urllib.request,urllib.parse,json,hashlib,time,subprocess,shutil,sys,threading
ROOT=Path(__file__).resolve().parent.parent
WORK=ROOT/'tools'/'.cache'/'expansion-sources';WORK.mkdir(parents=True,exist_ok=True)
MANIFEST=json.loads((ROOT/'tools/expansion-manifest.json').read_text())
CAT=json.loads((ROOT/'catalog.json').read_text())['assets'];EXISTING={a['source'] for a in CAT}
UA='debuggersocietylabs-arcade-assets/1.0 (+https://github.com/debuggersocietylabs/arcade-assets)'
RECEIPTS=ROOT/'tools/expansion-receipts.json'; receipts=json.loads(RECEIPTS.read_text()) if RECEIPTS.exists() else {}
lock=threading.Lock()
def fetch(url,md5=None):
 if not url.startswith(('https://api.polyhaven.com/','https://dl.polyhaven.org/','https://dl.polyhaven.com/')):raise ValueError('unexpected source host')
 for attempt in range(4):
  try:
   with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':UA}),timeout=60) as r:data=r.read(104857601)
   if len(data)>104857600:raise ValueError('source file too large')
   if md5 and hashlib.md5(data).hexdigest()!=md5:raise ValueError('source checksum mismatch')
   return data
  except Exception:
   if attempt==3:raise
   time.sleep(1+attempt*2)
def api(endpoint):return json.loads(fetch('https://api.polyhaven.com/'+endpoint))
def safe_path(base,rel):
 p=Path(rel)
 if p.is_absolute() or '..' in p.parts or urllib.parse.urlsplit(rel).scheme:raise ValueError('unsafe source path')
 return base/p
def process(task):
 kind,id,group=task
 if 'https://polyhaven.com/a/'+id in EXISTING:return 'EXISTS '+id
 directory=WORK/(kind+'-'+id);directory.mkdir(parents=True,exist_ok=True)
 try:
  info=api('info/'+id);files=api('files/'+id);(directory/'info.json').write_text(json.dumps(info)); downloads=[]
  def save(rel,spec):
   dest=safe_path(directory,rel);dest.parent.mkdir(parents=True,exist_ok=True);data=fetch(spec['url'],spec.get('md5'));dest.write_bytes(data);downloads.append({'url':spec['url'],'md5':hashlib.md5(data).hexdigest(),'bytes':len(data)})
  if kind=='model':
   spec=files['gltf']['1k']['gltf'];total=spec.get('size',0)+sum(v.get('size',0) for v in spec['include'].values())
   if total>100*1048576:raise ValueError('source bundle exceeds 100 MB; curate a smaller replacement')
   save('model.gltf',spec)
   for rel,s in spec['include'].items():save(rel,s)
   gltf=json.loads((directory/'model.gltf').read_text())
   for item in gltf.get('buffers',[])+gltf.get('images',[]):
    uri=item.get('uri','')
    if uri and not uri.startswith('data:'):
     if not safe_path(directory,uri).is_file():raise ValueError('unlisted glTF dependency')
  elif kind=='texture':
   maps={}
   for src,dest in [('Diffuse','color'),('nor_gl','normal'),('Rough','roughness'),('AO','ao'),('Metal','metalness')]:
    variants=files.get(src,{}).get('1k',{});spec=variants.get('jpg') or variants.get('png')
    if spec:
     name=dest+'.'+('jpg' if 'jpg' in variants else 'png');save(name,spec);maps[dest]=name
   (directory/'maps.json').write_text(json.dumps(maps))
  else:save('sky.hdr',files['hdri']['1k']['hdr'])
  result=subprocess.run(['node','expand-polyhaven.mjs',str(directory),id,group,kind],cwd=ROOT/'tools',capture_output=True,text=True,timeout=180)
  if result.returncode:raise RuntimeError(result.stderr[-700:])
  with lock:
   receipts[kind+'/'+id]={'source':'https://polyhaven.com/a/'+id,'license':'CC0-1.0','licenseSource':'https://polyhaven.com/license','checked':'2026-12-02','group':group,'downloads':downloads}
   RECEIPTS.write_text(json.dumps(receipts,indent=1)+'\n')
  return result.stdout.strip().splitlines()[-1]
 finally:shutil.rmtree(directory,ignore_errors=True)
mode=sys.argv[1] if len(sys.argv)>1 else 'all';tasks=[]
if mode in ['model','all']:
 for group,ids in MANIFEST['models'].items():tasks.extend(('model',id,group) for id in ids)
if mode in ['texture','all']:tasks.extend(('texture',id,'surfaces') for id in MANIFEST['textures'])
if mode in ['hdri','all']:tasks.extend(('hdri',id,'lighting') for id in MANIFEST['hdris'])
failed=[]
with ThreadPoolExecutor(max_workers=3) as pool:
 futures={pool.submit(process,t):t for t in tasks}
 for i,f in enumerate(as_completed(futures),1):
  try:print(f'{i}/{len(tasks)} {f.result()}',flush=True)
  except Exception as e:failed.append({'task':futures[f],'error':str(e)});print('FAIL',futures[f],str(e)[:400],flush=True)
(ROOT/'tools/expansion-failures.json').write_text(json.dumps(failed,indent=1)+'\n')
print('Completed',len(tasks)-len(failed),'failed',len(failed),flush=True)
