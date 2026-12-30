'use client';

import React, { useState } from 'react';
import { Trophy, Share2, RefreshCw, LogOut, Check, Sparkles, Swords, Crown, ArrowRight, Coins, Award, CircleDot, MessageCircle } from 'lucide-react';
import { generateVictoryCardFile } from '@/lib/victoryCardGenerator';

export interface VictoryShowcaseModalProps {
  isOpen: boolean;
  winnerName: string;
  winnerAvatar?: string;
  winnerStones: number;
  loserName: string;
  loserAvatar?: string;
  loserStones: number;
  stakeCoins?: number;
  is2v2?: boolean;
  isFriendlyRoom?: boolean;
  isTournament?: boolean;
  isTournamentFinal?: boolean;
  tournamentName?: string;
  tournamentBuyIn?: number;
  tournamentTotalPot?: number;
  tournamentCommission?: number;
  tournamentPrize?: number;
  finalReady?: boolean;
  isRematchPending?: boolean;
  onRequestRevancha: () => void;
  onExitLobby: () => void;
}

export default function VictoryShowcaseModal({
  isOpen,
  winnerName,
  winnerAvatar,
  winnerStones,
  loserName,
  loserAvatar,
  loserStones,
  stakeCoins = 10,
  is2v2 = false,
  isFriendlyRoom = false,
  isTournament = false,
  isTournamentFinal = false,
  tournamentName,
  tournamentBuyIn = 0,
  tournamentTotalPot = 0,
  tournamentCommission = 0,
  tournamentPrize = 0,
  finalReady = false,
  isRematchPending = false,
  onRequestRevancha,
  onExitLobby,
}: VictoryShowcaseModalProps) {
  const [copied, setCopied] = useState(false);
  const [socialStatus, setSocialStatus] = useState('');
  const [isGeneratingShare, setIsGeneratingShare] = useState(false);

  if (!isOpen) return null;

  const isChampion = isTournament && isTournamentFinal;
  const isSemiFinalWin = isTournament && !isTournamentFinal;

  const potTotal = isTournament
    ? (tournamentTotalPot > 0 ? tournamentTotalPot : (tournamentBuyIn > 0 ? tournamentBuyIn * 4 : 4000))
    : stakeCoins * (is2v2 ? 4 : 2);
  const houseFee = isTournament
    ? (tournamentCommission > 0 ? tournamentCommission : Math.round(potTotal * 0.10))
    : Math.round(potTotal * 0.10);
  const netEarnings = isTournament
    ? (tournamentPrize > 0 ? tournamentPrize : Math.max(0, potTotal - houseFee))
    : potTotal - houseFee;

  const displayWinner = winnerName && winnerName !== 'nulo' ? winnerName : 'Tú';
  const displayLoser = loserName && loserName !== 'nulo' ? loserName : 'Rival';
  const displayTourneyName = tournamentName && tournamentName.trim() ? tournamentName.trim() : 'el Torneo';

  const shareText = isChampion
    ? `🏆 ¡GANÉ EL TORNEO EN EL PERICÓN! 👑\n\nMe coroné CAMPEÓN de ${displayTourneyName} venciendo a @${displayLoser} en la Gran Final (${winnerStones} a ${loserStones} piedras) y me llevé ${netEarnings} monedas de premio.\n\n¿Te atreves a desafiarme en el próximo torneo? ¡Entra en https://pericon.lat !`
    : isSemiFinalWin
    ? `🏆 ¡Avancé a la GRAN FINAL del torneo en El Pericón! 🔥\n\nAcabo de ganar la Semifinal de ${displayTourneyName} contra @${displayLoser} (${winnerStones} a ${loserStones} piedras). ¡A un paso de la copa y el premio de ${netEarnings} monedas!\n\n¡Sigue el torneo en https://pericon.lat !`
    : isFriendlyRoom
    ? `🎴 ¡Acabo de coronarme CAMPEÓN en El Pericón! 🏆\n\nLe gané una partida épica en sala privada a @${displayLoser} (${winnerStones} piedras a ${loserStones}). ¡El rey de la mesa!\n\n¿Tienes el nivel para desafiarme? ¡Rétame ahora en https://pericon.lat !`
    : `🎴 ¡Acabo de coronarme CAMPEÓN en El Pericón! 🏆\n\nLe gané una partida épica a @${displayLoser} (${winnerStones} piedras a ${loserStones}) y me llevé el pozo de monedas.\n\n¿Tienes el nivel para desafiarme en la mesa? ¡Rétame ahora en https://pericon.lat !`;

  const handleShareWhatsApp = async () => {
    setIsGeneratingShare(true);
    setSocialStatus('Generando captura de tu victoria...');
    try {
      const file = await generateVictoryCardFile({
        winnerName: displayWinner,
        loserName: displayLoser,
        winnerStones,
        loserStones,
        netEarnings,
        stakeCoins,
        totalPot: potTotal,
        isDefeat: false,
        isChampion,
        isSemiFinalWin,
        isFriendlyRoom,
        is2v2,
        tournamentName: displayTourneyName,
        inviteUrl: 'https://pericon.lat',
      });
      if (file && typeof navigator !== 'undefined' && navigator.share) {
        const canShareFiles =
          typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
        if (canShareFiles) {
          await navigator.share({
            title: isChampion ? '¡Campeón del Torneo en El Pericón!' : '¡Victoria en El Pericón!',
            text: shareText,
            files: [file],
          });
          setSocialStatus('');
          return;
        }
      }
      if (file) {
        const dlUrl = URL.createObjectURL(file);
        const a = document.createElement('a');
        a.href = dlUrl;
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(dlUrl), 3000);
      }
      const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`;
      window.open(url, '_blank', 'noopener,noreferrer');
      setSocialStatus('¡Imagen guardada y WhatsApp abierto!');
      setTimeout(() => setSocialStatus(''), 3500);
    } catch {
      const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`;
      window.open(url, '_blank', 'noopener,noreferrer');
      setSocialStatus('');
    } finally {
      setIsGeneratingShare(false);
    }
  };

  const handleShareSocial = async () => {
    setIsGeneratingShare(true);
    setSocialStatus('Generando captura de tu victoria...');
    try {
      const file = await generateVictoryCardFile({
        winnerName: displayWinner,
        loserName: displayLoser,
        winnerStones,
        loserStones,
        netEarnings,
        isChampion,
        isSemiFinalWin,
        isFriendlyRoom,
        is2v2,
        tournamentName: displayTourneyName,
        inviteUrl: 'https://pericon.lat',
      });

      if (file && typeof navigator !== 'undefined' && navigator.share) {
        const shareDataWithFile: ShareData = {
          title: isChampion ? '¡Campeón del Torneo en El Pericón!' : '¡Victoria en El Pericón!',
          text: shareText,
          files: [file],
        };
        const canShareFiles =
          typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });

        if (canShareFiles) {
          await navigator.share(shareDataWithFile);
          setSocialStatus('¡Captura y link compartidos con éxito!');
          setTimeout(() => setSocialStatus(''), 3000);
          return;
        }
      }

      // Fallback para PC / navegadores sin compartir archivos: descarga la imagen PNG y copia el link + texto
      if (file) {
        const dlUrl = URL.createObjectURL(file);
        const a = document.createElement('a');
        a.href = dlUrl;
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(dlUrl), 3000);
      }
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareText);
      }
      setSocialStatus('¡Imagen guardada y link copiado! Listo para pegar en WhatsApp o Instagram.');
      setTimeout(() => setSocialStatus(''), 4000);
    } catch {
      // Si el usuario cancela el diálogo nativo o falla el share, copiamos el texto silenciosamente
      try {
        if (navigator.clipboard) {
          await navigator.clipboard.writeText(shareText);
          setSocialStatus('Texto y link copiados para compartir.');
          setTimeout(() => setSocialStatus(''), 3000);
        }
      } catch {}
    } finally {
      setIsGeneratingShare(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareText);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }
    } catch {
      // fallback
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-300">
      <div className={`relative w-full max-w-[390px] sm:max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl border-2 p-4 sm:p-5 text-center text-white animate-in zoom-in-95 duration-300 ${
        isChampion
          ? 'border-yellow-400 bg-gradient-to-b from-[#30230a] via-[#1a1306] to-[#080602] shadow-[0_0_65px_rgba(250,204,21,0.5)]'
          : 'border-amber-500/70 bg-gradient-to-b from-[#1b2e21] via-[#0e1a12] to-[#070d09] shadow-[0_0_50px_rgba(245,158,11,0.35)]'
      }`}>
        
        {/* Resplandor áurico dorado en el fondo */}
        <div className={`pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 h-44 w-44 rounded-full blur-3xl ${
          isChampion ? 'bg-yellow-400/35' : 'bg-amber-500/20'
        }`} />

        {/* 1. Trofeo y Encabezado Triunfal */}
        <div className="relative z-10 flex flex-col items-center mb-2">
          {isTournament && (
            <span className={`mb-3.5 inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-[10px] font-black uppercase tracking-widest border ${
              isChampion
                ? 'bg-yellow-400/20 text-yellow-200 border-yellow-300/70'
                : 'bg-emerald-500/20 text-emerald-200 border-emerald-400/60'
            }`}>
              {isChampion ? <Crown className="h-3 w-3" /> : <Award className="h-3 w-3" />}
              {isChampion ? 'Campeón Oficial del Torneo' : 'Semifinal Superada'}
            </span>
          )}
          <div className="relative flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 via-yellow-500 to-amber-600 shadow-[0_0_25px_rgba(250,204,21,0.6)] border-2 border-yellow-200 animate-bounce duration-1000">
            {isChampion ? (
              <Crown className="h-7 w-7 sm:h-8 sm:w-8 text-slate-950" />
            ) : (
              <Trophy className="h-6 w-6 sm:h-7 sm:w-7 text-slate-950" />
            )}
            <Sparkles className="absolute -top-1.5 -right-1.5 h-4 w-4 text-yellow-200 animate-spin" />
          </div>
          <h1 className="mt-2 text-xl sm:text-2xl font-black uppercase tracking-wider text-yellow-300 drop-shadow-[0_2px_8px_rgba(234,179,8,0.7)]">
            {isChampion
              ? '¡Ganaste el Torneo!'
              : isSemiFinalWin
              ? '¡Pasaste a la Gran Final!'
              : '¡Victoria Épica!'}
          </h1>
          <p className="mt-0.5 text-[11px] sm:text-xs font-bold text-emerald-300 tracking-wide">
            {isChampion
              ? `¡Felicitaciones! Te coronaste campeón de ${displayTourneyName}`
              : isSemiFinalWin
              ? '¡Felicitaciones! Ganaste la semifinal del torneo'
              : '👑 ¡Eres el Campeón de la Mesa!'}
          </p>
        </div>

        {/* 2. Abanico de Cartas Originales de El Pericón */}
        <div className="relative z-10 my-2 flex flex-col items-center">
          <div className="flex items-center justify-center -space-x-3.5 sm:-space-x-4 h-20 sm:h-24">
            
            {/* 4 de Basto */}
            <div 
              className="relative w-12 sm:w-14 rounded-lg overflow-hidden shadow-xl border border-white/30 transform -rotate-12 translate-y-0.5 hover:scale-110 hover:-translate-y-1 hover:z-20 transition-all duration-200 cursor-pointer"
              title="4 de Basto"
            >
              <img 
                src="/cards/4_clubs.png" 
                alt="4 de Basto" 
                className="w-full h-auto object-cover" 
              />
            </div>

            {/* El Perico (11 de Basto) - Centro Destacado */}
            <div 
              className="relative z-10 w-14 sm:w-16 rounded-lg overflow-hidden shadow-[0_0_20px_rgba(250,204,21,0.7)] border-2 border-yellow-300 transform -translate-y-1.5 hover:scale-115 hover:-translate-y-3 hover:z-30 transition-all duration-200 cursor-pointer"
              title="El Perico (11 de Basto)"
            >
              <div className="absolute top-0.5 right-0.5 bg-amber-500 text-[8px] font-black text-black px-1 rounded-sm shadow">
                ★
              </div>
              <img 
                src="/cards/11_clubs.png" 
                alt="El Perico (11 de Basto)" 
                className="w-full h-auto object-cover" 
              />
            </div>

            {/* 5 de Oro */}
            <div 
              className="relative w-12 sm:w-14 rounded-lg overflow-hidden shadow-xl border border-white/30 transform rotate-12 translate-y-0.5 hover:scale-110 hover:-translate-y-1 hover:z-20 transition-all duration-200 cursor-pointer"
              title="5 de Oro"
            >
              <img 
                src="/cards/5_gold.png" 
                alt="5 de Oro" 
                className="w-full h-auto object-cover" 
              />
            </div>
          </div>

          {/* Nombres Oficiales de las Cartas */}
          <div className="flex items-center justify-center gap-3 sm:gap-5 mt-0.5 text-[9px] sm:text-[10px] font-black uppercase tracking-wider">
            <span className="text-slate-300">4 de Basto</span>
            <span className="text-yellow-300 font-extrabold drop-shadow">El Perico (11♣)</span>
            <span className="text-slate-300">5 de Oro</span>
          </div>
        </div>

        {/* 3. Duelo Frente a Frente */}
        <div className="relative z-10 my-2 rounded-xl border border-amber-500/30 bg-black/55 p-2 sm:p-2.5 text-left">
          <div className="text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider text-slate-300 text-center mb-1.5 flex items-center justify-center gap-1">
            <Swords className="h-3 w-3 text-amber-400" />
            <span>
              {isChampion
                ? 'Resultado de la Gran Final'
                : isSemiFinalWin
                ? 'Resultado de la Semifinal'
                : `Duelo ${is2v2 ? 'en Parejas (2 vs 2)' : 'Mano a Mano (1 vs 1)'}`}
            </span>
          </div>

          <div className="flex items-center justify-between gap-1.5">
            
            {/* Ganador */}
            <div className="flex-1 flex flex-col items-center p-1.5 rounded-lg bg-gradient-to-br from-emerald-900/30 to-green-950/40 border border-emerald-500/60 shadow-[0_0_10px_rgba(16,185,129,0.2)]">
              <div className="relative mb-0.5">
                <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-full overflow-hidden border-2 border-yellow-400 bg-slate-800 flex items-center justify-center shadow-[0_0_8px_rgba(250,204,21,0.5)]">
                  {winnerAvatar ? (
                    <img src={winnerAvatar} alt={displayWinner} className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-sm">🤠</span>
                  )}
                </div>
                <Crown className="absolute -top-1.5 -right-1.5 h-3.5 w-3.5 text-yellow-300 drop-shadow" />
              </div>
              <span className="max-w-[95px] truncate text-[11px] sm:text-xs font-black text-white">
                {displayWinner}
              </span>
              <span className="mt-0.5 rounded-md bg-emerald-500/20 px-1.5 py-0.2 text-[8px] sm:text-[9px] font-black text-emerald-300 border border-emerald-400/40 uppercase">
                {isChampion ? 'Campeón' : isSemiFinalWin ? 'Finalista' : '¡Victoria!'}
              </span>
              <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-black text-yellow-400">
                <CircleDot className="h-3 w-3 text-yellow-400" /> {winnerStones} Piedras
              </span>
            </div>

            {/* Separador VS */}
            <div className="flex flex-col items-center px-0.5">
              <span className="text-sm font-black text-amber-400 drop-shadow">VS</span>
            </div>

            {/* Perdedor */}
            <div className="flex-1 flex flex-col items-center p-1.5 rounded-lg bg-gradient-to-br from-red-950/20 to-red-900/20 border border-red-500/30 opacity-90">
              <div className="mb-0.5">
                <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-full overflow-hidden border border-slate-600 bg-slate-800 flex items-center justify-center">
                  {loserAvatar ? (
                    <img src={loserAvatar} alt={displayLoser} className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-sm">👤</span>
                  )}
                </div>
              </div>
              <span className="max-w-[95px] truncate text-[11px] sm:text-xs font-bold text-slate-200">
                @{displayLoser}
              </span>
              <span className="mt-0.5 rounded-md bg-red-500/20 px-1.5 py-0.2 text-[8px] sm:text-[9px] font-black text-red-300 border border-red-400/30 uppercase">
                {isChampion ? 'Subcampeón' : 'Eliminado'}
              </span>
              <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold text-slate-400">
                <CircleDot className="h-3 w-3 text-slate-400" /> {loserStones} Piedras
              </span>
            </div>

          </div>
        </div>

        {/* 4. Resumen de Premio / Avance en Torneo / Pozo */}
        <div className="relative z-10 mb-2.5 rounded-xl border border-amber-500/30 bg-black/50 p-2.5 text-[11px] sm:text-xs text-slate-300">
          {isChampion ? (
            <>
              <div className="flex justify-between items-center mb-1">
                <span className="inline-flex items-center gap-1"><Coins className="h-3.5 w-3.5 text-amber-400" /> Pozo total del torneo:</span>
                <span className="font-extrabold text-amber-300">{potTotal} monedas</span>
              </div>
              <div className="flex justify-between items-center mb-1">
                <span>Comisión de la casa (10%):</span>
                <span className="font-extrabold text-orange-400">-{houseFee} monedas</span>
              </div>
              <div className="my-1.5 h-px bg-yellow-400/30" />
              <div className="flex justify-between items-center text-sm sm:text-base font-black text-yellow-300">
                <span className="inline-flex items-center gap-1"><Trophy className="h-4 w-4 text-yellow-300" /> Premio ganado:</span>
                <span className="text-emerald-300 drop-shadow-[0_0_10px_rgba(52,211,153,0.6)]">+{netEarnings} monedas</span>
              </div>
              <p className="mt-1 text-[10px] text-emerald-200/80 font-semibold">
                Tu premio ya fue acreditado directamente a tu monedero.
              </p>
            </>
          ) : isSemiFinalWin ? (
            <>
              <div className="flex justify-between items-center mb-1">
                <span className="inline-flex items-center gap-1"><Award className="h-3.5 w-3.5 text-emerald-400" /> Estado en la llave:</span>
                <span className="font-black text-emerald-300">Clasificado a la Gran Final</span>
              </div>
              <div className="flex justify-between items-center mb-1">
                <span className="inline-flex items-center gap-1"><Coins className="h-3.5 w-3.5 text-amber-400" /> Premio mayor en disputa:</span>
                <span className="font-extrabold text-amber-300">{netEarnings} monedas</span>
              </div>
              <div className="my-1 h-px bg-white/10" />
              <p className="text-[11px] font-bold text-amber-200">
                {finalReady
                  ? '¡Tu rival de la Gran Final ya está listo! Entra a la llave para jugar por la copa.'
                  : 'Te llevaremos directo a la llave del torneo en la casilla de la Gran Final.'}
              </p>
            </>
          ) : isFriendlyRoom ? (
            <>
              <div className="flex justify-between items-center mb-0.5">
                <span className="inline-flex items-center gap-1"><Coins className="h-3.5 w-3.5 text-amber-400" /> Tarifa por jugador:</span>
                <span className="font-extrabold text-amber-300">{stakeCoins} monedas</span>
              </div>
              <div className="flex justify-between items-center mb-0.5">
                <span>Recaudación de Sala (100% Casa):</span>
                <span className="font-extrabold text-amber-400">{potTotal} monedas</span>
              </div>
              <div className="my-1 h-px bg-white/10" />
              <div className="flex justify-between items-center text-xs sm:text-sm font-black text-emerald-400">
                <span>👑 Victoria en Sala Privada:</span>
                <span className="drop-shadow-[0_0_8px_rgba(52,211,153,0.5)]">¡Honor y Gloria!</span>
              </div>
            </>
          ) : (
            <>
              <div className="flex justify-between items-center mb-0.5">
                <span className="inline-flex items-center gap-1"><Coins className="h-3.5 w-3.5 text-amber-400" /> Apuesta por jugador:</span>
                <span className="font-extrabold text-amber-300">{stakeCoins} monedas</span>
              </div>
              <div className="flex justify-between items-center mb-0.5">
                <span>Pozo total disputado:</span>
                <span className="font-extrabold text-amber-400">{potTotal} monedas</span>
              </div>
              <div className="flex justify-between items-center mb-0.5">
                <span>Comisión de casa (10%):</span>
                <span className="font-extrabold text-orange-400">-{houseFee} monedas</span>
              </div>
              <div className="my-1 h-px bg-white/10" />
              <div className="flex justify-between items-center text-xs sm:text-sm font-black text-emerald-400">
                <span>🏆 Premio neto acreditado:</span>
                <span className="drop-shadow-[0_0_8px_rgba(52,211,153,0.5)]">+{netEarnings} Monedas</span>
              </div>
            </>
          )}
        </div>

        {/* 5. Botones de Acción */}
        <div className="relative z-10 flex flex-col gap-1.5 sm:gap-2">

          {/* Botón Principal de Torneo: Ir directo a la Gran Final o al Trofeo en la Llave */}
          {isTournament && (
            <button
              onClick={onExitLobby}
              className={`w-full flex items-center justify-center gap-2 rounded-xl py-2.5 px-3 text-xs sm:text-sm font-black uppercase tracking-wider shadow-lg active:scale-95 transition-all duration-200 cursor-pointer ${
                isChampion
                  ? 'bg-gradient-to-r from-yellow-400 via-amber-400 to-yellow-500 hover:from-yellow-300 hover:to-amber-400 text-slate-950 shadow-[0_4px_20px_rgba(250,204,21,0.45)]'
                  : 'bg-gradient-to-r from-emerald-500 via-green-500 to-emerald-600 hover:from-emerald-400 hover:to-green-500 text-white shadow-[0_4px_20px_rgba(16,185,129,0.4)]'
              }`}
            >
              {isChampion ? <Trophy className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
              <span>{isChampion ? 'Ver Trofeo en la Llave' : 'Ir a la Gran Final en la Llave'}</span>
            </button>
          )}
          
          {/* Botón WhatsApp */}
          <button
            onClick={handleShareWhatsApp}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#25D366] to-[#1ea952] hover:from-[#2ae772] hover:to-[#20b859] py-2.5 px-3 text-xs sm:text-sm font-black uppercase tracking-wider text-white shadow-[0_4px_15px_rgba(37,211,102,0.4)] active:scale-95 transition-all duration-200 cursor-pointer"
          >
            <MessageCircle className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
            <span>
              {isChampion
                ? 'Presumir Campeonato en WhatsApp'
                : isSemiFinalWin
                ? 'Compartir Pase a la Final en WhatsApp'
                : 'Presumir Victoria en WhatsApp'}
            </span>
          </button>

          {/* Botón Compartir en Redes Sociales (Instagram, Facebook, TikTok, etc. via Web Share API) */}
          {isTournament && (
            <button
              onClick={handleShareSocial}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-pink-600 via-fuchsia-600 to-indigo-600 hover:from-pink-500 hover:to-indigo-500 py-2 px-3 text-xs font-black uppercase tracking-wider text-white shadow-[0_4px_15px_rgba(192,38,211,0.35)] active:scale-95 transition-all duration-200 cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>{isChampion ? 'Compartir en Redes Sociales' : 'Compartir mi Avance'}</span>
            </button>
          )}

          {socialStatus && (
            <div className="text-[11px] font-bold text-emerald-300 bg-emerald-950/50 border border-emerald-500/40 rounded-lg py-1 px-2">
              {socialStatus}
            </div>
          )}

          {/* Botón Copiar Enlace rápido */}
          <button
            onClick={handleCopyLink}
            className="w-full flex items-center justify-center gap-1.5 rounded-lg bg-white/5 hover:bg-white/10 py-1 text-[10px] sm:text-[11px] font-bold text-slate-300 border border-white/10 transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-emerald-400" />
                <span className="text-emerald-300">¡Mensaje copiado al portapapeles!</span>
              </>
            ) : (
              <>
                <Share2 className="h-3 w-3 text-slate-400" />
                <span>{isChampion ? 'Copiar texto de Campeón para compartir' : 'Copiar texto de victoria para compartir'}</span>
              </>
            )}
          </button>

          {/* Fila de Revancha y Salir (SOLO para partidas normales, NO torneo) */}
          {!isTournament && (
            <div className="grid grid-cols-2 gap-2 mt-0.5">
              <button
                onClick={onRequestRevancha}
                disabled={isRematchPending}
                className={`flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 py-2 sm:py-2.5 text-xs font-black text-white shadow-md active:scale-95 transition-all ${isRematchPending ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isRematchPending ? 'animate-spin' : ''}`} />
                <span>{isRematchPending ? 'Esperando...' : 'Pedir Revancha'}</span>
              </button>

              <button
                onClick={onExitLobby}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700/90 py-2 sm:py-2.5 text-xs font-bold text-slate-200 border border-slate-700 active:scale-95 transition-all cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Salir al Menú</span>
              </button>
            </div>
          )}

        </div>

      </div>
    </div>
  );
}
