'use client';

import React, { useState } from 'react';
import { Swords, RefreshCw, LogOut, Check, HeartCrack, Share2, Crown, Award, Coins, ArrowRight, CircleDot, MessageCircle } from 'lucide-react';
import { generateVictoryCardFile } from '@/lib/victoryCardGenerator';

export interface DefeatShowcaseModalProps {
  isOpen: boolean;
  winnerName: string;
  winnerAvatar?: string;
  winnerStones: number;
  loserName: string;
  loserAvatar?: string;
  loserStones: number;
  stakeCoins?: number;
  newBalance?: number;
  is2v2?: boolean;
  isFriendlyRoom?: boolean;
  isTournament?: boolean;
  isTournamentFinal?: boolean;
  tournamentName?: string;
  tournamentBuyIn?: number;
  tournamentTotalPot?: number;
  isRematchPending?: boolean;
  endReason?: string;
  onRequestRevancha: () => void;
  onExitLobby: () => void;
}

export default function DefeatShowcaseModal({
  isOpen,
  winnerName,
  winnerAvatar,
  winnerStones,
  loserName,
  loserAvatar,
  loserStones,
  stakeCoins = 10,
  newBalance,
  is2v2 = false,
  isFriendlyRoom = false,
  isTournament = false,
  isTournamentFinal = false,
  tournamentName,
  tournamentBuyIn = 0,
  tournamentTotalPot = 0,
  isRematchPending = false,
  endReason,
  onRequestRevancha,
  onExitLobby,
}: DefeatShowcaseModalProps) {
  const [copied, setCopied] = useState(false);
  const [shareStatus, setShareStatus] = useState('');
  const [isGeneratingShare, setIsGeneratingShare] = useState(false);

  if (!isOpen) return null;

  const isRunnerUp = isTournament && isTournamentFinal;
  const isSemiFinalLoss = isTournament && !isTournamentFinal;
  const potTotal = isTournament
    ? (tournamentTotalPot > 0 ? tournamentTotalPot : (tournamentBuyIn > 0 ? tournamentBuyIn * 4 : 4000))
    : stakeCoins * (is2v2 ? 4 : 2);
  const displayWinner = winnerName && winnerName !== 'nulo' ? winnerName : 'Rival';
  const displayLoser = loserName && loserName !== 'nulo' ? loserName : 'Tú';
  const displayTourneyName = tournamentName && tournamentName.trim() ? tournamentName.trim() : 'el Torneo';

  const shareText = isRunnerUp
    ? `🥈 ¡Quedé SUBCAMPEÓN en ${displayTourneyName} de El Pericón!\n\nLlegué hasta la Gran Final contra @${displayWinner} (${winnerStones} a ${loserStones} piedras). ¡En el próximo torneo voy por la copa! 🏆\n\nÚnete en https://pericon.lat !`
    : `🎴 ¡Buena partida @${displayWinner}! Te llevaste esta mano en El Pericón (${winnerStones} a ${loserStones} piedras), ¡pero exijo REVANCHA inmediata! ⚔️\n\n¿Tienes el valor de volver a enfrentarme? ¡Acepta el duelo ahora en https://pericon.lat !`;

  const handleShareWhatsApp = async () => {
    setIsGeneratingShare(true);
    setShareStatus('Generando captura...');
    try {
      const file = await generateVictoryCardFile({
        winnerName: displayWinner,
        loserName: displayLoser,
        winnerStones,
        loserStones,
        netEarnings: 0,
        stakeCoins: isTournament ? (tournamentBuyIn || 1000) : stakeCoins,
        totalPot: potTotal,
        newBalance,
        isDefeat: true,
        isRunnerUp,
        isSemiFinalLoss,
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
            title: isRunnerUp ? '¡Subcampeón en El Pericón!' : '¡Exijo revancha en El Pericón!',
            text: shareText,
            files: [file],
          });
          setShareStatus('');
          return;
        }
      }

      // Fallback para PC / navegador sin compartir archivos: descarga la imagen PNG y abre WhatsApp con el link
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
      setShareStatus('Imagen guardada y WhatsApp abierto.');
      setTimeout(() => setShareStatus(''), 3500);
    } catch {
      const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`;
      window.open(url, '_blank', 'noopener,noreferrer');
      setShareStatus('');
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
      <div className="relative w-full max-w-[390px] sm:max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl border-2 border-red-500/70 bg-gradient-to-b from-[#2a0e0a] via-[#1a0806] to-[#0c0403] p-4 sm:p-5 text-center text-white shadow-[0_0_50px_rgba(239,68,68,0.35)] animate-in zoom-in-95 duration-300">
        
        {/* Resplandor áurico carmesí en el fondo */}
        <div className="pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 h-44 w-44 rounded-full bg-red-600/20 blur-3xl" />

        {/* 1. Ícono y Encabezado de Partida Finalizada */}
        <div className="relative z-10 flex flex-col items-center mb-2">
          <div className={`relative flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl border-2 ${
            isRunnerUp
              ? 'bg-gradient-to-br from-slate-300 via-slate-400 to-amber-500 border-amber-200 shadow-[0_0_25px_rgba(250,204,21,0.4)]'
              : 'bg-gradient-to-br from-red-600 via-rose-700 to-amber-900 border-red-300 shadow-[0_0_25px_rgba(225,29,72,0.5)]'
          }`}>
            {isRunnerUp ? (
              <Award className="h-7 w-7 text-slate-950" />
            ) : (
              <HeartCrack className="h-6 w-6 sm:h-7 sm:w-7 text-white animate-pulse" />
            )}
          </div>
          <h1 className={`mt-2 text-xl sm:text-2xl font-black uppercase tracking-wider drop-shadow-[0_2px_8px_rgba(225,29,72,0.7)] ${
            isRunnerUp ? 'text-amber-200' : 'text-rose-300'
          }`}>
            {isRunnerUp
              ? '¡Subcampeón del Torneo!'
              : isSemiFinalLoss
              ? 'Eliminado en Semifinales'
              : 'Partida Finalizada'}
          </h1>
          <p className="text-[11px] sm:text-xs font-bold text-red-300/80 tracking-wide">
            {isRunnerUp
              ? `Gran batalla en la Gran Final ${/^el\s+/i.test(displayTourneyName) ? `del ${displayTourneyName.replace(/^el\s+/i, '')}` : `de ${displayTourneyName}`}`
              : isSemiFinalLoss
              ? `Buen juego en ${displayTourneyName}. ¡Te esperamos en el próximo!`
              : endReason === "TiempoAgotado" || endReason === "TiempoAgotadoRival" 
              ? "⏳ Tiempo de turno agotado"
              : endReason === "Rendicion" 
                ? "🏳️ Abandono de partida" 
                : `💔 @${displayWinner} se llevó la victoria esta vez`}
          </p>
        </div>

        {/* 2. Abanico de Cartas Originales de El Pericón */}
        <div className="relative z-10 mt-3 mb-2 flex flex-col items-center">
          <div className="flex items-center justify-center -space-x-3.5 sm:-space-x-4 h-20 sm:h-24">
            
            {/* 4 de Basto */}
            <div 
              className="relative w-12 sm:w-14 rounded-lg overflow-hidden shadow-xl border border-white/20 transform -rotate-12 translate-y-0.5 opacity-85 hover:scale-105 transition-all duration-200"
              title="4 de Basto"
            >
              <img 
                src="/cards/4_clubs.png" 
                alt="4 de Basto" 
                className="w-full h-auto object-cover" 
              />
            </div>

            {/* El Perico (11 de Basto) - Centro */}
            <div 
              className="relative z-10 w-14 sm:w-16 rounded-lg overflow-hidden shadow-[0_0_20px_rgba(244,63,94,0.5)] border-2 border-rose-400 transform -translate-y-1.5 hover:scale-110 transition-all duration-200"
              title="El Perico (11 de Basto)"
            >
              <div className="absolute top-0.5 right-0.5 bg-red-600 text-[8px] font-black text-white px-1 rounded-sm shadow">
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
              className="relative w-12 sm:w-14 rounded-lg overflow-hidden shadow-xl border border-white/20 transform rotate-12 translate-y-0.5 opacity-85 hover:scale-105 transition-all duration-200"
              title="5 de Oro"
            >
              <img 
                src="/cards/5_gold.png" 
                alt="5 de Oro" 
                className="w-full h-auto object-cover" 
              />
            </div>
          </div>

          {/* Nombres Oficiales */}
          <div className="flex items-center justify-center gap-3 sm:gap-5 mt-0.5 text-[9px] sm:text-[10px] font-black uppercase tracking-wider">
            <span className="text-slate-400">4 de Basto</span>
            <span className="text-rose-300 font-extrabold drop-shadow">El Perico (11♣)</span>
            <span className="text-slate-400">5 de Oro</span>
          </div>
        </div>

        {/* 3. Duelo Frente a Frente */}
        <div className="relative z-10 my-2 rounded-xl border border-red-500/30 bg-black/60 p-2 sm:p-2.5 text-left">
          <div className="text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider text-slate-300 text-center mb-1.5 flex items-center justify-center gap-1">
            <Swords className="h-3 w-3 text-red-400" />
            <span>Resultado del Duelo {is2v2 ? '(2 vs 2)' : '(1 vs 1)'}</span>
          </div>

          <div className="flex items-center justify-between gap-1.5">
            
            {/* Ganador (Rival) */}
            <div className="flex-1 flex flex-col items-center p-1.5 rounded-lg bg-gradient-to-br from-emerald-950/40 to-green-900/30 border border-emerald-500/60 shadow-[0_0_10px_rgba(16,185,129,0.2)]">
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
                ¡Victoria!
              </span>
              <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-black text-yellow-400">
                <CircleDot className="h-3 w-3 text-yellow-400" /> {winnerStones} Piedras
              </span>
            </div>

            {/* Separador VS */}
            <div className="flex flex-col items-center px-0.5">
              <span className="text-sm font-black text-rose-400 drop-shadow">VS</span>
            </div>

            {/* Perdedor (Jugador) */}
            <div className="flex-1 flex flex-col items-center p-1.5 rounded-lg bg-gradient-to-br from-red-950/40 to-rose-900/30 border border-red-500/40">
              <div className="mb-0.5">
                <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-full overflow-hidden border border-rose-500/50 bg-slate-800 flex items-center justify-center">
                  {loserAvatar ? (
                    <img src={loserAvatar} alt={displayLoser} className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-sm">👤</span>
                  )}
                </div>
              </div>
              <span className="max-w-[95px] truncate text-[11px] sm:text-xs font-bold text-slate-200">
                {displayLoser}
              </span>
              <span className="mt-0.5 rounded-md bg-rose-500/20 px-1.5 py-0.2 text-[8px] sm:text-[9px] font-black text-rose-300 border border-rose-400/30 uppercase">
                Derrotado
              </span>
              <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold text-slate-400">
                <CircleDot className="h-3 w-3 text-slate-400" /> {loserStones} Piedras
              </span>
            </div>

          </div>
        </div>

        {/* 4. Resumen de Saldo y Descuento */}
        <div className="relative z-10 mb-2.5 rounded-xl border border-red-500/30 bg-black/60 p-2 sm:p-2.5 text-[11px] sm:text-xs text-slate-300">
          {isTournament ? (
            <>
              <div className="flex justify-between items-center mb-0.5">
                <span className="inline-flex items-center gap-1"><Coins className="h-3.5 w-3.5 text-amber-400" /> Entrada del torneo (ya abonada):</span>
                <span className="font-extrabold text-amber-300">{tournamentBuyIn > 0 ? `${tournamentBuyIn} monedas` : 'Pagada al inscribirte'}</span>
              </div>
              <div className="flex justify-between items-center mb-0.5">
                <span>Pozo del torneo:</span>
                <span className="font-bold text-slate-200">{potTotal} monedas</span>
              </div>
            </>
          ) : (
            <>
              <div className="flex justify-between items-center mb-0.5">
                <span className="inline-flex items-center gap-1"><Coins className="h-3.5 w-3.5 text-amber-400" /> {isFriendlyRoom ? 'Tarifa de sala abonada:' : 'Monedas descontadas:'}</span>
                <span className="font-extrabold text-red-400">-{stakeCoins} monedas</span>
              </div>
              <div className="flex justify-between items-center mb-0.5">
                <span>Pozo total disputado:</span>
                <span className="font-bold text-slate-300">{potTotal} monedas</span>
              </div>
            </>
          )}
          {newBalance !== undefined && (
            <>
              <div className="my-1 h-px bg-white/10" />
              <div className="flex justify-between items-center text-xs sm:text-sm font-black text-amber-300">
                <span>Tu saldo actual:</span>
                <span className="drop-shadow-[0_0_8px_rgba(250,204,21,0.4)]">{newBalance} Monedas</span>
              </div>
            </>
          )}
        </div>

        {/* 5. Botones de Acción */}
        <div className="relative z-10 flex flex-col gap-1.5 sm:gap-2">
          
          {isTournament ? (
            <>
              <button
                onClick={onExitLobby}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 py-2.5 px-3 text-xs sm:text-sm font-black uppercase tracking-wider text-slate-950 shadow-lg active:scale-95 transition-all duration-200 cursor-pointer"
              >
                <ArrowRight className="h-4 w-4" />
                <span>{isRunnerUp ? 'Ver Resultados en la Llave' : 'Ver Llave del Torneo'}</span>
              </button>

              {isRunnerUp && (
                <button
                  onClick={handleShareWhatsApp}
                  className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#25D366] to-[#1ea952] hover:from-[#2ae772] hover:to-[#20b859] py-2 px-3 text-[11px] sm:text-xs font-black uppercase tracking-wider text-white shadow-[0_3px_10px_rgba(37,211,102,0.35)] active:scale-95 transition-all duration-200 cursor-pointer"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" />
                  <span>Compartir Subcampeonato</span>
                </button>
              )}
            </>
          ) : (
            <>
              {/* Botón Pedir Revancha */}
              <button
                onClick={onRequestRevancha}
                disabled={isRematchPending}
                className={`w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-600 via-yellow-600 to-amber-700 hover:from-amber-500 hover:to-yellow-500 py-2.5 px-3 text-xs sm:text-sm font-black uppercase tracking-wider text-white shadow-[0_4px_15px_rgba(217,119,6,0.4)] active:scale-95 transition-all duration-200 ${isRematchPending ? 'opacity-60 cursor-not-allowed' : ''}`}
              >
                <RefreshCw className={`h-4 w-4 ${isRematchPending ? 'animate-spin' : ''}`} />
                <span>{isRematchPending ? 'Esperando Respuesta...' : '¡Exigir Revancha Inmediata!'}</span>
              </button>

              {/* Botón Retar por WhatsApp */}
              <button
                onClick={handleShareWhatsApp}
                disabled={isGeneratingShare}
                className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#25D366] to-[#1ea952] hover:from-[#2ae772] hover:to-[#20b859] py-2 px-3 text-[11px] sm:text-xs font-black uppercase tracking-wider text-white shadow-[0_3px_10px_rgba(37,211,102,0.35)] active:scale-95 transition-all duration-200 disabled:opacity-60"
              >
                <MessageCircle className="h-4 w-4 shrink-0" />
                <span>{isGeneratingShare ? 'Preparando captura...' : 'Retar a Revancha en WhatsApp'}</span>
              </button>
              {shareStatus && (
                <p className="text-[10px] text-emerald-300 font-semibold">{shareStatus}</p>
              )}

              {/* Fila Copiar Enlace y Salir */}
              <div className="grid grid-cols-2 gap-2 mt-0.5">
                <button
                  onClick={handleCopyLink}
                  className="flex items-center justify-center gap-1 rounded-lg bg-white/5 hover:bg-white/10 py-1.5 text-[10px] sm:text-[11px] font-bold text-slate-300 border border-white/10 transition-colors"
                >
                  {copied ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" />
                      <span className="text-emerald-300">¡Copiado!</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="h-3 w-3 text-slate-400" />
                      <span>Copiar Reto</span>
                    </>
                  )}
                </button>

                <button
                  onClick={onExitLobby}
                  className="flex items-center justify-center gap-1 rounded-lg bg-slate-800/90 hover:bg-slate-700/90 py-1.5 text-[10px] sm:text-[11px] font-bold text-slate-300 border border-slate-700 transition-colors"
                >
                  <LogOut className="h-3 w-3 text-slate-400" />
                  <span>Volver al Menú</span>
                </button>
              </div>
            </>
          )}

        </div>

      </div>
    </div>
  );
}
