import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Play, Pause, SkipBack, SkipForward, RotateCcw, 
  Upload, FileText, Clipboard, Globe, Mic, 
  User, Settings, X, Check, Edit3, Trash2, 
  Plus, Undo2, CreditCard, AlertCircle, Menu, Search
} from 'lucide-react';
import { ScriptLine, Character, CastingProfile, LineType } from '../types';
import { parseFDX } from '../lib/fdx-parser';
import { parseFountain } from '../lib/fountain-parser';
import { parsePDF } from '../lib/pdf-parser';
import { parseGeneric } from '../lib/generic-parser';
import { cn } from '../lib/utils';

const PALETTE = [
  { bg: '#2a1f3d', cor: '#c4a8ff' }, { bg: '#1f2d2a', cor: '#7ec8a8' },
  { bg: '#2d1f1f', cor: '#e8a0a0' }, { bg: '#1f2535', cor: '#90b8e8' },
  { bg: '#2d2a1f', cor: '#e8d090' }, { bg: '#1f2d2d', cor: '#90d8d8' },
  { bg: '#2d1f2a', cor: '#e8a0d8' }, { bg: '#1f2820', cor: '#a0d890' },
];

const CASTING_PROFILES: CastingProfile[] = [
  { id: 'homem-adulto', label: 'Homem adulto', icon: '👨', masc: true, jovem: false, idoso: false },
  { id: 'homem-jovem', label: 'Homem jovem', icon: '👦', masc: true, jovem: true, idoso: false },
  { id: 'homem-idoso', label: 'Homem idoso', icon: '👴', masc: true, jovem: false, idoso: true },
  { id: 'mulher-adulta', label: 'Mulher adulta', icon: '👩', masc: false, jovem: false, idoso: false },
  { id: 'mulher-jovem', label: 'Mulher jovem', icon: '👧', masc: false, jovem: true, idoso: false },
  { id: 'mulher-idosa', label: 'Mulher idosa', icon: '👵', masc: false, jovem: false, idoso: true },
  { id: 'crianca', label: 'Criança', icon: '🧒', masc: null, jovem: true, idoso: false },
  { id: 'neutro', label: 'Neutro / Narrador', icon: '🎭', masc: null, jovem: false, idoso: false },
];

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

interface ScriptReaderProps {
  onBack: () => void;
}

export default function ScriptReader({ onBack }: ScriptReaderProps) {
  const [lines, setLines] = useState<ScriptLine[]>([]);
  const [characters, setCharacters] = useState<Record<string, Character>>({});
  const [currentLineIdx, setCurrentLineIdx] = useState(0);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedIdx, setSpeedIdx] = useState(1);
  const [language, setLanguage] = useState('pt-BR');
  const [readMode, setReadMode] = useState<'tudo' | 'dialogos' | 'acao'>('tudo');
  const [isActorMode, setIsActorMode] = useState(false);
  const [actorCharacter, setActorCharacter] = useState('');
  const [isWaitingForActor, setIsWaitingForActor] = useState(false);
  const [narratorVoiceId, setNarratorVoiceId] = useState<string | null>(null);
  const [narratorProfile, setNarratorProfile] = useState('neutro');
  
  const isPlayingRef = useRef(false);
  const lastStartedIdx = useRef(-1);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  
  const [elKey, setElKey] = useState('');
  const [elVoices, setElVoices] = useState<any[]>([]);
  const [elStatus, setElStatus] = useState<'off' | 'checking' | 'ok' | 'err'>('off');
  
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState('');
  const [scriptName, setScriptName] = useState('');
  const [showPaste, setShowPaste] = useState(false);
  const [pasteText, setPasteText] = useState('');
  
  // Preview State
  const [showPreview, setShowPreview] = useState(false);
  const [previewLines, setPreviewLines] = useState<ScriptLine[]>([]);
  const [previewSel, setPreviewSel] = useState(-1);
  const [previewHistory, setPreviewHistory] = useState<ScriptLine[][]>([]);

  const pushPreviewHistory = (newLines: ScriptLine[]) => {
    setPreviewHistory(prev => [...prev.slice(-19), previewLines]);
    setPreviewLines(newLines);
  };

  const undoPreview = () => {
    if (previewHistory.length === 0) return;
    const last = previewHistory[previewHistory.length - 1];
    setPreviewLines(last);
    setPreviewHistory(prev => prev.slice(0, -1));
  };
  
  // Modals
  const [showPaywall, setShowPaywall] = useState(false);
  const [showVoiceModal, setShowVoiceModal] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  
  const synth = useRef<SpeechSynthesis | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentUtterance = useRef<SpeechSynthesisUtterance | null>(null);
  const scriptViewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    synth.current = window.speechSynthesis;
    return () => {
      synth.current?.cancel();
      if (audioRef.current) audioRef.current.pause();
    };
  }, []);

  const speed = SPEEDS[speedIdx];

  useEffect(() => {
    const loadVoices = () => {
      if (synth.current) {
        synth.current.getVoices();
      }
    };
    if (window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
      loadVoices();
    }
    return () => {
      if (window.speechSynthesis) {
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, [language]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  const stopAudio = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (synth.current) {
      if (currentUtterance.current) {
        currentUtterance.current.onend = null;
        currentUtterance.current.onerror = null;
      }
      synth.current.cancel();
    }
  }, []);

  const getVoiceForCharacter = useCallback((narrador: string | null) => {
    if (!synth.current) return null;
    const voices = synth.current.getVoices();
    const langVoices = voices.filter(v => v.lang.startsWith(language.slice(0, 2)));
    const targetVoices = langVoices.length > 0 ? langVoices : voices;
    
    if (!narrador) {
      // Narrator logic
      const profile = CASTING_PROFILES.find(p => p.id === narratorProfile);
      const ehMasc = (v: SpeechSynthesisVoice) => v.name.toLowerCase().includes('male') || v.name.toLowerCase().includes('masculin');
      const ehFem = (v: SpeechSynthesisVoice) => v.name.toLowerCase().includes('female') || v.name.toLowerCase().includes('feminina');
      
      if (profile?.masc === true) return targetVoices.find(ehMasc) || targetVoices[0];
      if (profile?.masc === false) return targetVoices.find(ehFem) || targetVoices[0];
      return targetVoices[0];
    }
    
    if (!characters[narrador]) return targetVoices[0];
    
    const char = characters[narrador];
    const profile = CASTING_PROFILES.find(p => p.id === char.perfil);
    
    const ehMasc = (v: SpeechSynthesisVoice) => {
      const n = v.name.toLowerCase();
      return n.includes('male') || n.includes('masculin') || ['diego', 'carlos', 'jorge', 'daniel', 'thomas', 'fred', 'reed', 'mark', 'rodrigo', 'lucas', 'victor'].some(w => n.includes(w));
    };
    
    const ehFem = (v: SpeechSynthesisVoice) => {
      const n = v.name.toLowerCase();
      return n.includes('female') || n.includes('feminina') || ['luciana', 'francisca', 'joana', 'alice', 'anna', 'sara', 'karen', 'samantha', 'victoria', 'monica', 'paula', 'julia', 'claire', 'kate', 'marie'].some(w => n.includes(w));
    };

    const mascVoices = targetVoices.filter(ehMasc);
    const femVoices = targetVoices.filter(ehFem);
    const neutVoices = targetVoices.filter(v => !ehMasc(v) && !ehFem(v));
    
    const charIdx = Object.keys(characters).indexOf(narrador);
    
    if (!profile) return targetVoices[charIdx % targetVoices.length];
    
    if (profile.masc === true) return (mascVoices.length ? mascVoices : neutVoices.length ? neutVoices : targetVoices)[charIdx % (mascVoices.length || neutVoices.length || targetVoices.length)];
    if (profile.masc === false) return (femVoices.length ? femVoices : neutVoices.length ? neutVoices : targetVoices)[charIdx % (femVoices.length || neutVoices.length || targetVoices.length)];
    
    return (neutVoices.length ? neutVoices : targetVoices)[charIdx % (neutVoices.length || targetVoices.length)];
  }, [characters, language]);

  const speakText = useCallback((texto: string, narrador: string | null, onEnd: () => void) => {
    if (!isPlayingRef.current) return;
    stopAudio();
    
    // ElevenLabs logic
    if (elKey && elVoices.length && narrador && characters[narrador]?.elVozId) {
      const voiceId = characters[narrador].elVozId;
      fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
        method: 'POST',
        headers: { 'xi-api-key': elKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: texto,
          model_id: 'eleven_multilingual_v2',
          voice_settings: { stability: 0.5, similarity_boost: 0.75 }
        })
      })
      .then(r => { if (!r.ok) throw new Error(); return r.blob(); })
      .then(blob => {
        if (!isPlayingRef.current) return;
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onended = () => {
          URL.revokeObjectURL(url);
          onEnd();
        };
        audio.onerror = () => {
          URL.revokeObjectURL(url);
          speakWithBrowser(texto, narrador, onEnd);
        };
        audio.play();
      })
      .catch(() => speakWithBrowser(texto, narrador, onEnd));
    } else if (elKey && elVoices.length && !narrador && narratorVoiceId) {
      // Narrator ElevenLabs
      fetch(`https://api.elevenlabs.io/v1/text-to-speech/${narratorVoiceId}`, {
        method: 'POST',
        headers: { 'xi-api-key': elKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: texto,
          model_id: 'eleven_multilingual_v2'
        })
      })
      .then(r => r.blob())
      .then(blob => {
        if (!isPlayingRef.current) return;
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onended = () => {
          URL.revokeObjectURL(url);
          onEnd();
        };
        audio.play();
      })
      .catch(() => speakWithBrowser(texto, narrador, onEnd));
    } else {
      speakWithBrowser(texto, narrador, onEnd);
    }
  }, [elKey, elVoices, characters, stopAudio, language, speed, getVoiceForCharacter]);

  const speakWithBrowser = (texto: string, narrador: string | null, onEnd: () => void) => {
    if (!synth.current) return onEnd();
    
    const utt = new SpeechSynthesisUtterance(texto);
    utt.lang = language;
    utt.rate = speed;
    
    const voice = getVoiceForCharacter(narrador);
    if (voice) utt.voice = voice;
    
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      onEnd();
    };
    
    utt.onend = finish;
    utt.onerror = finish;
    
    currentUtterance.current = utt;
    synth.current.speak(utt);
  };

  const playLine = useCallback((idx: number) => {
    lastStartedIdx.current = idx;
    if (timerRef.current) clearTimeout(timerRef.current);
    
    if (!isPlayingRef.current || idx >= lines.length) {
      setIsPlaying(false);
      setIsWaitingForActor(false);
      return;
    }
    
    // Paywall check (mock)
    if (idx > 275) { // ~5 pages
      setIsPlaying(false);
      setShowPaywall(true);
      return;
    }

    setCurrentLineIdx(idx);
    const line = lines[idx];
    
    // Auto-scroll
    const el = document.getElementById(`line-${idx}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });

    if (line.tipo === 'character') {
      timerRef.current = setTimeout(() => {
        if (isPlayingRef.current) playLine(idx + 1);
      }, 100);
      return;
    }

    if (line.tipo === 'scene' || line.tipo === 'transition') {
      timerRef.current = setTimeout(() => {
        if (isPlayingRef.current) playLine(idx + 1);
      }, 300);
      return;
    }

    const shouldRead = readMode === 'tudo' || 
                      (readMode === 'dialogos' && (line.tipo === 'dialogue' || line.tipo === 'direction')) ||
                      (readMode === 'acao' && line.tipo === 'action');

    if (!shouldRead) {
      timerRef.current = setTimeout(() => {
        if (isPlayingRef.current) playLine(idx + 1);
      }, 50);
      return;
    }

    if (isActorMode && actorCharacter && line.narrador === actorCharacter && line.tipo === 'dialogue') {
      setIsWaitingForActor(true);
      return;
    }

    speakText(line.texto, line.narrador || null, () => {
      if (isPlayingRef.current) {
        lastStartedIdx.current = idx + 1;
        playLine(idx + 1);
      }
    });
  }, [lines, readMode, isActorMode, actorCharacter, speakText]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && isWaitingForActor) {
        e.preventDefault();
        setIsWaitingForActor(false);
        playLine(currentLineIdx + 1);
      } else if (e.code === 'Space' && !showPreview && !showVoiceModal && !showPaste) {
        e.preventDefault();
        setIsPlaying(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isWaitingForActor, currentLineIdx, playLine, showPreview, showVoiceModal, showPaste]);

  const previewVoice = (voiceId: string | null, profileId: string | null) => {
    if (!synth.current) return;
    synth.current.cancel();
    
    if (elKey && voiceId) {
      fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
        method: 'POST',
        headers: { 'xi-api-key': elKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: "Olá, esta é a minha voz no Colega de Cena.",
          model_id: 'eleven_multilingual_v2'
        })
      })
      .then(r => r.blob())
      .then(blob => {
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audio.play();
      });
    } else {
      const utt = new SpeechSynthesisUtterance("Olá, esta é a minha voz no Colega de Cena.");
      utt.lang = language;
      
      const voices = synth.current.getVoices();
      const langVoices = voices.filter(v => v.lang.startsWith(language.slice(0, 2)));
      const targetVoices = langVoices.length > 0 ? langVoices : voices;
      
      if (profileId) {
        const profile = CASTING_PROFILES.find(p => p.id === profileId);
        const ehMasc = (v: SpeechSynthesisVoice) => v.name.toLowerCase().includes('male') || v.name.toLowerCase().includes('masculin');
        const ehFem = (v: SpeechSynthesisVoice) => v.name.toLowerCase().includes('female') || v.name.toLowerCase().includes('feminina');
        
        if (profile?.masc === true) utt.voice = targetVoices.find(ehMasc) || targetVoices[0];
        else if (profile?.masc === false) utt.voice = targetVoices.find(ehFem) || targetVoices[0];
        else utt.voice = targetVoices[0];
      } else {
        utt.voice = targetVoices[0];
      }
      
      synth.current.speak(utt);
    }
  };

  useEffect(() => {
    if (isPlaying && !isWaitingForActor) {
      if (lastStartedIdx.current !== currentLineIdx) {
        lastStartedIdx.current = currentLineIdx;
        playLine(currentLineIdx);
      }
    } else if (!isPlaying) {
      lastStartedIdx.current = -1;
      stopAudio();
    }
  }, [isPlaying, isWaitingForActor, currentLineIdx, playLine, stopAudio]);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    const ext = file.name.split('.').pop()?.toLowerCase();
    setIsLoading(true);
    setLoadingMsg(`Lendo ${file.name}...`);
    setScriptName(file.name);

    try {
      let parsedLines: ScriptLine[] = [];
      const reader = new FileReader();

      if (ext === 'fdx') {
        reader.onload = (ev) => {
          parsedLines = parseFDX(ev.target?.result as string);
          applyLines(parsedLines, file.name, true);
        };
        reader.readAsText(file, 'UTF-8');
      } else if (ext === 'fountain' || ext === 'ftn') {
        reader.onload = (ev) => {
          parsedLines = parseFountain(ev.target?.result as string);
          applyLines(parsedLines, file.name, true);
        };
        reader.readAsText(file, 'UTF-8');
      } else if (ext === 'pdf') {
        reader.onload = async (ev) => {
          try {
            const lines = await parsePDF(ev.target?.result as ArrayBuffer);
            if (!lines || lines.length === 0) throw new Error('Nenhuma linha encontrada no PDF');
            openPreview(lines, file.name);
          } catch (err) {
            console.error('Erro ao processar PDF:', err);
            alert('Não foi possível ler este PDF. Tente converter para texto ou usar um arquivo FDX.');
            setIsLoading(false);
          }
        };
        reader.onerror = () => {
          alert('Erro ao carregar o arquivo.');
          setIsLoading(false);
        };
        reader.readAsArrayBuffer(file);
      } else {
        reader.onload = (ev) => {
          parsedLines = parseGeneric(ev.target?.result as string);
          openPreview(parsedLines, file.name);
        };
        reader.readAsText(file, 'UTF-8');
      }
    } catch (err) {
      console.error(err);
      setIsLoading(false);
    }
  };

  const applyLines = (newLines: ScriptLine[], name: string, skipPreview: boolean) => {
    if (!skipPreview) {
      openPreview(newLines, name);
      return;
    }

    const chars: Record<string, Character> = {};
    let charIdx = 0;
    let lastChar: string | null = null;

    const processedLines = newLines.map(l => {
      if (l.tipo === 'character') {
        const name = l.texto.replace(/\(.*?\)/g, '').trim();
        if (name && !chars[name]) {
          const palette = PALETTE[charIdx % PALETTE.length];
          chars[name] = {
            nome: name,
            voz: 'neutro',
            perfil: '',
            cor: palette.cor,
            bg: palette.bg,
            iniciais: name.split(' ').slice(0, 2).map(w => w[0]).join(''),
            elVozId: ''
          };
          charIdx++;
        }
        lastChar = name;
      }
      if (l.tipo === 'scene') lastChar = null;
      
      const narrador = (l.tipo === 'dialogue' || l.tipo === 'direction') ? lastChar : null;
      return { ...l, narrador };
    });

    setLines(processedLines);
    setCharacters(chars);
    setCurrentLineIdx(0);
    setIsLoading(false);
    setScriptName(name);
    setShowPaste(false);
  };

  const openPreview = (lines: ScriptLine[], name: string) => {
    setPreviewLines(lines);
    setScriptName(name);
    setShowPreview(true);
    setIsLoading(false);
  };

  const confirmPreview = () => {
    applyLines(previewLines, scriptName, true);
    setShowPreview(false);
  };

  const togglePlayState = () => {
    if (isWaitingForActor) {
      setIsWaitingForActor(false);
      setIsPlaying(true);
      playLine(currentLineIdx + 1);
    } else {
      setIsPlaying(!isPlaying);
    }
  };

  const nextLine = () => {
    setIsPlaying(false);
    setCurrentLineIdx(prev => Math.min(prev + 1, lines.length - 1));
  };

  const prevLine = () => {
    setIsPlaying(false);
    setCurrentLineIdx(prev => Math.max(prev - 1, 0));
  };

  const restart = () => {
    setIsPlaying(false);
    setCurrentLineIdx(0);
    stopAudio();
  };

  const saveELKey = async () => {
    if (!elKey) return;
    setElStatus('checking');
    try {
      const resp = await fetch('https://api.elevenlabs.io/v1/voices', {
        headers: { 'xi-api-key': elKey }
      });
      if (!resp.ok) throw new Error();
      const data = await resp.json();
      setElVoices(data.voices);
      setElStatus('ok');
    } catch {
      setElStatus('err');
    }
  };

  return (
    <div className="flex flex-col h-screen bg-[#0a0a0a] text-[#f0ece4] font-sans overflow-hidden">
      {/* Nav */}
      <header className="flex justify-between items-center px-6 py-3 border-b border-[#2a2a2a] bg-[#0a0a0a] z-50">
        <div className="flex items-center gap-3">
          <button 
            onClick={() => setIsSidebarOpen(!isSidebarOpen)} 
            className="md:hidden p-2 hover:bg-[#1e1e1e] rounded-lg text-[#e8d5a3]"
          >
            <Menu size={20} />
          </button>
          <div className="font-serif text-xl text-[#e8d5a3] cursor-pointer" onClick={() => onBack()}>
            Colega de Cena <small className="text-[0.65rem] text-[#777] font-sans ml-1">beta</small>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-[0.72rem] text-[#777] hidden sm:inline">
            {lines.length > 0 ? `${Math.ceil((275 - currentLineIdx) / 55)} páginas grátis restantes` : '5 páginas grátis restantes'}
          </span>
          <button 
            onClick={() => setShowPaywall(true)}
            className="bg-[#e8d5a3] text-[#0a0a0a] px-4 py-1.5 rounded-md text-[0.78rem] font-medium hover:bg-[#c4a87a] transition-colors"
          >
            Desbloquear completo
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden relative">
        {/* Sidebar Overlay for Mobile */}
        {isSidebarOpen && (
          <div 
            className="fixed inset-0 bg-black/60 z-40 md:hidden"
            onClick={() => setIsSidebarOpen(false)}
          />
        )}

        {/* Sidebar */}
        <aside className={cn(
          "fixed inset-y-0 left-0 w-72 border-r border-[#2a2a2a] flex flex-col shrink-0 overflow-y-auto bg-[#0a0a0a] z-50 transition-transform duration-300 md:relative md:translate-x-0 custom-scrollbar",
          isSidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}>
          {/* Upload Section */}
          <section className="p-4 border-b border-[#2a2a2a]">
            <div className="text-[0.6rem] tracking-widest uppercase text-[#777] mb-3">Carregar Roteiro</div>
            <div className="grid grid-cols-3 gap-2 mb-3">
              <button 
                onClick={() => document.getElementById('file-fdx')?.click()}
                className="flex flex-col items-center p-2 bg-[#1e1e1e] border border-[#2a2a2a] rounded-lg hover:border-[#e8d5a3] group transition-all"
              >
                <span className="text-lg mb-1 group-hover:scale-110 transition-transform">⭐</span>
                <span className="text-[0.68rem]">FDX</span>
                <span className="text-[0.55rem] text-[#5cb87a] bg-[#5cb87a]/10 px-1 rounded mt-1">Recom.</span>
                <input type="file" id="file-fdx" accept=".fdx,.fountain,.ftn" className="hidden" onChange={handleFile} />
              </button>
              <button 
                onClick={() => document.getElementById('file-pdf')?.click()}
                className="flex flex-col items-center p-2 bg-[#1e1e1e] border border-[#2a2a2a] rounded-lg hover:border-[#e8d5a3] group transition-all"
              >
                <span className="text-lg mb-1 group-hover:scale-110 transition-transform">📄</span>
                <span className="text-[0.68rem]">PDF</span>
                <span className="text-[0.55rem] text-[#e05252] bg-[#e05252]/10 px-1 rounded mt-1">Revisão</span>
                <input type="file" id="file-pdf" accept=".pdf" className="hidden" onChange={handleFile} />
              </button>
              <button 
                onClick={() => setShowPaste(!showPaste)}
                className="flex flex-col items-center p-2 bg-[#1e1e1e] border border-[#2a2a2a] rounded-lg hover:border-[#e8d5a3] group transition-all"
              >
                <span className="text-lg mb-1 group-hover:scale-110 transition-transform">📋</span>
                <span className="text-[0.68rem]">Texto</span>
                <span className="text-[0.55rem] text-[#e05252] bg-[#e05252]/10 px-1 rounded mt-1">Revisão</span>
              </button>
            </div>

            {showPaste && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="mt-2">
                <textarea 
                  className="w-full h-24 bg-[#1e1e1e] border border-[#2a2a2a] rounded-lg p-3 text-xs focus:outline-none focus:border-[#e8d5a3] resize-none"
                  placeholder="Cole o texto da cena aqui..."
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                />
                <div className="flex gap-2 mt-2">
                  <button 
                    onClick={() => applyLines(parseGeneric(pasteText), 'Texto Colado', false)}
                    className="flex-1 bg-[#e8d5a3] text-[#0a0a0a] py-2 rounded-lg text-sm font-medium hover:bg-[#c4a87a]"
                  >
                    Processar ▶
                  </button>
                  <button 
                    onClick={() => setPasteText('')}
                    className="px-3 bg-[#1e1e1e] border border-[#2a2a2a] rounded-lg text-[#777] hover:text-white"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </motion.div>
            )}

            {lines.length > 0 && (
              <div className="mt-4 p-3 bg-[#1e1e1e] rounded-lg border border-[#2a2a2a]">
                <div className="text-sm font-medium truncate mb-1">{scriptName}</div>
                <div className="text-[0.7rem] text-[#777] mb-2">
                  {lines.length} linhas · {Object.keys(characters).length} personagens
                </div>
                <button 
                  onClick={() => openPreview(lines, scriptName)}
                  className="w-full py-1.5 border border-[#2a2a2a] rounded text-[0.7rem] text-[#777] hover:text-[#e8d5a3] hover:border-[#e8d5a3] transition-colors flex items-center justify-center gap-1"
                >
                  <Edit3 className="w-3 h-3" /> Editar roteiro
                </button>
              </div>
            )}
          </section>

          {/* Settings */}
          <section className="p-4 border-b border-[#2a2a2a]">
            <div className="text-[0.6rem] tracking-widest uppercase text-[#777] mb-3">Idioma</div>
            <div className="flex gap-1">
              {['pt-BR', 'en-US', 'es-ES'].map(lang => (
                <button 
                  key={lang}
                  onClick={() => setLanguage(lang)}
                  className={cn(
                    "flex-1 py-1.5 rounded border border-[#2a2a2a] text-[0.7rem] transition-all",
                    language === lang ? "bg-[#e8d5a3] text-[#0a0a0a] border-[#e8d5a3]" : "text-[#777] hover:border-[#e8d5a3]"
                  )}
                >
                  {lang === 'pt-BR' ? '🇧🇷 PT' : lang === 'en-US' ? '🇺🇸 EN' : '🇪🇸 ES'}
                </button>
              ))}
            </div>
          </section>

          <section className="p-4 border-b border-[#2a2a2a]">
            <div className="text-[0.6rem] tracking-widest uppercase text-[#777] mb-3">Modo de Leitura</div>
            <div className="flex border border-[#2a2a2a] rounded-lg overflow-hidden">
              {(['tudo', 'dialogos', 'acao'] as const).map(mode => (
                <button 
                  key={mode}
                  onClick={() => setReadMode(mode)}
                  className={cn(
                    "flex-1 py-2 text-[0.68rem] transition-all capitalize",
                    readMode === mode ? "bg-[#1e1e1e] text-[#f0ece4]" : "text-[#777] hover:text-[#f0ece4]"
                  )}
                >
                  {mode === 'acao' ? 'Ação' : mode === 'dialogos' ? 'Diálogos' : 'Tudo'}
                </button>
              ))}
            </div>
          </section>

          {/* ElevenLabs */}
          <section className="p-4 border-b border-[#2a2a2a]">
            <div className="text-[0.6rem] tracking-widest uppercase text-[#777] mb-3 flex items-center gap-1">
              <Mic className="w-3 h-3" /> ElevenLabs
            </div>
            <div className="flex gap-2 mb-2">
              <input 
                type="password"
                className="flex-1 bg-[#1e1e1e] border border-[#2a2a2a] rounded-md px-3 py-1.5 text-xs focus:outline-none focus:border-[#e8d5a3]"
                placeholder="API Key..."
                value={elKey}
                onChange={(e) => setElKey(e.target.value)}
              />
              <button 
                onClick={saveELKey}
                className="bg-[#e8d5a3] text-[#0a0a0a] px-3 py-1.5 rounded-md text-xs font-medium"
              >
                OK
              </button>
            </div>
            <div className={cn(
              "text-[0.65rem] px-2 py-1 rounded border",
              elStatus === 'ok' ? "bg-[#5cb87a]/10 text-[#5cb87a] border-[#5cb87a]/20" :
              elStatus === 'err' ? "bg-[#e05252]/10 text-[#e05252] border-[#e05252]/20" :
              "bg-[#1e1e1e] text-[#777] border-[#2a2a2a]"
            )}>
              {elStatus === 'ok' ? `✓ Conectado — ${elVoices.length} vozes` :
               elStatus === 'err' ? 'API Key inválida' :
               elStatus === 'checking' ? 'Verificando...' :
               'Sem Key — usando voz do navegador'}
            </div>
          </section>

          {/* Actor Mode */}
          <section className="p-4 border-b border-[#2a2a2a]">
            <div className="text-[0.6rem] tracking-widest uppercase text-[#777] mb-3">🎭 Modo Ator</div>
            {lines.length === 0 ? (
              <div className="text-[0.72rem] text-[#777] text-center py-2 italic">Carregue um roteiro primeiro</div>
            ) : (
              <div className="space-y-3">
                <select 
                  className="w-full bg-[#1e1e1e] border border-[#2a2a2a] rounded-lg px-3 py-2 text-[0.78rem] focus:outline-none focus:border-[#e8d5a3]"
                  value={actorCharacter}
                  onChange={(e) => setActorCharacter(e.target.value)}
                >
                  <option value="">— Escolha seu personagem —</option>
                  {Object.keys(characters).map(name => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </select>
                <button 
                  onClick={() => {
                    if (!actorCharacter) return alert('Escolha seu personagem primeiro!');
                    setIsActorMode(!isActorMode);
                  }}
                  className={cn(
                    "w-full py-2 rounded-lg text-[0.78rem] font-medium transition-all",
                    isActorMode ? "bg-[#e05252] text-white" : "bg-[#1e1e1e] border border-[#2a2a2a] text-[#f0ece4] hover:border-[#e8d5a3] hover:text-[#e8d5a3]"
                  )}
                >
                  {isActorMode ? '🛑 Desativar modo ator' : '🎭 Ativar modo ator'}
                </button>
                {isActorMode && (
                  <p className="text-[0.66rem] text-[#777] text-center leading-relaxed">
                    Quando for sua vez, o app pausa. Clique no botão ou pressione <strong>Espaço</strong> para continuar.
                  </p>
                )}
              </div>
            )}
          </section>

          {/* Characters List */}
          <section className="p-4 flex-1">
            <div className="text-[0.6rem] tracking-widest uppercase text-[#777] mb-3">Personagens e Vozes</div>
            <div className="space-y-2">
              {/* Narrator Entry */}
              <div className="flex items-center gap-3 p-2 rounded-lg border border-transparent hover:bg-[#1e1e1e] hover:border-[#2a2a2a] transition-all">
                <div className="w-8 h-8 rounded-full bg-[#2a2a2a] flex items-center justify-center text-[0.65rem] font-bold shrink-0 text-[#777]">
                  NA
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[0.78rem] font-medium truncate">Narrador (Ações)</div>
                  <div className="text-[0.65rem] text-[#777] truncate">
                    {narratorVoiceId && elVoices.length ? `EL: ${elVoices.find((v: any) => v.voice_id === narratorVoiceId)?.name}` : 
                     `${CASTING_PROFILES.find(p => p.id === narratorProfile)?.icon} ${CASTING_PROFILES.find(p => p.id === narratorProfile)?.label}`}
                  </div>
                </div>
                <button 
                  onClick={() => setShowVoiceModal('__narrator__')}
                  className="text-[0.7rem] text-[#e8d5a3] border border-[#e8d5a3]/30 rounded-lg px-3 py-1.5 hover:bg-[#e8d5a3] hover:text-[#0a0a0a] transition-all font-medium"
                >
                  Trocar voz
                </button>
              </div>

              {Object.keys(characters).length === 0 ? (
                <div className="text-[0.72rem] text-[#777] text-center py-4">Carregue um roteiro para ver os personagens</div>
              ) : (
                Object.entries(characters).map(([name, charData]) => {
                  const char = charData as Character;
                  const isActor = isActorMode && actorCharacter === name;
                  const profile = CASTING_PROFILES.find(p => p.id === char.perfil);
                  const voiceLabel = isActor ? '🎭 modo ator' : 
                                   (char.elVozId && elVoices.length ? `EL: ${elVoices.find((v: any) => v.voice_id === char.elVozId)?.name || '—'}` :
                                   (profile ? `${profile.icon} ${profile.label}` : '— definir voz'));
                  
                  return (
                    <div key={name} className={cn(
                      "flex items-center gap-3 p-2 rounded-lg border border-transparent transition-all",
                      isActor ? "border-[#e8d5a3] bg-[#e8d5a3]/5" : "hover:bg-[#1e1e1e] hover:border-[#2a2a2a]"
                    )}>
                      <div className="w-8 h-8 rounded-full flex items-center justify-center text-[0.65rem] font-bold shrink-0" style={{ backgroundColor: char.bg, color: char.cor }}>
                        {char.iniciais}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-[0.82rem] font-medium truncate flex items-center gap-1">
                          {name}
                          {isActor && <span className="text-[0.6rem] text-[#e8d5a3] border border-[#e8d5a3] rounded px-1.5 py-0.5 ml-1">você</span>}
                        </div>
                        <div className="text-[0.7rem] text-[#777] truncate mt-0.5">{voiceLabel}</div>
                      </div>
                      {!isActor && (
                        <button 
                          onClick={() => setShowVoiceModal(name)}
                          className="text-[0.7rem] text-[#e8d5a3] border border-[#e8d5a3]/30 rounded-lg px-3 py-1.5 hover:bg-[#e8d5a3] hover:text-[#0a0a0a] transition-all font-medium whitespace-nowrap"
                        >
                          Trocar voz
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </aside>

        {/* Main Content */}
        <main className="flex-1 flex flex-col bg-[#0a0a0a] relative">
          <div ref={scriptViewRef} className="flex-1 overflow-y-auto px-6 py-12 md:px-24 max-w-3xl mx-auto w-full scroll-smooth">
            {isLoading ? (
              <div className="h-full flex flex-col items-center justify-center text-[#777]">
                <div className="w-8 h-8 border-2 border-[#2a2a2a] border-t-[#e8d5a3] rounded-full animate-spin mb-4" />
                <p className="text-sm">{loadingMsg}</p>
              </div>
            ) : lines.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center">
                <div className="text-5xl mb-6">🎬</div>
                <h3 className="font-serif text-2xl mb-2">Carregue seu roteiro</h3>
                <p className="text-[#777] text-sm max-w-xs mb-8">Escolha um arquivo no painel ao lado para começar.</p>
                <div className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-xl p-6 text-left max-w-sm">
                  <div className="text-sm mb-2"><strong>⭐ Melhor qualidade: FDX</strong></div>
                  <p className="text-xs text-[#777] leading-relaxed">
                    No Final Draft: <strong>File → Save As → .fdx</strong><br />
                    Leitura 100% fiel ao original, sem necessidade de revisão.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-1">
                {lines.map((line, i) => {
                  const isSpeaking = currentLineIdx === i;
                  const isDimmed = !deveExibir(line);
                  const isActorTurn = isActorMode && actorCharacter && line.narrador === actorCharacter && line.tipo === 'dialogue';
                  
                  return (
                    <div 
                      key={i} 
                      id={`line-${i}`}
                      className={cn(
                        "text-[0.88rem] leading-relaxed px-2 py-0.5 rounded transition-all duration-300",
                        line.tipo === 'scene' && "text-[0.76rem] text-[#777] font-medium mt-8 mb-2 tracking-wide uppercase",
                        line.tipo === 'character' && "text-[0.76rem] font-bold text-center uppercase mt-6 mb-1",
                        line.tipo === 'direction' && "text-[0.76rem] text-[#777] italic text-center px-[20%] mb-1",
                        line.tipo === 'dialogue' && "px-[17%] mb-1",
                        line.tipo === 'transition' && "text-[0.76rem] text-[#777] text-right mt-4 mb-2 uppercase",
                        line.tipo === 'action' && "mb-2",
                        isSpeaking && "bg-[#e8d5a3]/15 border-l-2 border-[#e8d5a3]",
                        isActorTurn && "bg-[#e05252]/10 border-l-2 border-[#e05252]",
                        isDimmed && "opacity-20 grayscale blur-[0.5px]"
                      )}
                      style={line.tipo === 'character' ? { color: characters[line.texto.replace(/\(.*?\)/g, '').trim()]?.cor } : {}}
                    >
                      {line.texto}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Actor Mode Floating Button */}
          <AnimatePresence>
            {isWaitingForActor && (
              <motion.div 
                initial={{ opacity: 0, y: 20, x: '-50%' }}
                animate={{ opacity: 1, y: 0, x: '-50%' }}
                exit={{ opacity: 0, y: 20, x: '-50%' }}
                className="fixed bottom-32 left-1/2 z-50"
              >
                <button 
                  onClick={() => setIsWaitingForActor(false)}
                  className="bg-[#e05252] text-white px-8 py-4 rounded-full font-serif text-lg shadow-2xl shadow-[#e05252]/40 flex items-center gap-3 hover:scale-105 transition-transform"
                >
                  🎭 Continuar cena <kbd className="bg-white/20 px-2 py-0.5 rounded text-xs font-sans">espaço</kbd>
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Player Controls */}
          <footer className="border-t border-[#2a2a2a] bg-[#141414] p-4 md:px-8">
            <div className="max-w-3xl mx-auto">
              <div className="flex justify-between items-center mb-3">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  {isPlaying && (
                    <div className="flex items-center gap-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-[#e8d5a3] animate-pulse" />
                      <span className="text-[0.73rem] text-[#e8d5a3] font-medium truncate">
                        {isWaitingForActor ? `Sua vez: ${actorCharacter}` : (lines[currentLineIdx]?.narrador || 'Lendo...')}
                      </span>
                    </div>
                  )}
                </div>
                <div className="text-[0.7rem] text-[#777] whitespace-nowrap">
                  Linha {currentLineIdx + 1} de {lines.length}
                </div>
              </div>

              {/* Progress Bar */}
              <div 
                className="h-1 bg-[#2a2a2a] rounded-full mb-4 cursor-pointer group relative"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const pct = (e.clientX - rect.left) / rect.width;
                  setCurrentLineIdx(Math.floor(pct * lines.length));
                }}
              >
                <div 
                  className="h-full bg-[#e8d5a3] rounded-full transition-all"
                  style={{ width: `${lines.length > 0 ? (currentLineIdx / lines.length) * 100 : 0}%` }}
                />
                <div className="absolute top-1/2 -translate-y-1/2 w-3 h-3 bg-[#e8d5a3] rounded-full opacity-0 group-hover:opacity-100 transition-opacity" style={{ left: `${lines.length > 0 ? (currentLineIdx / lines.length) * 100 : 0}%` }} />
              </div>

              <div className="flex items-center justify-center gap-6">
                <button 
                  onClick={() => {
                    setSpeedIdx((speedIdx + 1) % SPEEDS.length);
                  }}
                  className="text-[0.7rem] text-[#777] border border-[#2a2a2a] px-2 py-0.5 rounded hover:text-[#e8d5a3] hover:border-[#e8d5a3]"
                >
                  {SPEEDS[speedIdx]}×
                </button>
                <button onClick={prevLine} className="text-[#777] hover:text-[#f0ece4] transition-colors"><SkipBack className="w-5 h-5" /></button>
                <button 
                  onClick={togglePlayState}
                  className="w-12 h-12 bg-[#e8d5a3] text-[#0a0a0a] rounded-full flex items-center justify-center hover:scale-105 transition-all shadow-lg shadow-[#e8d5a3]/10"
                >
                  {isPlaying && !isWaitingForActor ? <Pause className="w-6 h-6 fill-current" /> : <Play className="w-6 h-6 fill-current ml-1" />}
                </button>
                <button onClick={nextLine} className="text-[#777] hover:text-[#f0ece4] transition-colors"><SkipForward className="w-5 h-5" /></button>
                <button onClick={restart} className="text-[#777] hover:text-[#f0ece4] transition-colors"><RotateCcw className="w-5 h-5" /></button>
              </div>
            </div>
          </footer>
        </main>
      </div>

      {/* Preview Modal */}
      <AnimatePresence>
        {showPreview && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/95 z-[200] flex flex-col"
          >
            <div className="flex justify-between items-center p-6 border-b border-[#2a2a2a]">
              <div>
                <h2 className="font-serif text-xl text-[#e8d5a3]">Revisar Roteiro</h2>
                <p className="text-[0.72rem] text-[#777] mt-1">Clique em qualquer linha para editar tipo ou texto.</p>
              </div>
              <div className="flex gap-3">
                {previewHistory.length > 0 && (
                  <button onClick={undoPreview} className="flex items-center gap-2 px-4 py-2 border border-[#2a2a2a] rounded-lg text-sm text-[#777] hover:text-white">
                    <Undo2 className="w-4 h-4" /> Desfazer
                  </button>
                )}
                <button onClick={() => setShowPreview(false)} className="px-5 py-2 border border-[#2a2a2a] rounded-lg text-sm text-[#777] hover:text-white">Cancelar</button>
                <button onClick={confirmPreview} className="px-6 py-2 bg-[#e8d5a3] text-[#0a0a0a] rounded-lg text-sm font-medium hover:bg-[#c4a87a]">Confirmar e Carregar ▶</button>
              </div>
            </div>
            <div className="flex-1 flex overflow-hidden">
              <div className="flex-1 overflow-y-auto p-6 border-r border-[#2a2a2a]">
                <div className="space-y-1 max-w-2xl mx-auto">
                  {previewLines.map((line, i) => (
                    <div 
                      key={i}
                      onClick={() => setPreviewSel(i)}
                      className={cn(
                        "flex items-start gap-4 p-2 rounded cursor-pointer border border-transparent transition-all",
                        previewSel === i ? "bg-[#1e1e1e] border-[#e8d5a3]" : "hover:bg-[#1e1e1e]"
                      )}
                    >
                      <span className={cn(
                        "text-[0.56rem] px-1.5 py-0.5 rounded uppercase font-bold shrink-0 mt-1 min-w-[60px] text-center",
                        line.tipo === 'scene' && "bg-blue-500/10 text-blue-400",
                        line.tipo === 'character' && "bg-purple-500/10 text-purple-400",
                        line.tipo === 'dialogue' && "bg-yellow-500/10 text-yellow-400",
                        line.tipo === 'direction' && "bg-gray-500/10 text-gray-400",
                        line.tipo === 'action' && "bg-green-500/10 text-green-400",
                        line.tipo === 'transition' && "bg-red-500/10 text-red-400"
                      )}>
                        {line.tipo}
                      </span>
                      <div className="flex-1 min-w-0">
                        <span className="text-sm leading-relaxed">{line.texto}</span>
                        <div className="flex gap-1 mt-2 md:hidden">
                          {['scene', 'character', 'dialogue', 'action'].map(t => (
                            <button 
                              key={t}
                              onClick={(e) => {
                                e.stopPropagation();
                                const newLines = [...previewLines];
                                newLines[i].tipo = t as LineType;
                                setPreviewLines(newLines);
                              }}
                              className={cn(
                                "text-[0.5rem] px-1 rounded border border-[#2a2a2a] uppercase",
                                line.tipo === t ? "bg-[#e8d5a3] text-[#0a0a0a]" : "text-[#777]"
                              )}
                            >
                              {t.slice(0, 3)}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="w-80 bg-[#141414] p-6 overflow-y-auto border-l border-[#2a2a2a]">
                <div className="mb-8 space-y-3">
                  <div className="text-[0.6rem] tracking-widest uppercase text-[#777] mb-4">Ações em Massa</div>
                  <button 
                    onClick={() => {
                      const newLines = [...previewLines];
                      const merged: ScriptLine[] = [];
                      newLines.forEach(l => {
                        const last = merged[merged.length - 1];
                        if (last && last.tipo === 'dialogue' && l.tipo === 'dialogue' && last.narrador === l.narrador) {
                          last.texto += ' ' + l.texto;
                        } else if (last && last.tipo === 'action' && l.tipo === 'action') {
                          last.texto += ' ' + l.texto;
                        } else {
                          merged.push({ ...l });
                        }
                      });
                      pushPreviewHistory(merged);
                    }}
                    className="w-full py-2 bg-[#1e1e1e] border border-[#2a2a2a] rounded-lg text-[0.65rem] text-[#777] hover:text-[#e8d5a3] hover:border-[#e8d5a3] flex items-center justify-center gap-2"
                  >
                    <FileText className="w-3.5 h-3.5" /> Mesclar Diálogos
                  </button>
                  <button 
                    onClick={() => {
                      const newLines = previewLines.map(l => {
                        const text = l.texto.trim();
                        if (text === text.toUpperCase() && /[A-Z]/.test(text) && text.length < 40 && !text.includes(':') && !text.startsWith('(')) {
                          return { ...l, tipo: 'character' as LineType };
                        }
                        return l;
                      });
                      pushPreviewHistory(newLines);
                    }}
                    className="w-full py-2 bg-[#1e1e1e] border border-[#2a2a2a] rounded-lg text-[0.65rem] text-[#777] hover:text-[#e8d5a3] hover:border-[#e8d5a3] flex items-center justify-center gap-2"
                  >
                    <User className="w-3.5 h-3.5" /> Detectar Personagens
                  </button>
                  <button 
                    onClick={() => {
                      const newLines = previewLines.filter(l => {
                        const t = l.texto.trim();
                        return !(/^\d+$/.test(t) || t.toLowerCase().includes('página') || t.toLowerCase().includes('page'));
                      });
                      pushPreviewHistory(newLines);
                    }}
                    className="w-full py-2 bg-[#1e1e1e] border border-[#2a2a2a] rounded-lg text-[0.65rem] text-[#777] hover:text-[#e8d5a3] hover:border-[#e8d5a3] flex items-center justify-center gap-2"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Limpar Cabeçalhos
                  </button>
                </div>

                {previewSel >= 0 ? (
                  <div className="space-y-6 pt-6 border-t border-[#2a2a2a]">
                    <div className="text-[0.6rem] tracking-widest uppercase text-[#777]">Editar Linha {previewSel + 1}</div>
                    <div>
                      <label className="block text-[0.62rem] text-[#777] uppercase mb-2">Tipo</label>
                      <select 
                        className="w-full bg-[#1e1e1e] border border-[#2a2a2a] rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#e8d5a3]"
                        value={previewLines[previewSel].tipo}
                        onChange={(e) => {
                          const newLines = [...previewLines];
                          newLines[previewSel].tipo = e.target.value as LineType;
                          pushPreviewHistory(newLines);
                        }}
                      >
                        {['scene', 'character', 'dialogue', 'direction', 'action', 'transition'].map(t => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[0.62rem] text-[#777] uppercase mb-2">Texto</label>
                      <textarea 
                        className="w-full h-32 bg-[#1e1e1e] border border-[#2a2a2a] rounded-lg p-3 text-sm focus:outline-none focus:border-[#e8d5a3] resize-none"
                        value={previewLines[previewSel].texto}
                        onChange={(e) => {
                          const newLines = [...previewLines];
                          newLines[previewSel].texto = e.target.value;
                          setPreviewLines(newLines); // No history for every keystroke
                        }}
                        onBlur={() => pushPreviewHistory(previewLines)}
                      />
                    </div>
                    <div className="flex gap-2">
                      <button 
                        onClick={() => {
                          if (previewSel <= 0) return;
                          const newLines = [...previewLines];
                          const temp = newLines[previewSel];
                          newLines[previewSel] = newLines[previewSel - 1];
                          newLines[previewSel - 1] = temp;
                          pushPreviewHistory(newLines);
                          setPreviewSel(previewSel - 1);
                        }}
                        className="flex-1 py-2 bg-[#1e1e1e] border border-[#2a2a2a] rounded-lg text-xs text-[#777] hover:text-white"
                      >
                        Subir
                      </button>
                      <button 
                        onClick={() => {
                          if (previewSel >= previewLines.length - 1) return;
                          const newLines = [...previewLines];
                          const temp = newLines[previewSel];
                          newLines[previewSel] = newLines[previewSel + 1];
                          newLines[previewSel + 1] = temp;
                          pushPreviewHistory(newLines);
                          setPreviewSel(previewSel + 1);
                        }}
                        className="flex-1 py-2 bg-[#1e1e1e] border border-[#2a2a2a] rounded-lg text-xs text-[#777] hover:text-white"
                      >
                        Baixar
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <button 
                        onClick={() => {
                          const newLines = [...previewLines];
                          newLines.splice(previewSel, 1);
                          pushPreviewHistory(newLines);
                          setPreviewSel(-1);
                        }}
                        className="flex-1 py-2 border border-red-500/40 text-red-400 rounded-lg text-xs hover:bg-red-500/10"
                      >
                        Deletar
                      </button>
                    </div>
                    <div className="pt-6 border-t border-[#2a2a2a] space-y-2">
                      <button 
                        onClick={() => {
                          const newLines = [...previewLines];
                          newLines.splice(previewSel, 0, { texto: 'Nova linha...', tipo: 'action' });
                          pushPreviewHistory(newLines);
                          setPreviewSel(previewSel);
                        }}
                        className="w-full py-2 bg-[#1e1e1e] border border-[#2a2a2a] rounded-lg text-xs text-[#777] hover:text-[#e8d5a3] hover:border-[#e8d5a3]"
                      >
                        + Inserir antes
                      </button>
                      <button 
                        onClick={() => {
                          const newLines = [...previewLines];
                          newLines.splice(previewSel + 1, 0, { texto: 'Nova linha...', tipo: 'action' });
                          pushPreviewHistory(newLines);
                          setPreviewSel(previewSel + 1);
                        }}
                        className="w-full py-2 bg-[#1e1e1e] border border-[#2a2a2a] rounded-lg text-xs text-[#777] hover:text-[#e8d5a3] hover:border-[#e8d5a3]"
                      >
                        + Inserir depois
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="h-full flex items-center justify-center text-center text-[#777] text-sm p-8">
                    Clique em uma linha à esquerda para editar.
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Voice Modal */}
      <AnimatePresence>
        {showVoiceModal && (
          <div className="fixed inset-0 bg-black/80 z-[300] flex items-center justify-center p-4 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }} 
              animate={{ scale: 1, opacity: 1, y: 0 }} 
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="bg-[#141414] border border-[#2a2a2a] rounded-3xl p-5 md:p-8 max-w-2xl w-full shadow-2xl flex flex-col max-h-[90vh]"
            >
              <div className="flex items-center justify-between mb-4 md:mb-6">
                <div>
                  <h2 className="font-serif text-xl md:text-2xl text-[#e8d5a3]">Voz de {showVoiceModal === '__narrator__' ? 'Narrador' : showVoiceModal}</h2>
                  <p className="text-[0.7rem] md:text-[0.75rem] text-[#777] mt-1 leading-relaxed">Escolha o perfil ou voz ElevenLabs para este personagem.</p>
                </div>
                <button 
                  onClick={() => { setShowVoiceModal(null); setSearchTerm(''); }}
                  className="p-2 hover:bg-[#2a2a2a] rounded-full text-[#777] hover:text-white transition-colors"
                >
                  <X className="w-5 h-5 md:w-6 md:h-6" />
                </button>
              </div>

              {/* Search Bar */}
              <div className="relative mb-4 md:mb-6">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#777]" />
                <input 
                  type="text"
                  placeholder="Buscar voz ou perfil..."
                  className="w-full bg-[#1e1e1e] border border-[#2a2a2a] rounded-xl py-2.5 md:py-3 pl-11 pr-4 text-sm text-white focus:outline-none focus:border-[#e8d5a3] transition-colors"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              
              <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar space-y-3">
                {elKey && elVoices.length ? (
                  elVoices
                    .filter(v => v.name.toLowerCase().includes(searchTerm.toLowerCase()))
                    .map(v => {
                      const isSelected = showVoiceModal === '__narrator__' ? narratorVoiceId === v.voice_id : characters[showVoiceModal!]?.elVozId === v.voice_id;
                      return (
                        <div 
                          key={v.voice_id}
                          className={cn(
                            "group w-full flex items-center gap-4 p-4 rounded-2xl border transition-all duration-300",
                            isSelected ? "border-[#e8d5a3] bg-[#e8d5a3]/5" : "border-[#2a2a2a] hover:border-[#e8d5a3]/40 hover:bg-[#1e1e1e]"
                          )}
                        >
                          <button 
                            onClick={() => {
                              if (showVoiceModal === '__narrator__') {
                                setNarratorVoiceId(v.voice_id);
                              } else {
                                setCharacters(prev => ({
                                  ...prev,
                                  [showVoiceModal!]: { ...prev[showVoiceModal!], elVozId: v.voice_id }
                                }));
                              }
                              setShowVoiceModal(null);
                              setSearchTerm('');
                            }}
                            className="flex-1 flex items-center gap-4"
                          >
                            <div className="w-12 h-12 rounded-xl bg-[#2a2a2a] flex items-center justify-center text-xl group-hover:scale-110 transition-transform">
                              🎙️
                            </div>
                            <div className="text-left">
                              <div className="text-sm md:text-base font-semibold text-white">{v.name}</div>
                              <div className="text-[0.7rem] text-[#777] uppercase tracking-wider mt-0.5">ElevenLabs Premium</div>
                            </div>
                          </button>
                          
                          <div className="flex items-center gap-3">
                            <button 
                              onClick={() => previewVoice(v.voice_id, null)}
                              className="w-10 h-10 flex items-center justify-center bg-[#2a2a2a] hover:bg-[#e8d5a3] hover:text-black rounded-full text-[#e8d5a3] transition-all"
                              title="Ouvir amostra"
                            >
                              <Play className="w-4 h-4 fill-current" />
                            </button>
                            {isSelected && (
                              <div className="w-10 h-10 flex items-center justify-center bg-[#e8d5a3]/10 rounded-full">
                                <Check className="w-5 h-5 text-[#e8d5a3]" />
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                ) : (
                  CASTING_PROFILES
                    .filter(p => p.label.toLowerCase().includes(searchTerm.toLowerCase()))
                    .map(profile => {
                      const isSelected = showVoiceModal === '__narrator__' ? narratorProfile === profile.id : characters[showVoiceModal!]?.perfil === profile.id;
                      return (
                        <div 
                          key={profile.id}
                          className={cn(
                            "group w-full flex items-center gap-4 p-4 rounded-2xl border transition-all duration-300",
                            isSelected ? "border-[#e8d5a3] bg-[#e8d5a3]/5" : "border-[#2a2a2a] hover:border-[#e8d5a3]/40 hover:bg-[#1e1e1e]"
                          )}
                        >
                          <button 
                            onClick={() => {
                              if (showVoiceModal === '__narrator__') {
                                setNarratorProfile(profile.id);
                              } else {
                                setCharacters(prev => ({
                                  ...prev,
                                  [showVoiceModal!]: { ...prev[showVoiceModal!], perfil: profile.id }
                                }));
                              }
                              setShowVoiceModal(null);
                              setSearchTerm('');
                            }}
                            className="flex-1 flex items-center gap-4"
                          >
                            <div className="w-12 h-12 rounded-xl bg-[#2a2a2a] flex items-center justify-center text-2xl group-hover:scale-110 transition-transform">
                              {profile.icon}
                            </div>
                            <div className="text-left">
                              <div className="text-sm md:text-base font-semibold text-white">{profile.label}</div>
                              <div className="text-[0.7rem] text-[#777] uppercase tracking-wider mt-0.5">Voz do Sistema</div>
                            </div>
                          </button>
                          
                          <div className="flex items-center gap-3">
                            <button 
                              onClick={() => previewVoice(null, profile.id)}
                              className="w-10 h-10 flex items-center justify-center bg-[#2a2a2a] hover:bg-[#e8d5a3] hover:text-black rounded-full text-[#e8d5a3] transition-all"
                              title="Ouvir amostra"
                            >
                              <Play className="w-4 h-4 fill-current" />
                            </button>
                            {isSelected && (
                              <div className="w-10 h-10 flex items-center justify-center bg-[#e8d5a3]/10 rounded-full">
                                <Check className="w-5 h-5 text-[#e8d5a3]" />
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                )}
                
                {searchTerm && (
                  (elKey && elVoices.length ? elVoices : CASTING_PROFILES).filter(x => (x.name || x.label).toLowerCase().includes(searchTerm.toLowerCase())).length === 0 && (
                    <div className="text-center py-12 text-[#777]">
                      Nenhuma voz encontrada para "{searchTerm}"
                    </div>
                  )
                )}
              </div>
              
              <div className="mt-8 pt-6 border-t border-[#2a2a2a]">
                <button 
                  onClick={() => { setShowVoiceModal(null); setSearchTerm(''); }} 
                  className="w-full py-4 bg-[#1e1e1e] border border-[#2a2a2a] rounded-2xl text-sm font-medium text-[#777] hover:text-white hover:border-white transition-all"
                >
                  Fechar
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Paywall Modal */}
      <AnimatePresence>
        {showPaywall && (
          <div className="fixed inset-0 bg-black/80 z-[300] flex items-center justify-center p-4">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[#141414] border border-[#2a2a2a] rounded-2xl p-8 max-w-md w-full text-center"
            >
              <h2 className="font-serif text-2xl mb-2">Desbloquear leitura completa</h2>
              <p className="text-sm text-[#777] mb-8 leading-relaxed">Você atingiu o limite gratuito. Pague uma vez por roteiro e tenha acesso ilimitado, sem assinaturas mensais.</p>
              
              <div className="grid grid-cols-3 gap-3 mb-8">
                {[
                  { id: 'curta', name: 'Curta', pages: 'até 24 págs', price: 'R$ 15' },
                  { id: 'longa', name: 'Longa', pages: 'até 90 págs', price: 'R$ 39' },
                  { id: 'longa+', name: 'Longa+', pages: '120+ págs', price: 'R$ 59' }
                ].map(plan => (
                  <div key={plan.id} className="p-3 border border-[#2a2a2a] rounded-xl hover:border-[#e8d5a3] cursor-pointer transition-all group">
                    <div className="text-[0.65rem] text-[#777] mb-1">{plan.name}</div>
                    <div className="text-[0.72rem] font-medium mb-2">{plan.pages}</div>
                    <div className="font-serif text-lg text-[#e8d5a3] group-hover:scale-110 transition-transform">{plan.price}</div>
                  </div>
                ))}
              </div>

              <button className="w-full bg-[#009ee3] text-white py-4 rounded-xl font-medium flex items-center justify-center gap-3 hover:bg-[#007ab8] transition-all transform hover:-translate-y-0.5 mb-4">
                <CreditCard className="w-5 h-5" /> Pagar com Mercado Pago
              </button>
              
              <p className="text-[0.7rem] text-[#777] mb-6">Cartão, débito, PIX e boleto aceitos.</p>
              
              <button onClick={() => setShowPaywall(false)} className="text-sm text-[#777] hover:text-white underline underline-offset-4">Agora não</button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <style>{`
        .scroll-smooth { scroll-behavior: smooth; }
        .custom-scrollbar::-webkit-scrollbar {
          width: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: #0a0a0a;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #2a2a2a;
          border-radius: 10px;
          border: 2px solid #0a0a0a;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #e8d5a3;
        }
      `}</style>
    </div>
  );

  function deveExibir(l: ScriptLine) {
    if (readMode === 'tudo') return true;
    if (readMode === 'dialogos') return l.tipo === 'character' || l.tipo === 'dialogue' || l.tipo === 'direction' || l.tipo === 'scene';
    if (readMode === 'acao') return l.tipo === 'action' || l.tipo === 'scene';
    return true;
  }
}
