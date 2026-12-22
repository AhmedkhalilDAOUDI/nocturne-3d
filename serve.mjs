import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { extname } from 'node:path';

const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mp3': 'audio/mpeg',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.bin': 'application/octet-stream'
};
const publicFiles = new Set(['index.html','illustrated.html','nocturne.css','roulette.css','piano.css','stage.css']);
for (const dir of ['art','audio','models','src','src/3d']) {
  for (const file of await readdir(new URL(dir+'/',import.meta.url),{withFileTypes:true})) {
    if (file.isFile() && types[extname(file.name)]) publicFiles.add(dir+'/'+file.name);
  }
}
const server=createServer(async(req,res)=>{
  const path=req.url.slice(1).split('?')[0] || 'index.html';
  if(!publicFiles.has(path)||!['GET','HEAD'].includes(req.method)){
    res.writeHead(404).end(); return;
  }
  try {
    const file=await readFile(new URL(path,import.meta.url));
    const headers={'Content-Type':types[extname(path)],'Accept-Ranges':'bytes','Cache-Control':'no-cache'};
    const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
    const start=range?Number(range[1]):0;
    const end=Math.min(file.length-1,range?.[2]?Number(range[2]):file.length-1);
    if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+file.length}).end();return;}
    if(range)headers['Content-Range']='bytes '+start+'-'+end+'/'+file.length;
    headers['Content-Length']=end-start+1;
    res.writeHead(range?206:200,headers).end(req.method==='HEAD'?undefined:file.subarray(start,end+1));
  } catch {res.writeHead(404).end();}
});
server.listen(Number(process.env.PORT || 8086),'127.0.0.1',()=>{
  console.log('Nocturne is playing at http://127.0.0.1:'+server.address().port+'/');
});
