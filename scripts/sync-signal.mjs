// Run from the repository root during Netlify builds. Never fetch remote artwork.
import {readFileSync as read, writeFileSync as write, readdirSync, lstatSync} from 'node:fs';

const data = JSON.parse(read('data/issues.json','utf8'));
let html = read('index.html','utf8');
const current = Number(html.match(/id="issue-no">Issue (\d+)/)?.[1]);
if (!current) throw Error('Missing homepage issue number');
const files = readdirSync('.');
const today = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'}).format(new Date());
const text = s => (s || '').replace(/<[^>]*>/g,' ').replace(/&(#x[\da-f]+|#\d+|amp|quot|apos|lt|gt|nbsp|middot);/gi,(_,k)=>
  k.startsWith('#') ? String.fromCodePoint(Number(k.slice(1).replace(/^x/i,'0x'))) :
  ({amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',nbsp:' ',middot:'·'})[k]).replace(/\s+/g,' ').trim();
const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const attr = (tag,key) => tag?.match(new RegExp('\\s'+key+'=(["\'])(.*?)\\1','i'))?.[2];
function validImage(b) {
  return b.length > 512 && ((b.readUInt16BE(0)===0xffd8 && b.readUInt16BE(b.length-2)===0xffd9)
    || (b.toString('ascii',1,4)==='PNG' && b.toString('ascii',b.length-8,b.length-4)==='IEND')
    || (b.toString('ascii',8,12)==='WEBP' && b.readUInt32LE(4)+8===b.length));
}
function getIssue(page, number) {
  const source = read(page,'utf8');
  if (!/<\/html>/i.test(source) || /noindex|<title>\s*\[?draft/i.test(source)) return;
  const meta = key => attr(source.match(/<meta\b[^>]*>/gi)?.find(t=>attr(t,'property')===key || attr(t,'name')===key),'content');
  const label = text(source.match(/<[^>]*class=["']kicker["'][^>]*>(.*?)<\//i)?.[1]);
  const stamp = label.match(/Issue\s*#?(\d+)\D*?([A-Za-z]+ \d{1,2}, \d{4})/i);
  const iso = source.match(/<time[^>]*datetime=["'](\d{4}-\d{2}-\d{2})/i)?.[1];
  if (stamp && Number(stamp[1])!==number) return;
  const dateObj = new Date(iso || stamp?.[2]);
  if (!Number.isFinite(+dateObj)) return;
  const date = dateObj.toISOString().slice(0,10);
  if (date > today) return;
  const og = text(meta('og:title'));
  if (!new RegExp('(?:#|Issue\\s*)'+number+'\\b','i').test(og+' '+label+' '+text(source.match(/<title>(.*?)<\/title>/i)?.[1]))) return;
  const title = og.match(/^The Signal\s*(?:Issue\s*|#)\d+\s*(?:\(FREE\))?\s*[:—–-]\s*(.+)$/i)?.[1] || text(source.match(/<h1\b[^>]*>(.*?)<\/h1>/is)?.[1]);
  if (!title || /^(?:\[?draft|preview)\b/i.test(title)) return;
  const teaser = text(meta('og:description') || meta('description'));
  const stem = page.slice(0,-5)+'-cover';
  let cover;
  for (const suffix of ['-portrait','']) {
    cover = files.find(f=>['jpg','jpeg','png','webp'].some(ext=>f===stem+suffix+'.'+ext) && lstatSync(f).isFile() && validImage(read(f)));
    if (cover) break;
  }
  if (!cover) {
    const tag = source.match(/<img\b[^>]*>/gi)?.find(t=>attr(t,'class')?.split(/\s+/).includes('cover'));
    const inline = attr(tag,'src')?.match(/^data:image\/(jpeg|png|webp);base64,([\w+/=]+)$/);
    if (!inline) return;
    const bytes = Buffer.from(inline[2],'base64');
    if (!validImage(bytes)) return;
    cover = stem+'-embedded.'+inline[1];
    write(cover,bytes);
  }
  return {number,title,date,teaser,cover,page};
}

const pages = files.filter(f=>/^signal-issue-\d+\.html$/.test(f) && lstatSync(f).isFile())
  .sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
let latest;
for (const page of pages) {
  const n = Number(page.split('-')[2].split('.')[0]);
  if (n<=21 || n<current) continue; // Preserve the approved Issue 21 portrait.
  const issue = getIssue(page,n);
  if (!issue) { console.warn('Skipping incomplete or unpublished issue:',page); continue; }
  const old = data.issues.find(i=>Number(i.number)===n);
  if (old) Object.assign(old,issue);
  else data.issues.unshift({...issue,url:data.canonicalPayhip});
  latest=issue;
}
if (latest) {
  const {number,title,date,teaser,cover,page} = latest;
  let prev = data.issues.filter(i=>i.number<number).sort((a,b)=>b.number-a.number)[0];
  // A published issue without cover art can still be the previous issue.
  const prior = pages.find(f => Number(f.split('-')[2].split('.')[0]) === number - 1);
  if (prior && (!prev || prev.number < number - 1)) {
    const source = read(prior,'utf8');
    const title = text(source.match(/<h1\b[^>]*>(.*?)<\/h1>/is)?.[1]);
    if (title && !/noindex|<title>\s*\[?draft/i.test(source) && /<\/html>/i.test(source))
      prev = {number:number - 1, page:prior, title};
  }
  const pretty = new Date(date).toLocaleDateString('en-US',{timeZone:'UTC',dateStyle:'long'});
  const label = 'Issue '+number;
  const heading = label+': '+escape(title);
  const image = 'https://dylan2045ad.github.io/dylan2045-ad/'+cover;
  function set(pattern,value) {
    if (!pattern.test(html)) throw Error('Missing homepage field '+pattern);
    html = html.replace(pattern,()=>value);
  }
  set(/<title>.*?<\/title>/,'<title>The Signal — '+heading+' | Dylan from 2045</title>');
  for (const [key,value] of Object.entries({'og:title':'The Signal — '+heading,'og:description':escape(teaser || title),'og:image':image,'twitter:image':image})) {
    const field = key.startsWith("twitter") ? "name" : "property";
    set(new RegExp('<meta\\s+'+field+'="'+key+'"\\s+content="[^"]*"\\s*/?>'),'<meta '+field+'="'+key+'" content="'+value+'" />');
  }
  set(/id="issue-no">[^<]*/,'id="issue-no">'+label);
  set(/id="issue-title">[^<]*/,'id="issue-title">'+escape(title));
  set(/id="issue-date" datetime="[^"]*">[^<]*/,'id="issue-date" datetime="'+date+'">'+pretty);
  set(/id="issue-cover"\s+src="[^"]*"\s+alt="[^"]*"/,'id="issue-cover" src="'+cover+'" alt="The Signal '+heading+'"');
  set(/id="issue-teaser">[^<]*/,'id="issue-teaser">'+escape(teaser));
  set(/id="cta-free" href="[^"]*">[^<]*/,'id="cta-free" href="'+page+'">Read '+label+' free');
  html=html.replaceAll('https://dylan2045ad.github.io/dylan2045-ad/signal-issue-'+current+'.html','https://dylan2045ad.github.io/dylan2045-ad/'+page);
  set(/id="previous-issue" href="[^"]*">[^<]*/,'id="previous-issue" href="'+escape(prev.page)+'">Issue '+prev.number+' — '+escape(prev.title));
  write('data/issues.json',JSON.stringify(data,null,2)+'\n');
  const base = 'https://dylan2045ad.github.io/dylan2045-ad/';
  const index = read('llms.txt','utf8');
  function updateIssue(source, label, issue, suffix = '') {
    const prefix = '- ' + label + ' issue: ';
    const lines = source.split('\n');
    const matches = lines.filter(line => line.startsWith(prefix));
    if (matches.length !== 1) throw Error('Expected one ' + label + ' issue in llms.txt');
    return source.replace(matches[0], () =>
      prefix + 'Issue ' + issue.number + ', ' + issue.title + suffix + ' — ' + base + issue.page);
  }
  const updated = updateIssue(index, 'Latest', latest, ' (' + pretty + ')');
  write('llms.txt', updateIssue(updated, 'Previous', prev));
  write('index.html',html);
  console.log('Featured',page,cover);
}
