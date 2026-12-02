"""Acquire and convert the allowlisted adults in bounded batches, deleting temporary source cache afterwards.
Downloaded FBX/TGA files are parsed as data, never executed. Existing library files are never rewritten.
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor,as_completed
import json,hashlib,urllib.request,urllib.parse,time,re,subprocess,threading
ROOT=Path(__file__).resolve().parent.parent;cache=ROOT/'tools/.cache';cache.mkdir(exist_ok=True)
u='https://api.github.com/repos/microsoft/Microsoft-Rocketbox/git/trees/master?recursive=1'
tree_cache=cache/hashlib.sha1(u.encode()).hexdigest()
if not tree_cache.exists():tree_cache.write_bytes(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'debuggersocietylabs-arcade-assets/1.0'}),timeout=60).read())
tree=json.loads(tree_cache.read_bytes())
selected=json.loads((ROOT/'tools/character-expansion-manifest.json').read_text())
receipt_file=ROOT/'tools/character-expansion-receipts.json'
receipts=json.loads(receipt_file.read_text()) if receipt_file.exists() else {};lock=threading.Lock()
def get(url):
 dest=cache/hashlib.sha1(url.encode()).hexdigest()
 if dest.exists():return
 for i in range(4):
  try:
   with urllib.request.urlopen(urllib.request.Request(urllib.parse.quote(url,safe=':/'),headers={'User-Agent':'debuggersocietylabs-arcade-assets/1.0'}),timeout=40) as response:b=response.read(100*1048576)
   tmp=dest.with_suffix('.part');tmp.write_bytes(b);tmp.replace(dest);return
  except Exception:
   if i==3:raise
   time.sleep(i+1)
def process(avatar):
 group,name=avatar['group'],avatar['name'];slug=name.lower().replace('_','-')
 if (ROOT/f'characters/{slug}.glb').exists() and (ROOT/f'characters/{slug}.lod.glb').exists():return 'EXISTS '+name
 all_urls=[];wanted=[]
 for entry in tree['tree']:
  p=entry['path'];parts=p.split('/')
  if len(parts)<6 or parts[2:4]!=[group,name]:continue
  if (parts[4]=='Export' and parts[5]==name+'.fbx') or (parts[4]=='Textures' and re.search(r'(?:color[^/]*|normal[^/]*)\.tga$',parts[5])):
   url='https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/'+p;all_urls.append(url)
   if parts[4]=='Export' or 'color' in parts[5] or ('normal' in parts[5] and any(x in parts[5] for x in ['body','head'])):wanted.append((url,entry['sha']))
 try:
  # One asset's source images at a time per worker keeps the disk footprint bounded.
  for url,sha in wanted:get(url)
  results=[]
  for url,sha in wanted:
   b=(cache/hashlib.sha1(url.encode()).hexdigest()).read_bytes();actual=hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
   if actual!=sha:raise ValueError('source Git blob hash mismatch for '+name)
   results.append({'url':url,'gitBlob':sha,'bytes':len(b)})
  result=subprocess.run(['node','tools/characters-expansion.mjs',name],cwd=ROOT,capture_output=True,text=True,timeout=240)
  if result.returncode:raise RuntimeError(result.stderr[-600:])
  with lock:
   receipts[name]={'group':group,'sourceRevision':tree['sha'],'license':'MIT','downloads':results}
   (ROOT/'tools/character-expansion-receipts.json').write_text(json.dumps(receipts,indent=1)+'\n')
  return 'OK '+name
 finally:
  for url in all_urls:
   dest=cache/hashlib.sha1(url.encode()).hexdigest();dest.unlink(missing_ok=True);dest.with_suffix('.part').unlink(missing_ok=True)
failed=[]
with ThreadPoolExecutor(max_workers=3) as pool:
 futures={pool.submit(process,a):a for a in selected}
 for i,f in enumerate(as_completed(futures),1):
  try:print(i,'/',len(selected),f.result(),flush=True)
  except Exception as e:failed.append({'avatar':futures[f],'error':str(e)});print('FAIL',futures[f]['name'],str(e)[:500],flush=True)
(ROOT/'tools/character-expansion-failures.json').write_text(json.dumps(failed,indent=1)+'\n')
print('Completed',len(selected)-len(failed),'failed',len(failed),flush=True)
