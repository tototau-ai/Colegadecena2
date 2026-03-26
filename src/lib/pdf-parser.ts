import * as pdfjs from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';
import { ScriptLine } from '../types';

// Set worker path
pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker;

export async function parsePDF(buf: ArrayBuffer): Promise<ScriptLine[]> {
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise;
  const pages: any[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    
    const groups: Record<number, { y: number; xMin: number; tokens: any[] }> = {};
    
    content.items.forEach((item: any) => {
      if (!item.str || !item.str.trim()) return;
      const y = Math.round(item.transform[5]);
      const x = Math.round(item.transform[4]);
      
      if (!groups[y]) {
        groups[y] = { y, xMin: 999, tokens: [] };
      }
      if (x < groups[y].xMin) groups[y].xMin = x;
      groups[y].tokens.push({ x, w: item.width || 0, str: item.str });
    });

    const pageLines = Object.values(groups).map((g) => {
      g.tokens.sort((a, b) => a.x - b.x);
      let texto = '';
      g.tokens.forEach((tk, i) => {
        if (i === 0) {
          texto = tk.str;
        } else {
          const gap = tk.x - (g.tokens[i - 1].x + (g.tokens[i - 1].w || g.tokens[i - 1].str.length * 5.5));
          texto += (gap > 3 ? ' ' : '') + tk.str;
        }
      });
      return { y: g.y, x: g.xMin, texto: texto.replace(/  +/g, ' ').trim() };
    });
    
    pages.push(pageLines);
  }

  let todas: any[] = [];
  pages.forEach((p) => { todas = todas.concat(p); });
  todas.sort((a, b) => b.y - a.y);

  // Filter out page numbers and noise
  todas = todas.filter((l) => {
    const t = l.texto;
    if (!t || t.length < 2) return false;
    if (/^\d+\.?$/.test(t)) return false;
    if (/\.\s*\d+\s*$/.test(t) && t.length < 40 && /^[A-Z]/.test(t)) return false;
    return true;
  });

  const xs = todas.map((l) => l.x).filter((x) => x > 5).sort((a, b) => a - b);
  const mb = xs[Math.floor(xs.length * 0.1)] || 0;
  const inds = todas.map((l) => Math.max(0, l.x - mb)).sort((a, b) => a - b);
  const med = inds[Math.floor(inds.length / 2)] || 0;

  const blocos: ScriptLine[] = [];
  let ba: ScriptLine | null = null;
  let ta: ScriptLine['tipo'] | null = null;

  todas.forEach((linha) => {
    const t = linha.texto;
    const ind = Math.max(0, linha.x - mb);
    
    const isScene = /^(INT\.|EXT\.|INT\/EXT\.|I\/E\.)/.test(t);
    const isDir = /^\(/.test(t) && /\)$/.test(t);
    const sp = t.replace(/\(.*?\)/g, '').trim();
    
    const isChar = !isScene && !isDir && sp === sp.toUpperCase() && 
                   /^[A-ZÁÉÍÓÚÀÂÊÎÔÛÃÕÇ]/.test(sp) && 
                   sp.length >= 2 && sp.length <= 42 && 
                   sp.split(' ').length <= 5 && 
                   !/[.!?,]$/.test(sp) && 
                   !/^(FADE|CUT|DISSOLVE|CORTE|IRIS|MORE|CONT)/.test(sp);
    
    const isDial = !isScene && !isDir && !isChar && ind > med * 0.25 && 
                   (ta === 'character' || ta === 'dialogue' || ta === 'direction');
    
    const tipo: ScriptLine['tipo'] = isScene ? 'scene' : isDir ? 'direction' : isChar ? 'character' : isDial ? 'dialogue' : 'action';

    if (ba && tipo === ba.tipo && (tipo === 'dialogue' || tipo === 'action') && !isScene) {
      ba.texto += ' ' + t;
    } else {
      if (ba) blocos.push(ba);
      ba = { texto: t, tipo };
    }
    ta = tipo;
  });

  if (ba) blocos.push(ba);
  return blocos;
}
