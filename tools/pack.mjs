// Make a portable copy that can be opened directly by a browser with no server.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { extname } from 'node:path';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root));
const text = path => read(path).toString('utf8');
const types = { '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream' };
let html = text('index.html');
const assets = {};
for (const folder of ['art', 'audio', 'models']) {
  for (const name of readdirSync(new URL(folder+'/',root)).sort()) {
    const type = types[extname(name)];
    if (!type) continue;
    const path = folder+'/'+name;
    const data = read(path).toString('base64');
    if (html.includes('"'+path+'"')) {
      html = html.replaceAll('"'+path+'"', '"data:'+type+';base64,'+data+'"');
    } else {
      assets[path] = [type,data];
    }
  }
}

// Give each picture and song a single URL shared across all rooms and menus.
// Blob URLs also let the audio element seek without an external HTTP server.
function embedded(files) {
  const urls = new Map();
  return path => {
    if (!urls.has(path)) {
      const [type,data] = files[path];
      const bytes = atob(data);
      const array = new Uint8Array(bytes.length);
      for (let i=0; i<bytes.length; ++i) array[i] = bytes.charCodeAt(i);
      urls.set(path,URL.createObjectURL(new Blob([array],{type})));
      delete files[path];
    }
    return urls.get(path);
  };
}

html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (_,path) =>
  '<style>\n'+text(path)+'\n</style>');
html = html.replace(/<script src="([^"]+)"><\/script>/g, (_,path) => {
  const code = path==='src/media.js'
    ? 'const mediaURL = ('+embedded.toString()+')('+JSON.stringify(assets)+');'
    : text(path);
  if (/<\/script/i.test(code)) throw new Error('Unsafe inline script in '+path);
  return '<script>\n'+code+'\n</script>';
});
if (/<(?:link|img|source|script) [^>]*?(?:href|src|srcset)="(?!data:|\$\{)/.test(html)) {
  throw new Error('A local resource was left outside the portable build.');
}
writeFileSync(new URL('Nocturne.html',root),html);
console.log('Packed Nocturne.html ('+(Buffer.byteLength(html)/1048576).toFixed(1)+' MiB)');

