import fs from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { receive, isStableTag } from './receive.mjs';
import { renderDocs } from './render.mjs';

const sha = value => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);
const digest = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const hash = data => createHash('sha256').update(data).digest('hex');
const equalPair = (a,b) => ['digest','siteSha','sourceSha','channel'].every(k=>a[k] === b[k]);
function requireThat(ok,reason) {
  if (!ok) throw new Error(reason);
}

// Inputs come from the authenticated receiver, never from the public manifest.
export function promote(candidate,current,mode) {
  requireThat(['preview','promote','rollback'].includes(mode), 'invalid mode');
  requireThat(candidate.verified === true && candidate.withdrawn === false &&
    sha(candidate.siteSha) && sha(candidate.sourceSha) && digest(candidate.digest) &&
    Number.isSafeInteger(candidate.sequence) && candidate.sequence > 0,'invalid release');
  if (mode === 'rollback') {
    requireThat(candidate.authorized === true,'unauthorized rollback');
    requireThat(current?.history?.some(pair=>equalPair(candidate,pair)), 'pair missing from history');
  }
  if (current) {
    requireThat(!current.withdrawals?.includes(candidate.digest),'withdrawn release');
    if (candidate.sequence === current.sequence && equalPair(candidate,current)) return current;
    requireThat(candidate.sequence > current.sequence,'stale release');
  }
  return candidate;
}

export function checkDispatch(input,pin,sender,siteSha) {
  const publisher = 'daysidestation/dayside-station';
  requireThat(sender && sender === pin.sender && siteSha === pin.siteSha &&
    input.publisher === publisher && input.workflow === publisher+'/.github/workflows/docs-artifact.yml@refs/heads/main' &&
    digest(input.archiveSha) && [input.artifactId,input.runId].every(id=>typeof id==='string' && /^[1-9][0-9]*$/.test(id)) &&
    ['publisher','workflow','sourceSha','digest','archiveSha','artifactId','runId'].every(key=>input[key]===pin[key]),
    'untrusted dispatch');
  return promote({sequence:pin.sequence,siteSha,sourceSha:pin.sourceSha,digest:pin.digest,
    withdrawn:pin.withdrawn,verified:true},null,'preview');
}

function validatePilot({guides,operations,examples}) {
  const required = {
    'guide.inspect-tags':['nfc.household~read'],
    'guide.assign-tag':['nfc.household~map','nfc.household~read']
  };
  requireThat(guides.length === 2 && Object.entries(required).every(([id,ids])=>{
    const guide = guides.find(g=>g.id===id);
    return guide?.operations.length === ids.length && ids.every(key=>guide.operations.includes(key));
  }) && operations.length === 2,'incomplete pilot guides');
  for (const {id} of operations) {
    const expected = id.endsWith('~map')
      ? [['request','map'],['200','mapped'],['409']]
      : [['request','read'],['request','detail'],['200','list'],['200','detail']];
    expected.push(['401'],['403']);
    requireThat(expected.every(([location,name])=>examples.some(e=>
      e.id===id && e.location===location && (!name || e.name===name))),'missing pilot example');
  }
}

export function validatePreview(dir,{manifest,payload}) {
  validatePilot(payload);
  const paths = fs.readdirSync(dir,{recursive:true}).filter(p=>fs.statSync(join(dir,p)).isFile());
  const read = path=>fs.readFileSync(join(dir,path),'utf8');
  const search = JSON.parse(read('search.json'));
  const exists = url=>paths.includes(url.slice(6)+(url.endsWith('/')?'index.html':''));
  requireThat(search.every(row=>row.href.startsWith('/docs/') && exists(row.href)) &&
    [...payload.guides,...payload.operations].every(({id})=>search.some(row=>row.id===id)),'broken search');
  for (const path of paths) {
    if (path.startsWith('downloads/') && path.endsWith('.json')) {
      requireThat(hash(read(path)) === manifest.files[path.slice(10)],'download mismatch');
    }
    if (!path.endsWith('.html')) continue;
    const html = read(path);
    requireThat([manifest.sourceSha,manifest.docsSha,manifest.buildUtc,'v0 · Beta · Subject to change',
      'Partial coverage · No compatibility guarantee'].every(text=>html.includes(text)),'missing revision or warning');
    for (const [,url] of html.matchAll(/(?:href|src)="(\/docs\/[^"#]*)/g)) requireThat(exists(url),'broken link '+url);
  }
  return Object.fromEntries(paths.map(path=>[path,hash(fs.readFileSync(join(dir,path)))]));
}

// Disposable local rehearsal. Only current/public is served. Objects and
// snapshots, including withdrawn history, stay outside the document root.
function state(root) {
  const file = join(root,'current/state.json');
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file,'utf8')) : null;
}
const objectPath = (root,pair)=>join(root,'objects',pair.digest,pair.siteSha);

function assemble(root,release,dir) {
  const routes = Object.entries(release.routes);
  const versions = routes.map(([name])=>name).filter(name=>name && name!=='next');
  for (const [name,pair] of routes) {
    const base = objectPath(root,pair);
    const prefix = '/docs/'+(name ? name+'/' : '');
    for (const [file,checksum] of Object.entries(pair.checksums)) {
      let bytes = fs.readFileSync(join(base,file));
      requireThat(hash(bytes)===checksum,'corrupt rendered object');
      if (file.endsWith('.html')) {
        bytes = bytes.toString().replaceAll('href="/docs/','href="'+prefix).replaceAll('src="/docs/','src="'+prefix);
        if (name === 'next') bytes = bytes.replace('<article id="content">','<article id="content"><strong>Next preview</strong>');
        else if (name) {
          const links = versions.map(v=>'<a href="/docs/'+v+'/">'+v+'</a>').join(' · ');
          bytes = bytes.replace('<article id="content">','<article id="content"><div aria-label="Documentation versions">'+links+'</div>');
        }
      } else if (file === 'search.json') {
        bytes = JSON.stringify(JSON.parse(bytes).map(row=>({...row,href:prefix+row.href.slice(6)})));
      }
      const path = join(dir,'public/docs',name,file);
      fs.mkdirSync(join(path,'..'),{recursive:true});
      fs.writeFileSync(path,bytes);
    }
  }
}

function swap(root,expected,next) {
  const snapshot = fs.mkdtempSync(join(root,'snapshot-'));
  const lock = join(root,'lock');
  try {
    assemble(root,next,snapshot);
    fs.writeFileSync(join(snapshot,'state.json'),JSON.stringify(next));
    fs.mkdirSync(lock);
    try {
      requireThat(state(root)?.sequence === expected?.sequence,'stale pointer');
      fs.symlinkSync(snapshot,join(lock,'pending'));
      fs.renameSync(join(lock,'pending'),join(root,'current'));
    } finally {
      fs.rmSync(lock,{recursive:true});
    }
  } catch (error) {
    fs.rmSync(snapshot,{recursive:true});
    throw error;
  }
}

export async function deliver(root,candidate,{bundle,trust,mode='promote',authorized=false,notify=()=>{}}) {
  const current = state(root);
  let temp;
  try {
    const channel = candidate.channel ?? '';
    const pair = {sequence:candidate.sequence,digest:candidate.digest,sourceSha:candidate.sourceSha,
      siteSha:candidate.siteSha,verified:candidate.verified,withdrawn:candidate.withdrawn,channel};
    const selected = promote({...pair,authorized},current,mode);
    if (selected === current) return current;
    const prior = current?.history.find(item=>equalPair(item,pair));
    if (mode === 'rollback') {
      Object.assign(pair,{checksums:prior.checksums,tag:prior.tag});
    } else {
      requireThat(bundle.digest === pair.digest && trust.sourceSha === pair.sourceSha,'release mismatch');
      const payload = receive(bundle,trust);
      const {manifest} = bundle;
      const tag = manifest.softwareTag;
      requireThat(tag ? isStableTag(tag) && [tag,'latest'].includes(channel)
        : ['', 'next'].includes(channel),'invalid release channel');
      requireThat(!tag || !current?.history.some(p=>p.tag===tag && p.sourceSha!==pair.sourceSha),'software pin changed');
      validatePilot(payload);
      temp = fs.mkdtempSync(join(root,'stage-'));
      await renderDocs({...payload,manifest},temp);
      pair.checksums = validatePreview(join(temp,'docs'),{manifest,payload});
      pair.tag = tag;
      if (mode === 'preview') return pair;
      const object = objectPath(root,pair);
      fs.mkdirSync(join(object,'..'),{recursive:true});
      try {
        fs.renameSync(join(temp,'docs'),object);
      } catch(error) {
        if (!['ENOTEMPTY','EEXIST'].includes(error.code)) throw error;
      }
    }
    const routes = {...current?.routes,[channel]:pair};
    if (pair.tag) {
      routes[pair.tag] = pair;
      if (routes.latest?.tag === pair.tag) routes.latest = pair;
    }
    const next = {...pair,routes,history:[...current?.history ?? [],pair],withdrawals:current?.withdrawals ?? []};
    swap(root,current,next);
    return next;
  } catch (error) {
    await notify({sequence:candidate.sequence,reason:error.message});
    throw error;
  } finally {
    if (temp) fs.rmSync(temp,{recursive:true});
  }
}

export async function withdraw(root,request,cache) {
  const current = state(root);
  requireThat(request.authorized === true && Number.isSafeInteger(request.sequence) &&
    request.sequence > current?.sequence && current.history.some(p=>p.digest===request.digest),'invalid withdrawal');
  const routes = Object.fromEntries(Object.entries(current.routes).filter(([,p])=>p.digest!==request.digest));
  swap(root,current,{sequence:request.sequence,routes,history:current.history,
    withdrawals:[...current.withdrawals,request.digest]});
  for (const key of cache.keys()) if (key.startsWith('/docs/')) cache.delete(key);
}
