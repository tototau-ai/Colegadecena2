import React from 'react';
import { motion } from 'motion/react';
import { Play, Upload, Users, Globe, Shield, CheckCircle, ArrowRight, Mic } from 'lucide-react';

interface LandingPageProps {
  onStart: () => void;
}

export default function LandingPage({ onStart }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-[#080808] text-[#f0ece4] font-['Outfit'] selection:bg-[#e8c97a] selection:text-[#080808]">
      {/* Grain Overlay */}
      <div className="fixed inset-0 pointer-events-none z-[1000] opacity-40 mix-blend-overlay">
        <svg viewBox="0 0 256 256" xmlns="http://www.w3.org/2000/svg">
          <filter id="noise">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="4" stitchTiles="stitch" />
          </filter>
          <rect width="100%" height="100%" filter="url(#noise)" opacity="0.04" />
        </svg>
      </div>

      {/* Nav */}
      <nav className="flex justify-between items-center px-6 md:px-16 py-6 border-b border-[#222] sticky top-0 bg-[#080808]/90 backdrop-blur-xl z-[100]">
        <div className="font-['Playfair_Display'] text-xl text-[#e8c97a] tracking-tight">
          Colega de <span>Cena</span>
        </div>
        <div className="hidden md:flex items-center gap-8 text-sm text-[#666]">
          <a href="#como-funciona" className="hover:text-[#f0ece4] transition-colors">Como funciona</a>
          <a href="#recursos" className="hover:text-[#f0ece4] transition-colors">Recursos</a>
          <button onClick={onStart} className="bg-[#e8c97a] text-[#080808] px-5 py-2 rounded-md font-medium hover:bg-[#c4a052] transition-all transform hover:-translate-y-0.5">
            Experimentar Grátis →
          </button>
        </div>
      </nav>

      {/* Hero */}
      <section className="min-h-[90vh] flex flex-col items-center justify-center text-center px-6 py-16 relative overflow-hidden">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-[0.72rem] tracking-[0.18em] uppercase text-[#c4a052] mb-6 flex items-center gap-3"
        >
          <div className="h-px w-10 bg-[#c4a052]/50" />
          Para Roteiristas e Atores
          <div className="h-px w-10 bg-[#c4a052]/50" />
        </motion.div>

        <motion.h1 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="font-['Playfair_Display'] text-5xl md:text-8xl leading-[1.05] max-w-4xl mb-6 tracking-tight"
        >
          Ouça seu roteiro <em className="italic text-[#e8c97a] not-italic">ganhar vida</em>
        </motion.h1>

        <motion.p 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="text-lg text-[#666] max-w-xl leading-relaxed mb-12 font-light"
        >
          Carregue seu roteiro, atribua uma voz única a cada personagem e ouça. 
          Identifique diálogos travados e problemas de ritmo antes de qualquer outra pessoa.
        </motion.p>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="flex flex-col sm:flex-row gap-4 justify-center"
        >
          <button onClick={onStart} className="bg-[#e8c97a] text-[#080808] px-9 py-4 rounded-lg text-lg font-medium hover:bg-[#c4a052] transition-all transform hover:-translate-y-1">
            Começar Agora — 5 páginas grátis
          </button>
          <a href="#como-funciona" className="bg-transparent text-[#f0ece4] px-9 py-4 rounded-lg text-lg border border-[#222] hover:border-[#e8c97a] hover:text-[#e8c97a] transition-all">
            Ver como funciona
          </a>
        </motion.div>

        <motion.p 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="text-xs text-[#666] mt-6"
        >
          Sem assinatura. Pague uma vez por roteiro. <strong className="text-[#e8c97a]">Grátis para começar.</strong>
        </motion.p>
      </section>

      {/* Film Strip */}
      <div className="w-full overflow-hidden py-8 border-y border-[#222] bg-[#111] relative">
        <div className="flex gap-12 animate-marquee whitespace-nowrap">
          {[...Array(4)].map((_, i) => (
            <React.Fragment key={i}>
              <span className="text-[#e8c97a] text-[0.72rem] tracking-[0.15em] uppercase">Colega de Cena</span>
              <span className="text-[#666] text-[0.72rem] tracking-[0.15em] uppercase">Scene Partner</span>
              <span className="text-[0.72rem]">🎬</span>
              <span className="text-[#666] text-[0.72rem] tracking-[0.15em] uppercase">Ouça seu roteiro</span>
              <span className="text-[#e8c97a] text-[0.72rem] tracking-[0.15em] uppercase">Modo Ator</span>
              <span className="text-[#666] text-[0.72rem] tracking-[0.15em] uppercase">Vozes de personagens</span>
              <span className="text-[0.72rem]">🎭</span>
              <span className="text-[#666] text-[0.72rem] tracking-[0.15em] uppercase">Final Draft FDX</span>
              <span className="text-[#e8c97a] text-[0.72rem] tracking-[0.15em] uppercase">Multi-idioma</span>
              <span className="text-[0.72rem]">🎙️</span>
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Steps */}
      <section id="como-funciona" className="py-20 px-6 md:px-16 border-t border-[#222]">
        <div className="text-center mb-16">
          <div className="text-[0.68rem] tracking-[0.15em] uppercase text-[#c4a052] mb-4">Simples por design</div>
          <h2 className="font-['Playfair_Display'] text-4xl md:text-5xl mb-4">Como funciona</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-px bg-[#222] border border-[#222] rounded-xl overflow-hidden max-w-6xl mx-auto">
          {[
            { num: '01', title: 'Carregue seu roteiro', desc: 'Importe um arquivo <strong>Final Draft FDX</strong> para resultados perfeitos, ou cole o texto diretamente.' },
            { num: '02', title: 'Atribua as vozes', desc: 'Personagens são detectados automaticamente. Escolha o perfil: <strong>homem, mulher, idoso, criança</strong>.' },
            { num: '03', title: 'Ouça e refine', desc: 'Dê o play. Ouça o elenco completo ler seu roteiro. Controle a <strong>velocidade</strong> e pule entre as cenas.' },
            { num: '04', title: 'Modo Ator', desc: 'Escolha seu personagem. O app lê todas as outras partes e <strong>pausa nas suas falas</strong> — ideal para decorar.' }
          ].map((step, i) => (
            <div key={i} className="bg-[#080808] p-10">
              <div className="font-['Playfair_Display'] text-4xl text-[#222] mb-4 leading-none">{step.num}</div>
              <h3 className="text-base font-medium mb-2">{step.title}</h3>
              <p className="text-sm text-[#666] leading-relaxed" dangerouslySetInnerHTML={{ __html: step.desc }} />
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="recursos" className="py-20 px-6 md:px-16 border-t border-[#222]">
        <div className="flex flex-col items-center text-center mb-16">
          <div className="text-[0.68rem] tracking-[0.15em] uppercase text-[#c4a052] mb-4">O que você recebe</div>
          <h2 className="font-['Playfair_Display'] text-4xl md:text-5xl mb-4">Tudo que um autor precisa ouvir</h2>
          <p className="text-[#666] max-w-lg leading-relaxed">Criado por roteiristas, para roteiristas e atores.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
          {[
            { icon: <Users className="w-6 h-6 text-[#e8c97a]" />, title: 'Voz única por personagem', desc: 'Cada personagem recebe sua própria voz distinta. Defina perfis e o app cuida do resto.' },
            { icon: <CheckCircle className="w-6 h-6 text-[#e8c97a]" />, title: 'Suporte nativo a Final Draft', desc: 'Carregue seu arquivo .fdx e o roteiro carrega perfeitamente — sem erros de formatação.', badge: 'Melhor Qualidade' },
            { icon: <Mic className="w-6 h-6 text-[#e8c97a]" />, title: 'Modo de ensaio para atores', desc: 'Escolha seu personagem e ensaie. O app lê os outros e pausa na sua vez.' },
            { icon: <Globe className="w-6 h-6 text-[#e8c97a]" />, title: 'Multi-idioma', desc: 'Português, Inglês, Espanhol, Francês, Alemão. Leia em qualquer língua com vozes apropriadas.' },
            { icon: <ArrowRight className="w-6 h-6 text-[#e8c97a]" />, title: 'Revisão antes da leitura', desc: 'Para PDFs e texto colado: revise cada linha detectada antes de dar o play. Controle total.' },
            { icon: <Shield className="w-6 h-6 text-[#e8c97a]" />, title: 'Privacidade total', desc: 'Tudo roda no seu navegador. Seu roteiro nunca é enviado para um servidor — ele fica no seu dispositivo.' }
          ].map((feature, i) => (
            <div key={i} className="bg-[#111] border border-[#222] rounded-xl p-8 hover:border-[#c4a052] transition-colors">
              <div className="mb-4">{feature.icon}</div>
              <h3 className="text-base font-medium mb-2">{feature.title}</h3>
              <p className="text-sm text-[#666] leading-relaxed">{feature.desc}</p>
              {feature.badge && (
                <span className="inline-block text-[0.62rem] bg-[#e8c97a]/10 text-[#e8c97a] border border-[#e8c97a]/20 rounded px-2 py-0.5 mt-4 uppercase tracking-wider">
                  {feature.badge}
                </span>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* CTA Final */}
      <section className="py-24 px-6 md:px-16 border-t border-[#222] text-center">
        <h2 className="font-['Playfair_Display'] text-4xl md:text-6xl mb-6">Pronto para <em className="italic text-[#e8c97a] not-italic">ouvir</em> sua história?</h2>
        <p className="text-[#666] mb-10 text-lg">Comece com 5 páginas grátis. Sem cadastro. Sem cartão.</p>
        <button onClick={onStart} className="bg-[#e8c97a] text-[#080808] px-10 py-4 rounded-lg text-lg font-medium hover:bg-[#c4a052] transition-all transform hover:-translate-y-1">
          Abrir Colega de Cena →
        </button>
      </section>

      <footer className="py-8 px-6 md:px-16 border-t border-[#222] flex flex-col md:row justify-between items-center gap-4 text-[#666] text-xs">
        <div className="font-['Playfair_Display'] text-sm text-[#e8c97a]">Colega de Cena</div>
        <p>Criado para roteiristas, por um roteirista.</p>
        <p>© 2026 Colega de Cena · <button onClick={onStart} className="hover:text-[#f0ece4]">Abrir App</button></p>
      </footer>

      <style>{`
        @keyframes marquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .animate-marquee {
          display: flex;
          animation: marquee 30s linear infinite;
        }
      `}</style>
    </div>
  );
}
