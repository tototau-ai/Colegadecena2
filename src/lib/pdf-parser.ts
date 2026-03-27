import * as pdfjs from 'pdfjs-dist';
import { ScriptLine, LineType } from '../types';

// Initialize worker with stable v3 CDN
if (typeof window !== 'undefined') {
  pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js`;
}

export async function parsePDF(buf: ArrayBuffer): Promise<ScriptLine[]> {
  try {
    const loadingTask = pdfjs.getDocument({ 
      data: new Uint8Array(buf),
      cMapUrl: `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/cmaps/`,
      cMapPacked: true,
    });
    
    const pdf = await loadingTask.promise;
    const result: ScriptLine[] = [];
    let currentCharacter = '';

    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      
      const linesMap: Record<number, any[]> = {};
      content.items.forEach((item: any) => {
        if (!item.str || !item.str.trim()) return;
        const y = Math.round(item.transform[5] / 4) * 4;
        if (!linesMap[y]) linesMap[y] = [];
        linesMap[y].push(item);
      });

      const sortedY = Object.keys(linesMap).map(Number).sort((a, b) => b - a);

      sortedY.forEach(y => {
        const items = linesMap[y].sort((a, b) => a.transform[4] - b.transform[4]);
        const text = items.map(it => it.str).join(' ').trim();
        const x = items[0].transform[4];

        if (text.length < 1) return;

        let tipo: LineType = 'action';
        let narrador: string | undefined = undefined;

        const isUpper = text === text.toUpperCase() && /[A-Z]/.test(text);
        const isCentered = x > 100 && x < 400;
        const isScene = /^(INT\.|EXT\.|INT\/EXT\.|I\/E\.|EST\.|CENA|SEQUÊNCIA|SCENE|LOCAL:)/i.test(text);
        const isTransition = /^(FADE|CUT|DISSOLVE|CORTE|SUBIDA|DESCIDA|FIM|THE END|FECHA)/i.test(text) || (x > 400 && isUpper);

        if (isScene) {
          tipo = 'scene';
          currentCharacter = '';
        } else if (isTransition) {
          tipo = 'transition';
          currentCharacter = '';
        } else if (isCentered && isUpper && !text.includes(':') && text.length < 50 && !text.startsWith('(')) {
          tipo = 'character';
          currentCharacter = text.replace(/\(.*?\)/g, '').trim();
        } else if (currentCharacter && x > 60 && x < 440) {
          tipo = 'dialogue';
          narrador = currentCharacter;
        } else if (text.startsWith('(') || (currentCharacter && text.includes('(') && text.length < 80)) {
          tipo = 'direction';
          narrador = currentCharacter;
        }

        result.push({ texto: text, tipo, narrador });
      });
    }

    if (result.length === 0) throw new Error('PDF sem texto extraível.');
    return result;
  } catch (err) {
    console.error('Erro no parsePDF:', err);
    throw err;
  }
}
