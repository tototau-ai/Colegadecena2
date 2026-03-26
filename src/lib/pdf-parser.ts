import * as pdfjs from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';
import { ScriptLine, LineType } from '../types';

// Initialize worker
if (typeof window !== 'undefined') {
  try {
    // Try local worker first, fallback to CDN
    pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker || `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.mjs`;
  } catch (e) {
    console.warn('Failed to set local PDF worker, falling back to CDN', e);
    pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/pdf.worker.min.mjs`;
  }
}

export async function parsePDF(buf: ArrayBuffer): Promise<ScriptLine[]> {
  try {
    const loadingTask = pdfjs.getDocument({ 
      data: new Uint8Array(buf),
      useSystemFonts: true,
      isEvalSupported: false
    });
    
    const pdf = await loadingTask.promise;
    const allLines: any[] = [];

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
      
      // Sort page lines by Y descending
      pageLines.sort((a, b) => b.y - a.y);
      allLines.push(...pageLines);
    }

    // Heuristics for script parsing
    const result: ScriptLine[] = [];
    let currentCharacter = '';

    allLines.forEach((line) => {
      const t = line.texto;
      const x = line.x;
      
      if (t.length < 2) return;
      if (/^\d+\.?$/.test(t)) return; // Skip page numbers

      let tipo: LineType = 'action';
      let narrador: string | undefined = undefined;

      // Character detection: Usually centered and uppercase
      const isUpper = t === t.toUpperCase();
      const isCentered = x > 150 && x < 350;
      const isScene = /^(INT\.|EXT\.|INT\/EXT\.|I\/E\.)/.test(t);
      const isTransition = /^(FADE|CUT|DISSOLVE|CORTE|IRIS)/.test(t) || (x > 400 && isUpper);

      if (isScene) {
        tipo = 'scene';
        currentCharacter = '';
      } else if (isTransition) {
        tipo = 'transition';
        currentCharacter = '';
      } else if (isCentered && isUpper && !t.includes(':') && t.length < 40) {
        tipo = 'character';
        currentCharacter = t;
      } else if (currentCharacter && x > 100 && x < 400) {
        tipo = 'dialogue';
        narrador = currentCharacter;
      } else if (t.startsWith('(') && t.endsWith(')')) {
        tipo = 'direction';
        narrador = currentCharacter;
      }

      result.push({ texto: t, tipo, narrador });
    });

    return result;
  } catch (err) {
    console.error('Error parsing PDF:', err);
    throw err;
  }
}
