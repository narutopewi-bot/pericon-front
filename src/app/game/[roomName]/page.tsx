'use client'

import React, { useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMediaQuery } from '@/components/use-media-query';
import { RootState, useAppSelector } from '@/store/store';
import { useDispatch } from 'react-redux';
import { setGamePlayer } from '@/store/slices/gameplayerSlice';
import { useParams } from 'next/navigation';

import { useSignalRContext } from '@/lib/signalrcontext';
import * as signalR from "@microsoft/signalr";
import { Porcion, Trozo, Baraja, isTrumpCard } from "@/lib/library";

import Image from 'next/image';
import Timer from '@/components/timer';
import Stone from '@/components/stone-meter';
import Link from 'next/link';

import Swal from 'sweetalert2';
import 'sweetalert2/src/sweetalert2.scss';
import { playCardSound, playSwooshSound, vibrateDevice, playSynthSound, speakPhrase, playVoiceAudio, stopVoiceAudio, preloadVoiceAudios } from '@/lib/gameEffects';
import { playCardDealSound, playCardDropSound, playCoinWinSound, playCantoSound, isSoundMuted, setSoundMuted, unlockAudioEngine } from '@/lib/soundEffects';
import GameTurnTimer from '@/components/game-turn-timer';
import { GameAnnouncement, AnnouncementData, AnnouncementType } from '@/components/game-announcement';
import { reportAppError } from '@/lib/errorLogger';
import { safeSignalRInvoke } from '@/lib/safeSignalR';
import { WebRTCVoiceManager, VoicePeerState } from '@/lib/webrtcVoiceManager';
import AudioDiagnosticModal from '@/components/audio-diagnostic-modal';
import VictoryShowcaseModal from '@/components/victory-showcase-modal';
import DefeatShowcaseModal from '@/components/defeat-showcase-modal';
import RivalTimeoutModal from '@/components/rival-timeout-modal';
import { Mic, MicOff, Volume2, VolumeX, Copy, Check, Share2, Users } from 'lucide-react';
import styles from './page.module.css';


// Types
interface DataDuel {
  id: number;
  userone: string;
  nameone: string;
  usertwo: string;
  nametwo: string;
  coins: number;
  turn: string;
  flag: boolean;
}

interface Card {
  id: number;
  position: number;
  suit: string;
  number: number;
  image: string;
  playedBy?: 'player' | 'opp';
}

interface Oponent {
  username: string;
  avatar: string;
}

interface GameCard {
  image: any;
}

interface Message {
  game: number
  order: number
  content: string
};

export default function Duel1vs1() {

  const searchParams = useSearchParams();
  const router = useRouter();
  const dispatch = useDispatch();
  const gameplayer = useAppSelector((state: RootState) => state.gameplayer);

  const datos = useRef<DataDuel>({
    id: 0, userone: "", nameone: "", usertwo: "", nametwo: "", coins: 10, turn: "", flag: false
  });

  // Get roomName from the URL (a cambiar)
  const { roomName } = useParams()

  // Game state
  const isDesktop = useMediaQuery('(min-width: 768px)')

  const [showOverlay, setShowOverlay] = React.useState(false)
  const [textOverlay, setTextOverlay] = React.useState('Sample text overlay')
  const [ctaTextOverlay, setCtaTextOverlay] = React.useState('CTA')
  const [ctaLinkOverlay, setCtaLinkOverlay] = React.useState('/')
  const [imageOverlay, setImageOverlay] = React.useState('')

  const playerturn = React.useRef<string>("") // Si eres jugador 1 o 2
  const changeturn = React.useRef<boolean>(true) // Quien lleva el turno intercalado
  const roundturn = React.useRef<boolean>(true) // quien lleva el turno de inicio en ronda
  const switchturn = React.useRef<boolean>(true); // quien lleva el turno de enviar carta 

  const playerown = React.useRef<string>("");
  const playeropp = React.useRef<string>("");
  const pointOne = React.useRef<number>(0);
  const pointTwo = React.useRef<number>(0);

  const pointsown = React.useRef<number>(0);
  const pointsopp = React.useRef<number>(0);
  const [visiblePoints, setVisiblePoints] = useState({ own: 0, opp: 0 });

  // Estados para Pedir (3, 6, 9) y Anuncios visuales
  const [currentStake, setCurrentStake] = useState<number>(1);
  const currentStakeRef = useRef<number>(1);
  const [lastStakeAskedBy, setLastStakeAskedBy] = useState<'player' | 'opp' | null>(null);
  const lastStakeAskedByRef = useRef<'player' | 'opp' | null>(null);

  interface PedirChallengeData {
    challengerName: string;
    targetStake: number;
    rejectReward: number;
    canDoblar: boolean;
    timeLeft: number;
  }
  const [pedirChallenge, setPedirChallenge] = useState<PedirChallengeData | null>(null);

  useEffect(() => { currentStakeRef.current = currentStake; }, [currentStake]);
  useEffect(() => { lastStakeAskedByRef.current = lastStakeAskedBy; }, [lastStakeAskedBy]);

  const [announcement, setAnnouncement] = useState<AnnouncementData | null>(null);
  const announcementTimer = useRef<any>(null);

  const triggerAnnouncement = (data: AnnouncementData, durationMs: number = 2500) => {
    if (announcementTimer.current) clearTimeout(announcementTimer.current);
    setAnnouncement(data);
    announcementTimer.current = setTimeout(() => {
      setAnnouncement(null);
    }, durationMs);
  };

  const [stateown, setStateown] = React.useState<boolean>(true);

  const [partown, setPartown] = React.useState<number>(0);
  const [partopp, setPartopp] = React.useState<number>(0);
  const partownRef = React.useRef<number>(0);
  const partoppRef = React.useRef<number>(0);
  useEffect(() => { partownRef.current = partown; }, [partown]);
  useEffect(() => { partoppRef.current = partopp; }, [partopp]);

  const updatePointsAndTumba = (newOwn: number, newOpp: number) => {
    const oldOwn = pointsown.current;
    const oldOpp = pointsopp.current;

    // Regla de "Tumba de para atrás" (en 8 piedras):
    // Solo se activa de manera decreciente cuando un jugador tiene 9 o más y cae a 8 puntos.
    // Si baja a 7 o menos, se desactiva por completo.
    // Si sube desde 7 a 8 puntos, NO se activa tumba de para atrás.
    if (oldOwn >= 9 && newOwn === 8) {
      partownRef.current = 1;
      setPartown(1);
    } else if (newOwn !== 8) {
      partownRef.current = 0;
      setPartown(0);
    }

    if (oldOpp >= 9 && newOpp === 8) {
      partoppRef.current = 1;
      setPartopp(1);
    } else if (newOpp !== 8) {
      partoppRef.current = 0;
      setPartopp(0);
    }

    pointsown.current = newOwn;
    pointsopp.current = newOpp;
    setVisiblePoints({ own: newOwn, opp: newOpp });
  };

  const [tumbaCountdown, setTumbaCountdown] = useState<number | null>(null);
  const tumbaCountdownTimerRef = useRef<any>(null);
  const [isWaitingOppTumba, setIsWaitingOppTumba] = useState<boolean>(false);
  const [isProcessingMove, setIsProcessingMove] = useState<boolean>(false);
  const isProcessingRef = useRef<boolean>(false);
  const [isReconnecting, setIsReconnecting] = useState<boolean>(false);
  const [pingMs, setPingMs] = useState<number | null>(null);

  // Estado de Tumba activo (en cualquiera de los dos jugadores)
  const isTumbaActive = (visiblePoints.own >= 9 || (partownRef.current === 1 && visiblePoints.own === 8)) ||
                        (visiblePoints.opp >= 9 || (partoppRef.current === 1 && visiblePoints.opp === 8));

  const [selectedCard, setSelectedCard] = React.useState<GameCard>()
  //  const [waitingOpponent, setWaitingOpponent] = React.useState(true)

  // Players
  const user = useAppSelector((state: RootState) => state.gameplayer)
  const [oponent, setOponent] = React.useState<Oponent>({
    username: '',
    avatar: '',
  })

  // Cards
  const [tableCards, setTableCards] = React.useState<Card[]>([])
  const tableCardsRef = useRef<Card[]>([])
  const [playerCards, setPlayerCards] = React.useState<Card[]>([])
  const playerCardsRef = useRef<Card[]>([])
  const lastProcessedCardRef = useRef<string>("")
  const lastHandCardsRef = useRef<string>("")
  const oponentCards = React.useRef<number>(3)

  useEffect(() => {
    tableCardsRef.current = tableCards;
  }, [tableCards]);

  useEffect(() => {
    playerCardsRef.current = playerCards;
  }, [playerCards]);

  /*const [cpEight, setCpEight] = React.useState<Card>({
      id: -1, position: -1, suit: "", number: -1, image: ""
  }); */

  const cpEightRef = useRef<Card>({ id: -1, position: -1, suit: "", number: -1, image: "" });
  const cpownRef = useRef<Card>({ id: -1, position: -1, suit: "", number: -1, image: "" });
  const cpoppRef = useRef<Card>({ id: -1, position: -1, suit: "", number: -1, image: "" });

  // Efecto visual
  const [secondEffect, setSecondEffect] = useState(false);
  const [paramFlag, setParamFlag] = useState<boolean>(true);
  const [paramCards, setParamCards] = useState<Card[]>([]);
  const [numCard, setNumCard] = React.useState<number>(0);
  const [thirdEffect, setThirdEffect] = useState(false);
  const [cardEffect, setCardEffect] = useState(false);
  const [isDealing, setIsDealing] = useState(false);
  const [isReturningToDeck, setIsReturningToDeck] = useState(false);
  const isReturningToDeckRef = useRef(false);
  const [trickWinner, setTrickWinner] = useState<'player' | 'opp' | null>(null);
  const trickWinnerRef = useRef<'player' | 'opp' | null>(null);

  useEffect(() => { isReturningToDeckRef.current = isReturningToDeck; }, [isReturningToDeck]);
  useEffect(() => { trickWinnerRef.current = trickWinner; }, [trickWinner]);

  // Temporizador de 30s por turno y estado de rendición
  const [timeLeft, setTimeLeft] = useState<number>(30);
  const [isMyTurn, setIsMyTurn] = useState<boolean>(false);
  const hasTimedOut = useRef<boolean>(false);

  // Perro guardián (Watchdog) para transiciones de mano en 1 vs 1
  const [isWaitingHandChange1v1, setIsWaitingHandChange1v1] = useState<boolean>(false);
  const isWaitingHandChange1v1Ref = useRef<boolean>(false);
  useEffect(() => { isWaitingHandChange1v1Ref.current = isWaitingHandChange1v1; }, [isWaitingHandChange1v1]);
  const handWatchdogTimerRef = useRef<any>(null);
  const oppTumbaWatchdogRef = useRef<any>(null);
  const processingWatchdogRef = useRef<any>(null);
  const disconnectDebounceTimerRef = useRef<any>(null);
  const trickPauseTimeoutRef = useRef<any>(null);
  const returnDeckTimeoutRef = useRef<any>(null);

  // Sistema de Mofa Criolla (Reacciones visuales y habladas)
  interface ActiveTaunt {
    text: string;
    emoji: string;
    senderName: string;
  }
  const [playerTaunt, setPlayerTaunt] = useState<ActiveTaunt | null>(null);
  const [opponentTaunt, setOpponentTaunt] = useState<ActiveTaunt | null>(null);
  const playerTauntTimer = useRef<any>(null);
  const opponentTauntTimer = useRef<any>(null);
  const [showTauntMenu, setShowTauntMenu] = useState<boolean>(false);
  const [tauntCooldown, setTauntCooldown] = useState<number>(0);

  const TAUNT_PRESETS = [
    { key: 'te_tumbe', text: '¡Te tumbé, papá!', emoji: '🪓' },
    { key: 'mantequilla', text: '¡Qué mantequilla!', emoji: '🧈' },
    { key: 'pide_guapo', text: '¡Pide si eres guapo!', emoji: '🔥' },
    { key: 'perrera', text: "¡Ta' barata la perrera!", emoji: '🐕' },
    { key: 'llora_pues', text: '¡Llora pues!', emoji: '😭' },
    { key: 'sopa', text: '¡Se te enfría la sopa!', emoji: '⏳' },
  ];

  const handleSendTaunt = async (t: { key: string; text: string; emoji: string }) => {
    if (tauntCooldown > 0 || !connection || !idGame.current || idGame.current <= 0) return;
    setShowTauntMenu(false);
    setTauntCooldown(4);
    vibrateDevice([50]);

    try {
      await safeSignalRInvoke(connection, 'SendGameReaction', idGame.current, t.key, t.text, t.emoji);
    } catch (err) {
      console.error('[SendGameReaction error]', err);
    }
  };

  useEffect(() => {
    if (tauntCooldown <= 0) return;
    const timer = setTimeout(() => {
      setTauntCooldown(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearTimeout(timer);
  }, [tauntCooldown]);

  const BOT_NAMES = ['cheo', 'tibisay', 'coromoto', 'el catire', 'rosendo', 'oswaldo', 'joel', 'maría', 'maria', 'gloria', 'la gorda', 'pedro', 'ramón', 'ramon', 'bot_ia', 'pericon'];
  const isOpponentBot = () => {
    let oppCandidate = datos.current?.flag 
      ? (datos.current.nametwo || oponent?.username || '') 
      : (datos.current.nameone || oponent?.username || '');

    let oppUserCandidate = datos.current?.flag
      ? (datos.current.usertwo || '')
      : (datos.current.userone || '');

    if ((!oppCandidate || !oppUserCandidate) && typeof window !== 'undefined') {
      try {
        const raw = searchParams.get('datos');
        if (raw) {
          const parsed = JSON.parse(decodeURIComponent(raw));
          if (!oppCandidate) oppCandidate = parsed.flag ? parsed.nametwo : parsed.nameone;
          if (!oppUserCandidate) oppUserCandidate = parsed.flag ? parsed.usertwo : parsed.userone;
        }
      } catch (e) {}
    }

    if (oppUserCandidate && oppUserCandidate.toUpperCase().startsWith('BOT_')) return true;

    const cleanOpp = (oppCandidate || '').toLowerCase().trim().replace(/^@/, '');
    return BOT_NAMES.includes(cleanOpp) || cleanOpp.startsWith('bot_');
  };

  // Watchdog de seguridad anti-bloqueo: si isProcessingMove permanece true por más de 6 segundos, auto-desbloquear mesa
  useEffect(() => {
    if (!isProcessingMove) {
      if (processingWatchdogRef.current) {
        clearTimeout(processingWatchdogRef.current);
        processingWatchdogRef.current = null;
      }
      return;
    }

    processingWatchdogRef.current = setTimeout(() => {
      console.warn("[Anti-Bloqueo 1v1] isProcessingMove retenido por más de 6s. Liberando mesa automáticamente...");
      isProcessingRef.current = false;
      setIsProcessingMove(false);
    }, 6000);

    return () => {
      if (processingWatchdogRef.current) {
        clearTimeout(processingWatchdogRef.current);
      }
    };
  }, [isProcessingMove]);

  // Control de sonido en vivo y auto-desbloqueo
  const [isSoundMutedState, setIsSoundMutedState] = useState<boolean>(() => isSoundMuted());

  const handleToggleSound = () => {
    const next = !isSoundMutedState;
    setSoundMuted(next);
    setIsSoundMutedState(next);
    if (!next) {
      unlockAudioEngine();
      playSynthSound?.('accept');
    }
  };

  const [showAudioDiagnostic, setShowAudioDiagnostic] = useState(false);

  // Estado del Cuadro de Victoria Épica con Cartas Originales y Presumir en WhatsApp
  const [victoryModalData, setVictoryModalData] = useState<{
    isOpen: boolean;
    winnerName: string;
    winnerAvatar?: string;
    winnerStones: number;
    loserName: string;
    loserAvatar?: string;
    loserStones: number;
    stakeCoins: number;
    isTournament?: boolean;
    isTournamentFinal?: boolean;
    tournamentId?: number;
    tournamentName?: string;
    tournamentBuyIn?: number;
    tournamentTotalPot?: number;
    tournamentCommission?: number;
    tournamentPrize?: number;
    finalReady?: boolean;
  }>({
    isOpen: false,
    winnerName: '',
    winnerStones: 0,
    loserName: '',
    loserStones: 0,
    stakeCoins: 10,
  });

  // Guardia estricta de deduplicación para locuciones de final de partida (evita que se repita la voz)
  const hasPlayedGameOverVoiceRef = useRef<boolean>(false);
  const hasPaidOutRef = useRef<boolean>(false);
  const isGameOverRef = useRef<boolean>(false);
  const hasJoinedFriendlyRef = useRef<boolean>(false);
  const [isRematchPending, setIsRematchPending] = useState<boolean>(false);

  const isTournamentRoom = typeof roomName === 'string' && roomName.startsWith('sala-torneo-');
  const parsedTournamentId = (() => {
    if (!isTournamentRoom || typeof roomName !== 'string') return 0;
    const parts = roomName.split('-');
    const n = parts.length >= 3 ? Number(parts[2]) : 0;
    return Number.isFinite(n) && n > 0 ? n : 0;
  })();
  const isTournamentFinalRoom = isTournamentRoom && typeof roomName === 'string' && roomName.toLowerCase().includes('-final');

  const getTournamentBracketUrl = (tId?: number, focus?: 'final' | 'champion') => {
    const id = tId && tId > 0 ? tId : parsedTournamentId;
    const params = new URLSearchParams({ tournament: 'active' });
    if (id > 0) params.set('tournamentId', String(id));
    if (focus) params.set('focus', focus);
    return `/desk?${params.toString()}`;
  };

  const triggerEpicVictorySequence = (payoutData?: any) => {
    hasPaidOutRef.current = true;
    isGameOverRef.current = true;
    setRivalTimeoutData(prev => ({ ...prev, isOpen: false, isClaiming: false }));

    if (idGame.current && typeof window !== 'undefined' && window.sessionStorage) {
      sessionStorage.setItem(`pericon_finished_game_${idGame.current}`, "true");
    }

    const resolvedIsTournament = Boolean(payoutData?.isTournament ?? isTournamentRoom);
    const resolvedIsTournamentFinal = Boolean(payoutData?.isTournamentFinal ?? (resolvedIsTournament && isTournamentFinalRoom));

    // 1. Narración y efectos de victoria única por partida
    if (!hasPlayedGameOverVoiceRef.current) {
      hasPlayedGameOverVoiceRef.current = true;
      stopVoiceAudio();
      playVoiceAudio(
        'victoria_partida',
        resolvedIsTournamentFinal
          ? "¡Felicitaciones, ganaste el torneo y eres el campeón!"
          : resolvedIsTournament
          ? "¡Felicitaciones! Ganaste la semifinal y pasaste a la Gran Final."
          : "¡Ganaste la partida, fuiste victorioso!"
      );
      playSynthSound?.('win');
      vibrateDevice('winMatch');
    }

    const myName = (user?.name && user.name !== 'nulo')
      ? user.name
      : (payoutData?.winnerName || (datos.current.flag ? datos.current.nameone : datos.current.nametwo) || 'Tú');

    const oppName =
      (payoutData?.rivalName && payoutData.rivalName !== 'Rival' && payoutData.rivalName !== 'Perdedor' && payoutData.rivalName !== 'Ganador')
        ? payoutData.rivalName
        : (payoutData?.loserName && payoutData.loserName !== 'Rival' && payoutData.loserName !== 'Perdedor')
          ? payoutData.loserName
          : (oponent.username && oponent.username !== 'nulo' && oponent.username.toLowerCase() !== 'rival')
            ? oponent.username
            : (datos.current.flag ? datos.current.nametwo : datos.current.nameone) || 'Rival';

    const myStones = visiblePoints.own || pointsown.current || 9;
    const oppStones = visiblePoints.opp || pointsopp.current || 0;
    const coinsBet = payoutData?.bet || datos.current.coins || 10;

    // 2. El cuadro triunfal estético con cartas originales aparece tras la voz y la pausa de carta decisiva
    const hasFinalCardsOnTable = tableCardsRef.current.length >= 3 || trickWinnerRef.current !== null || isProcessingRef.current;
    const modalDelayMs = hasFinalCardsOnTable ? 3800 : 2200;
    setTimeout(() => {
      setVictoryModalData({
        isOpen: true,
        winnerName: myName,
        winnerAvatar: (user as any)?.avatar || '/avatar.png',
        winnerStones: myStones,
        loserName: oppName,
        loserAvatar: oponent.avatar || '/avatar.png',
        loserStones: oppStones,
        stakeCoins: coinsBet,
        isTournament: resolvedIsTournament,
        isTournamentFinal: resolvedIsTournamentFinal,
        tournamentId: payoutData?.tournamentId || parsedTournamentId || undefined,
        tournamentName: payoutData?.tournamentName || undefined,
        tournamentBuyIn: payoutData?.tournamentBuyIn || 0,
        tournamentTotalPot: payoutData?.tournamentTotalPot || 0,
        tournamentCommission: payoutData?.tournamentCommission || 0,
        tournamentPrize: payoutData?.tournamentPrize || payoutData?.winnerPrize || 0,
        finalReady: Boolean(payoutData?.finalReady),
      });
    }, modalDelayMs);
  };

  // Estado del Cuadro de Derrota Épica con Cartas Originales y Revancha
  const [defeatModalData, setDefeatModalData] = useState<{
    isOpen: boolean;
    winnerName: string;
    winnerAvatar?: string;
    winnerStones: number;
    loserName: string;
    loserAvatar?: string;
    loserStones: number;
    stakeCoins: number;
    newBalance?: number;
    endReason?: string;
    isTournament?: boolean;
    isTournamentFinal?: boolean;
    tournamentId?: number;
    tournamentName?: string;
    tournamentBuyIn?: number;
    tournamentTotalPot?: number;
  }>({
    isOpen: false,
    winnerName: '',
    winnerStones: 0,
    loserName: '',
    loserStones: 0,
    stakeCoins: 10,
    newBalance: undefined,
    endReason: undefined,
  });

  // Estado del Modal de Inactividad / Desconexión del Rival (30s o corte de internet)
  const [rivalTimeoutData, setRivalTimeoutData] = useState<{
    isOpen: boolean;
    rivalName: string;
    rivalAvatar?: string;
    reason: 'timeout' | 'disconnect';
    isClaiming: boolean;
  }>({
    isOpen: false,
    rivalName: '',
    reason: 'timeout',
    isClaiming: false,
  });

  const triggerEpicDefeatSequence = (payoutData?: any) => {
    hasPaidOutRef.current = true;
    isGameOverRef.current = true;
    setRivalTimeoutData(prev => ({ ...prev, isOpen: false, isClaiming: false }));

    if (idGame.current && typeof window !== 'undefined' && window.sessionStorage) {
      sessionStorage.setItem(`pericon_finished_game_${idGame.current}`, "true");
    }

    // 1. Narración y efectos de derrota única por partida
    if (!hasPlayedGameOverVoiceRef.current) {
      hasPlayedGameOverVoiceRef.current = true;
      stopVoiceAudio();
      playVoiceAudio('derrota_partida', "Partida finalizada. Tu oponente se llevó la victoria.");
      playSynthSound?.('reject');
      vibrateDevice('tumba');
    }

    const myName = (user?.name && user.name !== 'nulo')
      ? user.name
      : (payoutData?.loserName || (datos.current.flag ? datos.current.nameone : datos.current.nametwo) || 'Tú');

    const oppName =
      (payoutData?.rivalName && payoutData.rivalName !== 'Rival' && payoutData.rivalName !== 'Ganador' && payoutData.rivalName !== 'Perdedor')
        ? payoutData.rivalName
        : (payoutData?.winnerName && payoutData.winnerName !== 'Rival' && payoutData.winnerName !== 'Ganador')
          ? payoutData.winnerName
          : (oponent.username && oponent.username !== 'nulo' && oponent.username.toLowerCase() !== 'rival')
            ? oponent.username
            : (datos.current.flag ? datos.current.nametwo : datos.current.nameone) || 'Rival';

    const myStones = visiblePoints.own || pointsown.current || 0;
    const oppStones = visiblePoints.opp || pointsopp.current || 9;
    const coinsBet = payoutData?.bet || datos.current.coins || 10;

    const resolvedIsTournament = Boolean(payoutData?.isTournament ?? isTournamentRoom);
    const resolvedIsTournamentFinal = Boolean(payoutData?.isTournamentFinal ?? (resolvedIsTournament && isTournamentFinalRoom));

    // 2. El cuadro estético de derrota con cartas oficiales aparece tras la voz y la pausa de carta decisiva
    const hasFinalCardsOnTable = tableCardsRef.current.length >= 3 || trickWinnerRef.current !== null || isProcessingRef.current;
    const modalDelayMs = hasFinalCardsOnTable ? 3800 : 2200;
    setTimeout(() => {
      setDefeatModalData({
        isOpen: true,
        winnerName: oppName,
        winnerAvatar: oponent.avatar || '/avatar.png',
        winnerStones: oppStones,
        loserName: myName,
        loserAvatar: (user as any)?.avatar || '/avatar.png',
        loserStones: myStones,
        stakeCoins: coinsBet,
        newBalance: payoutData?.newBalance,
        endReason: payoutData?.message || undefined,
        isTournament: resolvedIsTournament,
        isTournamentFinal: resolvedIsTournamentFinal,
        tournamentId: payoutData?.tournamentId || parsedTournamentId || undefined,
        tournamentName: payoutData?.tournamentName || undefined,
        tournamentBuyIn: payoutData?.tournamentBuyIn || 0,
        tournamentTotalPot: payoutData?.tournamentTotalPot || 0,
      });
    }, modalDelayMs);
  };

  const handleClaimRivalTimeout = async () => {
    if (rivalTimeoutData.isClaiming) return;
    if (!idGame.current || idGame.current <= 0) return;
    if (isMyTurn || switchturn.current) {
      console.warn("[ClaimTimeout] Reclamo rechazado en cliente: es tu propio turno de juego.");
      setRivalTimeoutData(prev => ({ ...prev, isOpen: false, isClaiming: false }));
      return;
    }
    if (hasPaidOutRef.current || isGameOverRef.current) {
      console.warn("[ClaimTimeout] Reclamo rechazado en cliente: la partida ya concluyó o fue liquidada.");
      setRivalTimeoutData(prev => ({ ...prev, isOpen: false, isClaiming: false }));
      return;
    }
    if (isWaitingOppTumba || tumbaCountdown !== null || isWaitingHandChange1v1 || playerCards.length === 0) {
      console.warn("[ClaimTimeout] Reclamo rechazado en cliente: la mesa está en fase de tumba, reparto o cambio de manos.");
      setRivalTimeoutData(prev => ({ ...prev, isOpen: false }));
      return;
    }
    setRivalTimeoutData(prev => ({ ...prev, isClaiming: true }));
    try {
      if (connection) {
        console.log("[ClaimTimeout] Reclamando victoria por inactividad/desconexión del rival:", idGame.current);
        await safeSignalRInvoke(connection, "ClaimOpponentTimeout1vs1", idGame.current);
      }
    } catch (err) {
      console.error("Error al invocar ClaimOpponentTimeout1vs1:", err);
      setRivalTimeoutData(prev => ({ ...prev, isClaiming: false }));
    }
  };

  const handleRivalTimeoutDetected = () => {
    if (
      isMyTurn ||
      switchturn.current ||
      hasPaidOutRef.current ||
      isGameOverRef.current ||
      hasTimedOut.current ||
      isWaitingHandChange1v1 ||
      isWaitingOppTumba ||
      tumbaCountdown !== null ||
      isProcessingMove ||
      isDealing ||
      isReturningToDeck ||
      trickWinner !== null ||
      playerCards.length === 0 ||
      !idGame.current ||
      idGame.current <= 0
    ) {
      console.log("[RivalTimeout] Detección de inactividad ignorada: la mesa se encuentra en estado protegido o es mi propio turno.");
      return;
    }

    if (isOpponentBot() && connection && idGame.current > 0) {
      console.log("[RivalTimeout] Rival es bot: ejecutando SyncTable1vs1 para rescate proactivo...");
      safeSignalRInvoke(connection, "SyncTable1vs1", idGame.current).catch(() => {});
    }

    const oppName = oponent.username && oponent.username !== 'nulo' ? oponent.username : 'Rival';
    playSynthSound?.('tumba');
    setRivalTimeoutData({
      isOpen: true,
      rivalName: oppName,
      rivalAvatar: oponent.avatar || '/avatar.png',
      reason: 'timeout',
      isClaiming: false,
    });
  };

  // Captura global de excepciones y telemetría automática hacia Railway
  useEffect(() => {
    const handleGlobalError = (event: ErrorEvent) => {
      reportAppError({
        source: 'Game1v1',
        errorMessage: `Uncaught: ${event.message} en ${event.filename}:${event.lineno}`,
        roomName: typeof roomName === 'string' ? roomName : undefined,
        username: user?.name,
        userId: user?.id,
        stackTrace: event.error?.stack
      });
    };

    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reasonMsg = event.reason?.message || String(event.reason || "");
      // Filtrar excepciones benignas de hardware/navegador que no representan errores del código
      if (
        reasonMsg.includes("Failed to start the audio device") ||
        reasonMsg.includes("The play() request was interrupted") ||
        reasonMsg.includes("interrupted by a new load request") ||
        reasonMsg.includes("user aborted a request") ||
        reasonMsg.includes("ResizeObserver loop") ||
        reasonMsg.includes("Permission denied")
      ) {
        console.warn("[Game1v1 UnhandledRejection Ignorado]", reasonMsg);
        return;
      }

      reportAppError({
        source: 'Game1v1',
        errorMessage: `Unhandled Promise: ${reasonMsg}`,
        roomName: typeof roomName === 'string' ? roomName : undefined,
        username: user?.name,
        userId: user?.id,
        stackTrace: event.reason?.stack
      });
    };

    window.addEventListener('error', handleGlobalError);
    window.addEventListener('unhandledrejection', handleUnhandledRejection);

    return () => {
      window.removeEventListener('error', handleGlobalError);
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    };
  }, [roomName, user]);

  // Protección contra recargas o cierres accidentales durante partidas activas
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (idGame.current > 0 && playerCards.length > 0) {
        e.preventDefault();
        e.returnValue = 'Tienes una partida activa en juego. Si sales o actualizas el navegador, perderás la partida y tus monedas.';
        return e.returnValue;
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [playerCards.length]);

  // Blindaje contra el botón Atrás del navegador o gestos móviles
  useEffect(() => {
    const handlePopState = () => {
      if (hasPaidOutRef.current || isGameOverRef.current) {
        console.warn("[Game1v1] Botón Atrás presionado en partida ya finalizada. Redirigiendo al escritorio...");
        router.replace('/desk');
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [router]);

  // El botón de Pedir solo debe habilitarse cuando sea tu turno, tengas cartas, no estés en Tumba,
  // la apuesta no haya llegado a 9 y no hayas pedido tú previamente sin que el rival revire.
  const canPedir = isMyTurn &&
                   !isTumbaActive &&
                   lastStakeAskedBy !== 'player' &&
                   currentStake < 9 &&
                   playerCards.length > 0 &&
                   !isDealing &&
                   !isReturningToDeck &&
                   !isProcessingMove &&
                   !isWaitingOppTumba &&
                   tumbaCountdown === null &&
                   pedirChallenge === null &&
                   trickWinner === null &&
                   pointOne.current < 2 &&
                   pointTwo.current < 2 &&
                   tableCards.length <= 2;



  const handleTurnTimeout1v1 = () => {
    if ((!switchturn.current && !isMyTurn) || isProcessingMove || isDealing || playerCards.length === 0) return;
    let chosen = playerCards[0];
    const currentLifeId = cpEightRef.current?.id ?? -1;
    const isOppLead = roundturn.current === false && switchturn.current === true;
    const isOppTrump = isOppLead && (cpoppRef.current?.id !== undefined && cpoppRef.current.id !== -1)
      ? isTrumpCard(cpoppRef.current.id, currentLifeId)
      : false;
    const playerHasTrump = playerCards.some(c => isTrumpCard(c.id, currentLifeId));
    const isFirstBaza = playerCards.length === 3;
    const hasCincoDeOro = playerCards.some(c => c.id === 4);
    const trumpsCount = playerCards.filter(c => isTrumpCard(c.id, currentLifeId)).length;
    const canDenyCinco = isFirstBaza && hasCincoDeOro && trumpsCount === 1;

    if (isOppTrump && playerHasTrump && !canDenyCinco) {
      const trump = playerCards.find(c => isTrumpCard(c.id, currentLifeId));
      if (trump) chosen = trump;
    }

    handleCardClick(chosen);
  };

  const handleTimeoutForfeit = async () => {
    if (hasTimedOut.current) return;
    hasTimedOut.current = true;
    console.log("[Timeout] Se agotaron los 30s del turno.");
    try {
      if (connection) {
        await safeSignalRInvoke(connection, "TimeoutRound1vs1", {
          game: idGame.current,
          order: 88,
          content: playerown.current
        });
      }
    } catch (error) {
      console.error("Error al notificar tiempo agotado:", error);
    }
  };

  const handleSurrenderClick = () => {
    Swal.fire({
      title: '¿Abandonar la partida?',
      text: 'Si te sales ahora, perderás la partida y tu rival se ganará automáticamente todo lo apostado.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      cancelButtonColor: '#4b5563',
      confirmButtonText: 'Sí, salir y rendirme',
      cancelButtonText: 'Seguir jugando',
      customClass: {
        title: styles.customtitle,
        popup: styles.custompopup
      }
    }).then(async (result) => {
      if (result.isConfirmed) {
        if (connection) {
          try {
            await safeSignalRInvoke(connection, "SurrenderGame1vs1", {
              game: idGame.current,
              order: 99,
              content: playerown.current
            });
          } catch (error) {
            console.error("Error al enviar rendición:", error);
          }
        }
        hasPaidOutRef.current = true;
        isGameOverRef.current = true;
        if (typeof roomName === 'string' && roomName.startsWith('sala-torneo-')) {
          router.replace("/desk?tournament=active");
        } else {
          router.replace("/desk");
        }
      }
    });
  };

  const handleRequestRevancha1vs1 = async () => {
    if (!connection) return;
    if (isRematchPending) return;
    setIsRematchPending(true);
    const myName = user?.name && user.name !== 'nulo' ? user.name : 'Un jugador';
    try {
      Swal.fire({
        title: "🔄 Solicitando Revancha...",
        text: "Esperando respuesta de tu contrincante...",
        icon: "info",
        showConfirmButton: false,
        allowOutsideClick: false,
        customClass: {
          title: styles.customtitle,
          popup: styles.custompopup
        },
        didOpen: () => {
          Swal.showLoading(null);
        }
      });
      await safeSignalRInvoke(connection, "RequestRevancha1vs1", idGame.current, myName);
    } catch (e) {
      console.error("Error al solicitar revancha 1vs1:", e);
      setIsRematchPending(false);
      Swal.fire({
        title: "Error",
        text: "No se pudo enviar la solicitud de revancha.",
        icon: "error",
        confirmButtonColor: "#d97706",
        confirmButtonText: "Aceptar",
        customClass: {
          title: styles.customtitle,
          popup: styles.custompopup
        }
      });
    }
  };

  const handleAnswerPedir = async (action: 'accept' | 'deny' | 'doblar') => {
    if (!pedirChallenge || !connection) return;
    const targetStake = pedirChallenge.targetStake;
    let charTurn = "";
    if (action === 'accept') {
      charTurn = targetStake === 3 ? "2" : (targetStake === 6 ? "5" : "8");
    } else if (action === 'deny') {
      charTurn = targetStake === 3 ? "3" : (targetStake === 6 ? "6" : "9");
    } else if (action === 'doblar') {
      charTurn = targetStake === 3 ? "4" : "7";
      const nextStake = targetStake === 3 ? 6 : 9;
      setCurrentStake(nextStake);
      currentStakeRef.current = nextStake;
      setLastStakeAskedBy('player');
      lastStakeAskedByRef.current = 'player';
    }

    setPedirChallenge(null);

    const dataTurn = playerown.current + " " + playeropp.current + " " + (!roundturn.current == true ? "1 " : "0 ");
    const dato = { game: idGame.current, order: 0, content: dataTurn + charTurn };
    try {
      console.log("Enviando respuesta Answer369Game:", dato);
      await safeSignalRInvoke(connection, "Answer369Game", dato);
    } catch (err) {
      console.error("Error al enviar Answer369Game:", err);
    }
  };

  useEffect(() => {
    preloadVoiceAudios();
  }, []);

  // Cuenta regresiva de 30 segundos por turno (se pausa durante análisis y decisión de Tumba, repartos y transiciones)
  useEffect(() => {
    if (
      isDealing ||
      isReturningToDeck ||
      !hasConnected.current ||
      isWaitingOppTumba ||
      tumbaCountdown !== null ||
      pedirChallenge !== null ||
      isWaitingHandChange1v1 ||
      isProcessingMove ||
      trickWinner !== null ||
      playerCards.length === 0
    ) {
      return;
    }

    const interval = setInterval(() => {
      setTimeLeft(prev => {
        // Sincronización proactiva de mesa: si esperamos por el rival y solo está la vida en la mesa, consultar mesa cada 6s
        if (!isMyTurn && tableCards.length === 1 && (prev === 24 || prev === 18 || prev === 12) && connection && idGame.current > 0) {
          safeSignalRInvoke(connection, "SyncTable1vs1", idGame.current).catch(() => {});
        }

        if (prev <= 1) {
          clearInterval(interval);
          if (isMyTurn && !hasTimedOut.current && !isWaitingOppTumba && tumbaCountdown === null && !isWaitingHandChange1v1 && playerCards.length > 0) {
            handleTurnTimeout1v1();
          } else if (!isMyTurn && !hasTimedOut.current && !isWaitingOppTumba && tumbaCountdown === null && !isWaitingHandChange1v1 && playerCards.length > 0) {
            handleRivalTimeoutDetected();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [
    isMyTurn,
    isDealing,
    isReturningToDeck,
    isWaitingOppTumba,
    tumbaCountdown,
    pedirChallenge,
    isWaitingHandChange1v1,
    isProcessingMove,
    trickWinner,
    playerCards.length
  ]);

  // Cuenta regresiva para responder al Pedir (12 segundos)
  useEffect(() => {
    if (!pedirChallenge) return;

    const interval = setInterval(() => {
      setPedirChallenge(prev => {
        if (!prev) return null;
        if (prev.timeLeft <= 1) {
          clearInterval(interval);
          handleAnswerPedir('accept');
          return null;
        }
        return { ...prev, timeLeft: prev.timeLeft - 1 };
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [pedirChallenge]);

  const [visibleCard, setVisibleCard] = React.useState<boolean[]>([true, true, true])

  // Styles for cards
  const playerCardStyle = (index: number) => {
    switch (index) {
      case 0:
        return 'transform rotate-[-10deg] mt-[-4px] hover:mt-[-8px]'
      case 1:
        return 'transform rotate-[-0deg] mx-[10px] mt-[-10px] hover:mt-[-14px] '
      case 2:
        return 'transform rotate-[10deg] mt-[-4px] hover:mt-[-8px]'
      default:
        return ''
    }
  }

  const oponentCardStyle = (index: number) => {
    switch (index) {
      case 0:
        return 'transform rotate-[-10deg] mt-[-4px]'
      case 1:
        return 'transform rotate-[-0deg] mx-[10px] mt-[-10px]'
      case 2:
        return 'transform rotate-[10deg] mt-[-4px]'
      default:
        return ''
    }
  }

  /// Variables to be used by server .NET Core (signalR)

  const connection = useSignalRContext();
  const hasConnected = React.useRef(false);
  const [played, setPlayed] = React.useState<Message>({
    game: 0, order: 0, content: ''
  });

  // Number of Game (set by server)

  const idGame = React.useRef<number>(0);

  // Estados de Chat de Voz WebRTC P2P en 1 vs 1
  const voiceManagerRef = useRef<WebRTCVoiceManager | null>(null);
  const [isVoiceSupported, setIsVoiceSupported] = useState<boolean>(true);
  const [isMicMuted, setIsMicMuted] = useState<boolean>(false);
  const [isDeafened, setIsDeafened] = useState<boolean>(false);
  const [speakingPeers, setSpeakingPeers] = useState<Record<number, boolean>>({});
  const [voicePeerStates, setVoicePeerStates] = useState<Record<number, VoicePeerState>>({});
  const [localVolume, setLocalVolume] = useState<number>(0);

  // Estados de Sala Privada Amistosa 1 vs 1
  const isFriendlyRoom = typeof roomName === 'string' && roomName.startsWith('sala-');
  const [friendlyRoomState, setFriendlyRoomState] = useState<{
    roomName: string;
    bet: number;
    seats: any[];
    isFull: boolean;
    gameStarted: boolean;
  } | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  const toggleVoiceMute = async () => {
    if (!voiceManagerRef.current) return;
    voiceManagerRef.current.resumeAllAudio();
    const muted = await voiceManagerRef.current.toggleMute();
    setIsMicMuted(muted);
  };

  const toggleDeafenAudio = () => {
    if (!voiceManagerRef.current) return;
    voiceManagerRef.current.resumeAllAudio();
    const deaf = voiceManagerRef.current.toggleDeafen();
    setIsDeafened(deaf);
  };

  const handleCopyFriendlyLink = () => {
    if (typeof window === 'undefined') return;
    navigator.clipboard.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleShareWhatsApp = () => {
    if (typeof window === 'undefined') return;
    const url = encodeURIComponent(window.location.href);
    const text = encodeURIComponent(`🎴 ¡Te desafío a una partida Mano a Mano (1 vs 1) en Pericón con micrófono en vivo! Únete aquí: `);
    window.open(`https://api.whatsapp.com/send?text=${text}${url}`, '_blank');
  };

  // Start of the Game on solitaire mode

  useEffect(() => {
    setOponent({ username: 'Pericon', avatar: '/avatar.png' })
  }, [])

  const AlertMessage = (_title: string, _time: number) => ({
    firstMessage: {
      title: _title,
      showConfirmButton: false,
      timer: _time,
      color: "#ffffff",
      background: "#9d6727",
      allowEscapeKey: false,
      backdrop: true,
      customClass: {
        title: styles.customtitle,
        popup: styles.custompopup
      },
    }
  });

  const AskingQuestion = (_title: string) => ({
    firstMessage: {
      title: _title,
      showConfirmButton: false,
      timer: 4000,
      color: "#ffffff",
      background: "#9d6727",
      allowEscapeKey: false,
      backdrop: true,
      customClass: {
        title: styles.customtitle,
        popup: styles.custompopup
      },
    }
  });

  const Ask369Question = (_title: string) => ({
    firstMessage: {
      title: _title,
      showConfirmButton: true,
      showCancelButton: true,
      showDenyButton: true,
      confirmButtonText: 'Sí',
      denyButtonText: 'No',
      cancelButtonText: 'Doblo',
      timer: 4000,
      color: "#ffffff",
      background: "#9d6727",
      allowEscapeKey: false,
      allowOutsideClick: false,
      timerProgressBar: true,      
      backdrop: true,
      customClass: {
        title: styles.customtitle,
        popup: styles.custompopup
      },
    },
    secondMessage: {
      title: _title,
      showConfirmButton: false,
      timer: 4000,
      color: "#ffffff",
      background: "#9d6727",
      allowEscapeKey: false,
      backdrop: true,
      customClass: {
        title: styles.customtitle,
        popup: styles.custompopup
      },
    }
  });


  //
  // Inicio del Juego, con repartición de cartas colocando el usuario como Mano
  //

  useEffect(() => {
    const runStart = async () => {
      const rejoinParam = searchParams.get('rejoin');
      if (connection && !hasConnected.current && rejoinParam) {
        const rejoinId = Number(rejoinParam);
        if (Number.isFinite(rejoinId) && rejoinId > 0) {
          const isP1 = searchParams.get('isP1') !== '0';
          hasConnected.current = true;
          hasJoinedFriendlyRef.current = true;
          idGame.current = rejoinId;
          datos.current.id = rejoinId;
          datos.current.flag = isP1;
          playerturn.current = isP1 ? "1" : "0";
          setStateown(isP1);
          if (connection.connectionId) {
            playerown.current = connection.connectionId;
          }
          if (typeof window !== 'undefined' && window.history && window.history.replaceState) {
            window.history.replaceState(null, '', `/game/${roomName}`);
          }
          try {
            const myName = user?.name && user.name !== 'nulo' ? user.name : '';
            if (myName) {
              safeSignalRInvoke(connection, "IdentifyPlayer", myName, user?.email || "", user?.coins || 0).catch(() => {});
            }
            await safeSignalRInvoke(connection, "RejoinGame1vs1", rejoinId, isP1);
            await safeSignalRInvoke(connection, "SyncTable1vs1", rejoinId);
          } catch (e) {
            console.error("[RejoinParam] Error al reconectar partida:", e);
            hasConnected.current = false;
          }
          return;
        }
      }

      const deserialized = searchParams.get('datos');
      if (connection && !hasConnected.current && deserialized) {
        try {
          const obj = JSON.parse(decodeURIComponent(deserialized));

          // Blindaje contra reingreso a partidas ya concluidas
          if (typeof window !== 'undefined' && window.sessionStorage) {
            if (sessionStorage.getItem(`pericon_finished_game_${obj.id}`)) {
              console.warn("[Game1v1] Intento de reingresar a partida ya finalizada:", obj.id);
              router.replace('/desk');
              return;
            }
            // Sanitizar la URL para remover los datos del historial
            if (window.history && window.history.replaceState) {
              window.history.replaceState(null, '', `/game/${roomName}`);
            }
          }

          datos.current = obj;
          const turny: string = obj.flag == true ? "1" : "0";
          playerturn.current = turny;
          changeturn.current = false;
          roundturn.current = false;
          switchturn.current = false;
          setIsMyTurn(false);
          setTimeLeft(30);
          hasTimedOut.current = false;
          console.log("runStart. Playerturn: ", playerturn.current);
          setStateown(obj.flag);
          idGame.current = obj.id;

          // Asignar el connectionId vivo si está disponible
          if (connection.connectionId) {
            playerown.current = connection.connectionId;
          } else {
            playerown.current = obj.flag == true ? obj.userone : obj.usertwo;
          }
          playeropp.current = obj.flag == true ? obj.usertwo : obj.userone;

          const myName = obj.flag == true ? obj.nameone : obj.nametwo;
          const oppName = obj.flag == true ? obj.nametwo : obj.nameone;
          if (oppName) {
            setOponent(prev => ({ ...prev, username: oppName }));
          }
          if (myName) {
            try {
              await safeSignalRInvoke(connection, "IdentifyPlayer", myName, gameplayer.email || "", gameplayer.coins || 0);
            } catch (e) {
              console.error("Error al identificar jugador en juego:", e);
            }
          }

          const juego: number = obj.id;
          await safeSignalRInvoke(connection, "GetInitHand", juego, obj.flag);
          hasConnected.current = true;
        } catch (error: any) {
          console.error("Error al iniciar el juego 1vs1:", error);
          reportAppError({
            source: 'Game1v1',
            errorMessage: `Error en runStart 1vs1: ${error?.message || error}`,
            roomName: typeof roomName === 'string' ? roomName : undefined,
            username: user?.name,
            userId: user?.id,
            stackTrace: error?.stack
          });
        }
      }
    };
    runStart();
  }, [searchParams, connection]);

  // Inicialización y ciclo de vida del Chat de Voz WebRTC en 1 vs 1
  useEffect(() => {
    if (!connection) return;

    // Si el rival es un bot virtual, NO solicitar micrófono ni activar WebRTC para no bloquear el altavoz multimedia del celular
    if (isOpponentBot()) {
      console.log('[WebRTC] Rival es un Bot Virtual. Manteniendo WebRTC inactivo para preservar altavoz multimedia.');
      if (voiceManagerRef.current) {
        voiceManagerRef.current.destroy();
        voiceManagerRef.current = null;
      }
      return;
    }

    let isSubscribed = true;
    let vm = voiceManagerRef.current;

    const mySeat = datos.current.flag ? 0 : 1;
    const myName = user?.name && user.name !== 'nulo'
      ? user.name
      : (datos.current.flag ? datos.current.nameone : datos.current.nametwo) || 'Jugador';

    const activeVoiceRoom = idGame.current > 0
      ? `game1vs1_${idGame.current}`
      : (typeof roomName === 'string' ? roomName : 'game1vs1');

    const isNewManager = !vm;
    if (!vm) {
      vm = new WebRTCVoiceManager();
      voiceManagerRef.current = vm;
    }

    // Re-vincular SIEMPRE los callbacks en cada ejecución del efecto (evita cierre congelado isSubscribed)
    vm.onSpeakingChange = (seatIdx, isSpeaking) => {
      if (!isSubscribed) return;
      setSpeakingPeers(prev => ({ ...prev, [seatIdx]: isSpeaking }));
    };

    vm.onLocalVolumeChange = (vol) => {
      if (!isSubscribed) return;
      setLocalVolume(vol);
    };

    vm.onLocalMuteChange = (muted) => {
      if (!isSubscribed) return;
      setIsMicMuted(muted);
      if (muted) setLocalVolume(0);
    };

    vm.onStateChange = (states) => {
      if (!isSubscribed) return;
      setVoicePeerStates({ ...states });
    };

    if (isNewManager) {
      vm.init(activeVoiceRoom, mySeat, myName, connection).then((hasMic) => {
        if (!isSubscribed) return;
        setIsMicMuted(!hasMic);
      });
    } else {
      vm.updateSession(activeVoiceRoom, mySeat, myName, connection);
    }

    if (idGame.current > 0) {
      connection.invoke('JoinVoice1vs1', idGame.current, mySeat).catch(() => {});
      const rivalSeat = mySeat === 0 ? 1 : 0;
      const rivalName = datos.current.flag ? datos.current.nametwo : datos.current.nameone;
      vm.connectToPeer(rivalSeat, rivalName || 'Rival');
    }

    return () => {
      isSubscribed = false;
    };
  }, [connection, idGame.current, datos.current.flag, roomName, oponent?.username]);

  useEffect(() => {
    return () => {
      if (voiceManagerRef.current) {
        voiceManagerRef.current.destroy();
        voiceManagerRef.current = null;
      }
    };
  }, []);

  // Sincronización de Sala Privada Amistosa / Torneo 1 vs 1 (Lobby de espera)
  useEffect(() => {
    if (!connection || !isFriendlyRoom) return;

    const handleRoomUpdate = (data: any) => {
      setFriendlyRoomState(data);
    };

    const handleRoomFull = (data: any) => {
      // Blindaje crítico: si la partida ya inició o ya terminó (Victoria/Derrota visible),
      // JAMÁS mostrar el popup "Sala Llena" ni expulsar al jugador del modal de resultado.
      if (hasPaidOutRef.current || isGameOverRef.current || (idGame.current && idGame.current > 0)) {
        console.warn('[RoomFull1v1] Ignorado porque la partida ya está en curso o finalizada.');
        return;
      }

      const isTourneyError = Boolean(data?.isTournament || isTournamentRoom);
      const isInsufficientCoins = Boolean(data?.isInsufficientCoins);
      Swal.fire({
        title: isInsufficientCoins ? 'Saldo Insuficiente' : (isTourneyError ? 'Mesa de Torneo' : 'Sala Llena'),
        text: data?.message || (isTourneyError
          ? 'Esta partida del torneo aún no inicia o ya concluyó. Revisa la llave para ver tu siguiente cruce.'
          : 'La sala 1 vs 1 ya cuenta con 2 jugadores completos.'),
        icon: isInsufficientCoins ? 'warning' : 'info',
        confirmButtonText: isTourneyError ? 'Ver Llave del Torneo' : 'Regresar',
        confirmButtonColor: '#f59e0b',
        background: '#1a0e06',
        color: '#fff',
      }).then(() => {
        if (isTourneyError) {
          router.replace(getTournamentBracketUrl(data?.tournamentId));
        } else {
          router.replace('/desk');
        }
      });
    };

    connection.on('RoomUpdate1v1', handleRoomUpdate);
    connection.on('RoomFull1v1', handleRoomFull);

    // Invocar JoinRoom1v1 SOLO una vez por sala antes de que inicie/termine la partida.
    // Evita que al actualizarse `user` (monedas/wins tras ganar) se re-ejecute y dispare
    // "Esta partida de torneo no está activa todavía o ya finalizó".
    if (!hasJoinedFriendlyRef.current && !hasPaidOutRef.current && !isGameOverRef.current && !hasConnected.current && (!idGame.current || idGame.current === 0)) {
      hasJoinedFriendlyRef.current = true;
      const myName = user?.name && user.name !== 'nulo' ? user.name : 'Jugador';
      const myUserId = user?.id?.toString() || '';
      const myAvatar = user?.avatarUrl || '';
      const bet = isTournamentRoom ? 0 : 100;
      connection.invoke('JoinRoom1v1', roomName, myName, bet, myUserId, myAvatar).catch((e) => {
        hasJoinedFriendlyRef.current = false;
        console.error('Error en JoinRoom1v1:', e);
      });
    }

    return () => {
      connection.off('RoomUpdate1v1', handleRoomUpdate);
      connection.off('RoomFull1v1', handleRoomFull);
    };
  }, [connection, isFriendlyRoom, isTournamentRoom, roomName, user?.id, user?.name]);

  useEffect(() => {
    if (!connection) return;

    // Manejo de reconexión transparente de SignalR en 1 vs 1
    const handleReconnecting = (error: any) => {
      console.warn("[SignalR 1v1] Reconectando señal de red...", error);
      setIsReconnecting(true);
    };

    const handleReconnected = async (newConnectionId?: string) => {
      console.log("[SignalR 1v1] Reconexión exitosa. Nuevo ID:", newConnectionId);
      setIsReconnecting(false);
      const activeId = newConnectionId || connection.connectionId;
      if (activeId) playerown.current = activeId;
      if (connection && idGame.current > 0) {
        try {
          const myName = user?.name && user.name !== 'nulo'
            ? user.name
            : (datos.current.flag ? datos.current.nameone : datos.current.nametwo);
          if (myName) {
            safeSignalRInvoke(connection, "IdentifyPlayer", myName, user?.email || "", user?.coins || 0).catch(() => {});
          }
          await safeSignalRInvoke(connection, "RejoinGame1vs1", idGame.current, datos.current.flag);
          await safeSignalRInvoke(connection, "SyncTable1vs1", idGame.current);
          setRivalTimeoutData(prev => prev.isOpen ? { ...prev, isOpen: false } : prev);
        } catch (err: any) {
          console.error("Error en RejoinGame1vs1 / SyncTable1vs1 tras reconexión:", err);
        }
      }
    };

    const handleGlobalRestored = (e: any) => {
      console.log("[SignalR 1v1] Evento global pericon:signalr:restored capturado:", e.detail);
      handleReconnected(e.detail?.connectionId);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        if (connection && idGame.current > 0) {
          safeSignalRInvoke(connection, "RejoinGame1vs1", idGame.current, datos.current.flag).catch(() => {});
          safeSignalRInvoke(connection, "SyncTable1vs1", idGame.current).catch(() => {});
        }
      }
    };

    connection.onreconnecting(handleReconnecting);
    connection.onreconnected(handleReconnected);
    window.addEventListener("pericon:signalr:restored", handleGlobalRestored);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleVisibilityChange);

    // Monitoreo periódico de latencia de red (Ping cada 10 segundos)
    let isPingCancelled = false;
    const measurePing = async () => {
      if (connection.state === signalR.HubConnectionState.Connected) {
        const start = performance.now();
        try {
          await connection.invoke("Ping");
          if (!isPingCancelled) {
            const elapsed = Math.round(performance.now() - start);
            setPingMs(elapsed);
          }
        } catch {
          // Si hay microcorte temporal, se mantiene el último estado
        }
      }
    };

    const pingInitialTimer = setTimeout(measurePing, 2000);
    const pingInterval = setInterval(measurePing, 10000);

    connection.on('GameStateSync1vs1', (state: any) => {
      console.log("[GameStateSync1vs1] Sincronización autoritativa recibida:", state);
      if (!state) return;
      hasTimedOut.current = false;
      const prevTurn = switchturn.current;
      const turnChanged = (typeof state.isMyTurn === 'boolean' && state.isMyTurn !== prevTurn);
      const hadLeadBefore = (cpoppRef.current?.id !== undefined && cpoppRef.current.id >= 0);

      setRivalTimeoutData(prev => ({ ...prev, isOpen: false, isClaiming: false }));
      if (typeof state.pointsOwn === 'number' && typeof state.pointsOpp === 'number') {
        updatePointsAndTumba(state.pointsOwn, state.pointsOpp);
      }
      if (typeof state.isMyTurn === 'boolean') {
        setIsMyTurn(state.isMyTurn);
        switchturn.current = state.isMyTurn;
      }
      if (typeof state.currentStake === 'number' && state.currentStake > 0) {
        setCurrentStake(state.currentStake);
        currentStakeRef.current = state.currentStake;
      }

      // Sincronización de La Vida si está disponible
      if (typeof state.lifeCardId === 'number' && state.lifeCardId >= 0) {
        const lifeCard = Baraja(state.lifeCardId, 0);
        cpEightRef.current = lifeCard;
      }

      // Sincronización autoritativa de la mesa y el rol de tiro (Mano vs Pie)
      if (state.hasLeadMove && state.leadMove?.content) {
        const oppParts = state.leadMove.content.split(' ');
        const leadSocket = oppParts[0] || '';
        const leadCardId = parseInt(oppParts[2] || '-1');
        const isOwnLead = (Boolean(leadSocket) && Boolean(connection?.connectionId) && leadSocket === connection.connectionId) || state.isOpponentLead === false;

        if (isOwnLead) {
          // La carta en mesa es NUESTRA propia salida (Mano): NO convertirla en carta del rival
          if (!isNaN(leadCardId) && leadCardId >= 0) {
            const ownLeadCard: Card = { ...Baraja(leadCardId, 0), playedBy: 'player' };
            cpownRef.current = ownLeadCard;
            cpoppRef.current = { id: -1, position: -1, suit: "", number: -1, image: "" };
            if (tableCardsRef.current.length < 3 && trickWinnerRef.current === null) {
              setTableCards([cpEightRef.current, ownLeadCard]);
            }
          }
          roundturn.current = true;
          setIsMyTurn(false);
          switchturn.current = false;
        } else {
          if (leadSocket) playeropp.current = leadSocket;
          const oppCardAlreadyInHand = !isNaN(leadCardId) && leadCardId >= 0 && (
            playerCardsRef.current.some(c => c.id === leadCardId) ||
            cpEightRef.current.id === leadCardId
          );
          if (oppCardAlreadyInHand) {
            console.warn(`[AntiDuplicate][GameStateSync1vs1] Descartando carta del rival ${leadCardId} porque ya está en mano o es La Vida.`);
          } else {
            if (!isNaN(leadCardId) && leadCardId >= 0) {
              const oppCard: Card = { ...Baraja(leadCardId, 0), playedBy: 'opp' };
              cpoppRef.current = oppCard;
              if (tableCardsRef.current.length < 3 && trickWinnerRef.current === null) {
                setTableCards([cpEightRef.current, oppCard]);
              }
            }
            roundturn.current = false; // Hay carta del rival en mesa: me toca responder (Pie)
            // BLINDAJE: Si hay una carta del rival esperando en la mesa, SIEMPRE me toca responder
            setIsMyTurn(true);
            switchturn.current = true;
            if (!hadLeadBefore) {
              setTimeLeft(30);
            }
          }
        }
      } else {
        // NO borrar la mesa si hay cartas decisivas o una baza en pausa visual
        const isShowingTrickResult = trickWinnerRef.current !== null || isReturningToDeckRef.current || isProcessingRef.current || tableCardsRef.current.length >= 3 || Boolean(state.isHandTransitioning);
        if (!isShowingTrickResult) {
          cpoppRef.current = { id: -1, position: -1, suit: "", number: -1, image: "" };
          cpownRef.current = { id: -1, position: -1, suit: "", number: -1, image: "" };
          setTableCards([cpEightRef.current]);
        }
        if (state.isMyTurn) {
          roundturn.current = true; // Si es mi turno y la mesa está vacía, soy Mano (Orden 82)
        }
        if (turnChanged) {
          setTimeLeft(30);
        }
      }

      // Sincronización de cartas: Si el jugador perdió las cartas (pantalla en blanco o refresh),
      // restaurar exactamente las mismas cartas que tiene en mano según el servidor (sin reiniciar)
      if (playerCardsRef.current.length === 0 && Array.isArray(state.remainingCardIds) && state.remainingCardIds.length > 0) {
        console.log("[GameStateSync1vs1] Restaurando exactamente las mismas cartas vivas:", state.remainingCardIds);
        const restored = state.remainingCardIds.map((cid: number, idx: number) => Baraja(cid, idx));
        playerCardsRef.current = restored;
        setPlayerCards(restored);
      }

      setRivalTimeoutData(prev => prev.isOpen ? { ...prev, isOpen: false } : prev);
      setIsProcessingMove(false);
      isProcessingRef.current = false;
    });

    connection.on('OpponentConnectionUpdated', (data: any) => {
      console.log("[OpponentConnectionUpdated] Socket del rival actualizado:", data);
      if (data?.newConnectionId) {
        playeropp.current = data.newConnectionId;
      }
    });

    connection.on('OpponentReconnected1vs1', (data: any) => {
      console.log("[OpponentReconnected1vs1] El rival reconectó:", data);
      if (disconnectDebounceTimerRef.current) {
        clearTimeout(disconnectDebounceTimerRef.current);
        disconnectDebounceTimerRef.current = null;
      }
      if (data?.opponentConnectionId) {
        playeropp.current = data.opponentConnectionId;
      }
      setRivalTimeoutData(prev => ({ ...prev, isOpen: false }));
    });

    connection.on('OpponentDisconnectedNotice1vs1', (data: any) => {
      console.log("[OpponentDisconnectedNotice1vs1] El rival se desconectó. Iniciando gracia...", data);
      const myActiveId = connection?.connectionId || playerown.current;
      if (data?.disconnectedConnectionId && myActiveId && data.disconnectedConnectionId === myActiveId) {
        console.warn("[OpponentDisconnectedNotice1vs1] Ignorando aviso: corresponde a mi propio socket anterior.");
        return;
      }
      if (disconnectDebounceTimerRef.current) clearTimeout(disconnectDebounceTimerRef.current);
      disconnectDebounceTimerRef.current = setTimeout(() => {
        if (hasPaidOutRef.current || isGameOverRef.current) return;
        playSynthSound?.('tumba');
        const oppName = data?.disconnectedPlayerName || oponent.username || 'Rival';
        setRivalTimeoutData({
          isOpen: true,
          rivalName: oppName,
          rivalAvatar: oponent.avatar || '/avatar.png',
          reason: 'disconnect',
          isClaiming: false,
        });
      }, 4000);
    });

    // Inicio de partida 1vs1 desde salas privadas o emparejamiento
    connection.on('MatchFound', async (msg: Message) => {
      console.log('[MatchFound 1v1] Partida iniciada:', msg);
      if (msg.order === 99 && msg.content) {
        const parts = msg.content.split('|');
        const [p1, n1, p2, n2, flagStr] = parts;
        const isFlag = flagStr === '1';

        const obj: DataDuel = {
          id: msg.game,
          userone: p1,
          nameone: n1,
          usertwo: p2,
          nametwo: n2,
          coins: 10,
          turn: '',
          flag: isFlag
        };
        datos.current = obj;
        idGame.current = msg.game;
        playerturn.current = isFlag ? '1' : '0';
        changeturn.current = false;
        roundturn.current = false;
        switchturn.current = false;
        setIsMyTurn(false);
        setTimeLeft(30);
        hasTimedOut.current = false;
        setStateown(isFlag);

        if (connection.connectionId) {
          playerown.current = connection.connectionId;
        } else {
          playerown.current = isFlag ? p1 : p2;
        }
        playeropp.current = isFlag ? p2 : p1;

        const myName = isFlag ? n1 : n2;
        const oppName = isFlag ? n2 : n1;
        setOponent(prev => ({ ...prev, username: oppName }));

        if (myName) {
          connection.invoke('IdentifyPlayer', myName, gameplayer.email || '', gameplayer.coins || 0).catch(() => {});
        }

        await safeSignalRInvoke(connection, 'GetInitHand', msg.game, isFlag);
        hasConnected.current = true;

        // Conectar canal de voz WebRTC solo si el rival es un humano real
        const oppLower = (oppName || '').toLowerCase().trim();
        const isBotOpp = (playeropp.current && playeropp.current.toUpperCase().startsWith('BOT_')) || BOT_NAMES.includes(oppLower) || oppLower.startsWith('bot_');
        if (!isBotOpp) {
          const mySeat = isFlag ? 0 : 1;
          const rivalSeat = isFlag ? 1 : 0;
          connection.invoke('JoinVoice1vs1', msg.game, mySeat).catch(() => {});
          if (voiceManagerRef.current) {
            voiceManagerRef.current.updateSession(`game1vs1_${msg.game}`, mySeat, myName, connection);
            voiceManagerRef.current.connectToPeer(rivalSeat, oppName);
          }
        } else {
          console.log('[MatchFound] Oponente es Bot virtual. Omitiendo WebRTC para preservar altavoz multimedia.');
        }
      }
    });

    connection.on('setInitHand', (modelo: Message) => {
      setIsWaitingHandChange1v1(false);
      if (handWatchdogTimerRef.current) clearTimeout(handWatchdogTimerRef.current);
      lastHandCardsRef.current = modelo.content;
      playCardDealSound();
      execHand(modelo, false);
    });

    connection.on('setChangeHand', (modelo: Message) => {
      setIsWaitingHandChange1v1(false);
      if (handWatchdogTimerRef.current) clearTimeout(handWatchdogTimerRef.current);

      // Si el jugador ya tiene cartas vivas en mano y es la misma mano que ya se está jugando,
      // NUNCA reiniciar sus cartas a 3 (mantener exactamente las mismas cartas que tiene):
      if (playerCardsRef.current.length > 0 && lastHandCardsRef.current === modelo.content) {
        console.log("[setChangeHand] Bloqueo de reinicio redundante: Se mantienen las mismas cartas activas.");
        return;
      }

      lastHandCardsRef.current = modelo.content;
      execHand(modelo, true);
    });

    connection.on('GameHandUpdated1vs1', (data: any) => {
      console.log("[GameHandUpdated1vs1] Respaldo grupal de mano recibido:", data);
      setIsWaitingHandChange1v1(false);
      if (handWatchdogTimerRef.current) clearTimeout(handWatchdogTimerRef.current);
      const isPlayerOne = (datos.current.flag === true);
      const isMyTurn = isPlayerOne ? (data.handStarter === 1) : (data.handStarter === 2);
      const expectedContent = `${data.handCards}-${isMyTurn ? "1" : "0"}-${data.pointsOne}-${data.pointsTwo}`;

      if (playerCardsRef.current.length === 0 && data?.handCards && lastHandCardsRef.current !== expectedContent) {
        lastHandCardsRef.current = expectedContent;
        const sentence: Message = {
          game: data.game,
          order: 87,
          content: expectedContent
        };
        execHand(sentence, true);
      }
    });

    return () => {
      isPingCancelled = true;
      clearTimeout(pingInitialTimer);
      clearInterval(pingInterval);
      if (disconnectDebounceTimerRef.current) clearTimeout(disconnectDebounceTimerRef.current);
      window.removeEventListener("pericon:signalr:restored", handleGlobalRestored);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleVisibilityChange);
      connection.off('OpponentConnectionUpdated');
      connection.off('OpponentReconnected1vs1');
      connection.off('OpponentDisconnectedNotice1vs1');
      connection.off('GameStateSync1vs1');
      connection.off('MatchFound');
      connection.off('setInitHand');
      connection.off('setChangeHand');
      connection.off('GameHandUpdated1vs1');
    };
  }, [connection]);

  useEffect(() => {
    if (!connection) return;
    connection.on('TumbaPassedNotice', (data: any) => {
      console.log("[TumbaPassedNotice] Recibido:", data);
      if (oppTumbaWatchdogRef.current) {
        clearTimeout(oppTumbaWatchdogRef.current);
        oppTumbaWatchdogRef.current = null;
      }
      setIsWaitingOppTumba(false);
      isProcessingRef.current = false;
      setIsProcessingMove(false);
      if (tumbaCountdownTimerRef.current) clearInterval(tumbaCountdownTimerRef.current);
      setTumbaCountdown(null);
      try { Swal.close(); } catch (_) {}

      const p1 = parseInt(data.pointsOne);
      const p2 = parseInt(data.pointsTwo);
      if (!isNaN(p1) && !isNaN(p2)) {
        if (datos.current.flag) {
          updatePointsAndTumba(p1, p2);
        } else {
          updatePointsAndTumba(p2, p1);
        }
      }

      if (data.passedByMe) {
        playVoiceAudio('pasaste_en_tumba', "Pasaste en Tumba. Menos una piedra.");
      } else {
        playVoiceAudio('rivales_pasaron_tumba', "¡Los rivales pasaron en Tumba! Más una piedra.");
      }
      triggerAnnouncement({
        type: 'tumba',
        title: data.passedByMe ? 'PASASTE EN TUMBA' : '¡EL RIVAL PASÓ EN TUMBA!',
        subtitle: data.message,
        badge: data.passedByMe ? '-1 PIEDRA' : '+1 PIEDRA'
      }, 3000);
    });

    connection.on('TumbaAcceptedNotice', (data: any) => {
      console.log("[TumbaAcceptedNotice] Recibido:", data);
      if (oppTumbaWatchdogRef.current) {
        clearTimeout(oppTumbaWatchdogRef.current);
        oppTumbaWatchdogRef.current = null;
      }
      setIsWaitingOppTumba(false);
      isProcessingRef.current = false;
      setIsProcessingMove(false);
      setTimeLeft(30);
      hasTimedOut.current = false;
      triggerAnnouncement({
        type: 'tumba',
        title: '¡RIVAL ACEPTÓ JUGAR!',
        subtitle: 'La mano de Tumba está en juego. ¡A jugar!',
        badge: 'MANO EN JUEGO'
      }, 2500);
      playVoiceAudio('mano_tumba_aceptada', "¡Aceptaron jugar la mano de Tumba!");
    });

    return () => {
      connection.off('TumbaPassedNotice');
      connection.off('TumbaAcceptedNotice');
    };
  }, [connection]);


  const execHand = async (modelo: Message, bandera: boolean) => {
    console.log("Modelo: ", modelo);
    setIsWaitingHandChange1v1(false);
    if (handWatchdogTimerRef.current) {
      clearTimeout(handWatchdogTimerRef.current);
      handWatchdogTimerRef.current = null;
    }
    isProcessingRef.current = false;
    setIsProcessingMove(false);
    setIsWaitingOppTumba(false);
    if (oppTumbaWatchdogRef.current) {
      clearTimeout(oppTumbaWatchdogRef.current);
      oppTumbaWatchdogRef.current = null;
    }
    if (tumbaCountdownTimerRef.current) {
      clearInterval(tumbaCountdownTimerRef.current);
      tumbaCountdownTimerRef.current = null;
    }
    setTumbaCountdown(null);

    setPlayed(modelo);
    idGame.current = modelo.game; 
    pointOne.current = 0; 
    pointTwo.current = 0;
    const cpOne: Card = Baraja(Porcion(modelo.content, 0), 0);
    const cpTwo: Card = Baraja(Porcion(modelo.content, 1), 1);
    const cpThree: Card = Baraja(Porcion(modelo.content, 2), 2);
    const cpFour: Card = Baraja(Porcion(modelo.content, 3), 0);
    const cpFive: Card = Baraja(Porcion(modelo.content, 4), 1);
    const cpSix: Card = Baraja(Porcion(modelo.content, 5), 2);
    const cpSeven: Card = Baraja(Porcion(modelo.content, 6), 0);
    const turno: boolean = (Porcion(modelo.content, 7) == 1 ? true : false);
    const p1Raw = Porcion(modelo.content, 8);
    const p2Raw = Porcion(modelo.content, 9);
    if (!isNaN(p1Raw) && !isNaN(p2Raw)) {
      if (datos.current.flag == true) {
        updatePointsAndTumba(p1Raw, p2Raw);
      } else {
        updatePointsAndTumba(p2Raw, p1Raw);
      }
    }

    setIsDealing(true);
    playCardSound();
    setTimeout(() => {
      setIsDealing(false);
    }, 1200);


    // 1. Asignación de cartas según la identidad del jugador (Player 1 o Player 2):
    const isPlayerOne = (datos.current.flag === true);
    const myHandCards = isPlayerOne
      ? [cpOne, cpTwo, cpThree]
      : [cpFour, cpFive, cpSix];
    playerCardsRef.current = myHandCards;
    lastProcessedCardRef.current = "";
    setPlayerCards(myHandCards);

    // 2. Asignación del turno de salida de la ronda según 'turno':
    if (turno === true) {
      changeturn.current = true;
      roundturn.current = true;
      switchturn.current = true;
      setIsMyTurn(true);
    } else {
      changeturn.current = false;
      roundturn.current = false;
      switchturn.current = false;
      setIsMyTurn(false);
    }
    setTimeLeft(30);
    hasTimedOut.current = false;
    cpownRef.current = { id: -1, position: -1, suit: "", number: -1, image: "" };
    cpoppRef.current = { id: -1, position: -1, suit: "", number: -1, image: "" };
    setCurrentStake(1);
    currentStakeRef.current = 1;
    setLastStakeAskedBy(null);
    lastStakeAskedByRef.current = null;
    oponentCards.current = 3;
    pointOne.current = 0;
    pointTwo.current = 0;
    setTableCards([cpSeven]);
    cpEightRef.current = cpSeven;

    // Reglas oficiales de La Tumba y Obligado
    const playerInTumba = (pointsown.current >= 9 || (partownRef.current === 1 && pointsown.current === 8));
    const oppInTumba = (pointsopp.current >= 9 || (partoppRef.current === 1 && pointsopp.current === 8));
    const isObligado = playerInTumba && oppInTumba;

    if (isObligado) {
      setIsWaitingOppTumba(false);
      isProcessingRef.current = false;
      setIsProcessingMove(false);
      triggerAnnouncement({
        type: 'tumba',
        title: '¡ESTADO OBLIGADO!',
        subtitle: '¡Mano definitiva! Quien gane 2 de 3 bazas gana el juego',
        badge: 'ÚLTIMA MANO'
      }, 3500);
      playVoiceAudio('obligado', "¡Obligado! Quien gane esta mano, gana la partida.");
      vibrateDevice('tumba');
      playSynthSound('tumba');
    } else if (playerInTumba) {
      setIsWaitingOppTumba(false);
      isProcessingRef.current = true;
      setIsProcessingMove(true);

      triggerAnnouncement({
        type: 'tumba',
        title: '¡ESTÁS EN TUMBA!',
        subtitle: 'Analiza tus 3 cartas y La Vida. Tienes 10 segundos.',
        badge: 'TUMBA: 10 SEGUNDOS'
      }, 3500);
      playVoiceAudio('estas_en_tumba', "¡Estás en tumba! Analiza tus cartas y la vida.");
      vibrateDevice('tumba');
      playSynthSound('tumba');

      if (tumbaCountdownTimerRef.current) clearInterval(tumbaCountdownTimerRef.current);
      let count = 10;
      setTumbaCountdown(count);

      tumbaCountdownTimerRef.current = setInterval(() => {
        count -= 1;
        if (count > 0) {
          setTumbaCountdown(count);
        } else {
          if (tumbaCountdownTimerRef.current) clearInterval(tumbaCountdownTimerRef.current);
          setTumbaCountdown(null);

          let tumbaTimerInterval: any;
          Swal.fire({
            title: "¿Deseas jugar esta ronda en TUMBA?",
            html: `
              <p style="font-size: 13px; color: #fde68a; margin-bottom: 8px;">
                Si aceptas y pierdes, se te restarán 3 piedras. Si rechazas, se te resta 1 piedra y se le suma al contrario.
              </p>
              <div style="background: rgba(239,68,68,0.2); border: 1px solid rgba(239,68,68,0.4); border-radius: 8px; padding: 6px; font-size: 12px; color: #fca5a5; font-weight: bold;">
                Auto-ingreso a la mano en: <strong id="tumba-swal-timer" style="color: #ef4444; font-size: 14px;">8</strong>s
              </div>
            `,
            icon: "warning",
            showCancelButton: true,
            confirmButtonText: "Sí, acepto jugar",
            cancelButtonText: "No, paso esta mano",
            confirmButtonColor: "#22c55e",
            cancelButtonColor: "#ef4444",
            allowOutsideClick: false,
            allowEscapeKey: false,
            timer: 8000,
            timerProgressBar: true,
            didOpen: () => {
              const timerEl = document.getElementById("tumba-swal-timer");
              tumbaTimerInterval = setInterval(() => {
                if (timerEl) {
                  const left = Math.ceil((Swal.getTimerLeft() || 0) / 1000);
                  timerEl.textContent = left.toString();
                }
              }, 100);
            },
            willClose: () => {
              if (tumbaTimerInterval) clearInterval(tumbaTimerInterval);
            },
            customClass: {
              title: styles.customtitle,
              popup: styles.custompopup
            }
          }).then(async (result) => {
            const autoAcceptedByTimer = result.dismiss === Swal.DismissReason.timer;
            if (result.isConfirmed || autoAcceptedByTimer) {
              triggerAnnouncement({
                type: 'tumba',
                title: '¡A JUGAR EN TUMBA!',
                subtitle: autoAcceptedByTimer ? 'Auto-ingreso a la mano por tiempo' : (turno ? 'Te toca salir a ti' : 'El rival sale primero'),
                badge: 'MANO DE TUMBA'
              }, 2000);
              isProcessingRef.current = false;
              setIsProcessingMove(false);
              setTimeLeft(30);
              hasTimedOut.current = false;
              if (connection) {
                try {
                  await safeSignalRInvoke(connection, "AcceptTumba1vs1", {
                    game: idGame.current,
                    order: 88,
                    content: playerown.current
                  });
                } catch (e) {
                  console.error("Error al enviar AcceptTumba1vs1:", e);
                }
              }
            } else if (result.dismiss === Swal.DismissReason.cancel) {
              isProcessingRef.current = false;
              setIsProcessingMove(false);
              setIsWaitingOppTumba(false);
              if (oppTumbaWatchdogRef.current) {
                clearTimeout(oppTumbaWatchdogRef.current);
                oppTumbaWatchdogRef.current = null;
              }
              playVoiceAudio('pasaste_en_tumba', "Pasaste en Tumba. Menos una piedra.");
              vibrateDevice('reject');
              playSynthSound('reject');
              if (connection) {
                try {
                  await safeSignalRInvoke(connection, "PassTumba1vs1", {
                    game: idGame.current,
                    order: 89,
                    content: playerown.current
                  });
                } catch (e) {
                  console.error("Error al enviar PassTumba1vs1:", e);
                }
              }
            }
          });
        }
      }, 1000);
    } else if (oppInTumba) {
      triggerAnnouncement({
        type: 'tumba',
        title: '¡EL RIVAL ESTÁ EN TUMBA!',
        subtitle: 'Tu contrincante está analizando sus cartas (10s)...',
        badge: 'Rival en Tumba'
      }, 3500);
      playVoiceAudio('estas_en_tumba', "¡Los rivales están en tumba!");
      vibrateDevice('tumba');
      playSynthSound('tumba');
      setIsWaitingOppTumba(true);
      setTimeLeft(30);
      hasTimedOut.current = false;

      // Watchdog de seguridad sincronizado: desbloqueo seguro si el rival tarda en responder
      if (oppTumbaWatchdogRef.current) clearTimeout(oppTumbaWatchdogRef.current);
      oppTumbaWatchdogRef.current = setTimeout(() => {
        setIsWaitingOppTumba(prev => {
          if (prev) {
            console.warn("[Watchdog Tumba 1v1] Tiempo de espera del rival agotado (12s). Desbloqueando mesa...");
            setTimeLeft(30);
            hasTimedOut.current = false;
            isProcessingRef.current = false;
            setIsProcessingMove(false);
            return false;
          }
          return false;
        });
      }, 12000);
    } else {
      setIsWaitingOppTumba(false);
      if (oppTumbaWatchdogRef.current) {
        clearTimeout(oppTumbaWatchdogRef.current);
        oppTumbaWatchdogRef.current = null;
      }
      isProcessingRef.current = false;
      setIsProcessingMove(false);
    }
  };


  const handleCardClick = async (cardZero: Card) => {
    if (!connection || isDealing || isReturningToDeck || isProcessingMove || isProcessingRef.current || isWaitingOppTumba || tumbaCountdown !== null) return;

    if (connection.state !== signalR.HubConnectionState.Connected) {
      if (connection.state === signalR.HubConnectionState.Reconnecting) {
        Swal.fire({
          title: "Reconectando señal...",
          text: "Se detectó un cambio en tu conexión móvil. Tu turno está protegido; por favor espera un momento.",
          icon: "info",
          toast: true,
          position: "top",
          timer: 3000,
          showConfirmButton: false
        });
      }
      return;
    }

    // Bloqueo inmediato anti-doble clic
    isProcessingRef.current = true;
    setIsProcessingMove(true);

    // Watchdog de seguridad anti-congelamiento: si en 4 segundos no hay respuesta del servidor, desbloquear UI
    setTimeout(() => {
      if (isProcessingRef.current) {
        console.warn("[Anti-Freeze Watchdog] Liberando bloqueo isProcessingMove tras 4 segundos sin respuesta del servidor.");
        isProcessingRef.current = false;
        setIsProcessingMove(false);
      }
    }, 4000);

    try {
      unlockAudioEngine();
      playCardDropSound();
      playCardSound();
      setSelectedCard(cardZero);

      let dato: Message = { game: 0, order: 0, content: "" };
      let numOrder: number = 0;
      let strMessage: string = "";
      cpownRef.current = cardZero;
      if (connection?.connectionId) {
        playerown.current = connection.connectionId;
      }

      const activeOwnId = (connection?.connectionId || playerown.current || "p1").trim();
      const activeOppId = (playeropp.current || "p2").trim();
      const currentLifeId = (cpEightRef.current?.id !== undefined && cpEightRef.current.id >= 0)
        ? cpEightRef.current.id
        : (tableCards.length > 0 && tableCards[0]?.id !== undefined && tableCards[0].id >= 0 ? tableCards[0].id : 0);
      const turnFlagStr = (!roundturn.current == true ? "1" : "0");

      // DETERMINACIÓN INFALIBLE: ¿Es jugada de salida (Mano/82) o de respuesta (Pie/83)?
      // Solo es respuesta si realmente existe una carta del rival sobre la mesa, o si roundturn es explícitamente false
      const hasOppCardOnTable = (cpoppRef.current?.id !== undefined && cpoppRef.current.id >= 0) &&
                                (tableCards.length > 1 && tableCards[1]?.id !== undefined && tableCards[1].id >= 0);
      const isResponding = hasOppCardOnTable || (roundturn.current === false);

      const canPlay = switchturn.current == true || isMyTurn == true;
      if (canPlay) {
        switchturn.current = true;
        if (!isResponding) {
          // JUGADA DE SALIDA (MANO - ORDEN 82)
          numOrder = 82;
          roundturn.current = true;
          strMessage = `${activeOwnId} ${activeOppId} ${cardZero.id} ${turnFlagStr}`;
          dato = { game: idGame.current, order: numOrder, content: strMessage };
          setTableCards([cpEightRef.current, { ...cpownRef.current, playedBy: 'player' }]);
          switchturn.current = false;
          setIsMyTurn(false);
          setTimeLeft(30);
          hasTimedOut.current = false;
        } else {
          // JUGADA DE RESPUESTA (PIE - ORDEN 83)
          const leadCardId = (cpoppRef.current?.id !== undefined && cpoppRef.current.id >= 0)
            ? cpoppRef.current.id
            : (tableCards.length > 1 && tableCards[1]?.id !== undefined && tableCards[1].id >= 0 ? tableCards[1].id : 0);

          // Regla del Pelao: Si el rival salió con triunfo y tenemos triunfos, obligatorio tirar triunfo (salvo excepción del 5 de Oro en 1ra baza)
          const isOppTrump = (leadCardId >= 0)
            ? isTrumpCard(leadCardId, currentLifeId)
            : false;
          const playerHasTrump = playerCards.some(c => isTrumpCard(c.id, currentLifeId));
          const isFirstBaza = playerCards.length === 3;
          const hasCincoDeOro = playerCards.some(c => c.id === 4);
          const trumpsCount = playerCards.filter(c => isTrumpCard(c.id, currentLifeId)).length;
          const canDenyCinco = isFirstBaza && hasCincoDeOro && trumpsCount === 1;

          // Solo aplica si el jugador tiene MÁS de 1 carta en mano (si le queda 1 sola carta, no hay opción de descarte)
          if (playerCards.length > 1 && isOppTrump && playerHasTrump && !canDenyCinco && !isTrumpCard(cardZero.id, currentLifeId)) {
            playVoiceAudio('regla_del_pelao', "¡Regla del Pelao! Debes lanzar un triunfo.");
            vibrateDevice('reject');
            playSynthSound('reject');
            Swal.fire({
              title: "¡REGLA DEL PELAO!",
              text: "Salieron con un triunfo. ¡Estás obligado a lanzar un triunfo de tu mano!",
              icon: "warning",
              confirmButtonText: "Entendido",
              confirmButtonColor: "#f59e0b"
            });
            isProcessingRef.current = false;
            setIsProcessingMove(false);
            return;
          }

          numOrder = 83;
          roundturn.current = false;
          strMessage = `${activeOppId} ${leadCardId} ${activeOwnId} ${cardZero.id} ${currentLifeId} ${turnFlagStr}`;
          setTableCards([cpEightRef.current, { ...cpoppRef.current, playedBy: 'opp' }, { ...cpownRef.current, playedBy: 'player' }]);
          dato = { game: idGame.current, order: numOrder, content: strMessage };
          switchturn.current = false;
          setIsMyTurn(false);
          setTimeLeft(30);
          hasTimedOut.current = false;
        }
      }

      if (numOrder === 0) {
        console.warn("handleCardClick: Not player's turn to play (numOrder is 0)");
        isProcessingRef.current = false;
        setIsProcessingMove(false);
        return;
      }

      const previousCards = [...playerCards];
      playerCardsRef.current = previousCards.filter(card => card.id != cardZero.id);
      setPlayerCards(prevCards => prevCards.filter(card => card.id != cardZero.id));
      console.log("handleCardClick: roundturn a final:", roundturn.current);
      try {
        console.log("Enviando objeto al servidor:", dato);
        await safeSignalRInvoke(connection, "RequestCard1vs1", dato);
        if (numOrder === 82) {
          isProcessingRef.current = false;
          setIsProcessingMove(false);
        } else {
          // Watchdog para respuesta: si por cualquier microcorte o retraso el servidor no devuelve la resolución en 5s, auto-liberar mesa
          setTimeout(() => {
            if (isProcessingRef.current) {
              console.warn("[CardClick Watchdog] Liberando isProcessingMove tras respuesta de orden 83.");
              isProcessingRef.current = false;
              setIsProcessingMove(false);
            }
          }, 5000);
        }
      } catch (error: any) {
        console.error("Error al enviar objeto al servidor tras reintentos:", error);
        // Rollback defensivo: devuelve la carta a la mano del jugador para que no la pierda ante microcortes
        playerCardsRef.current = previousCards;
        setPlayerCards(previousCards);
        setIsMyTurn(true);
        switchturn.current = true;
        isProcessingRef.current = false;
        setIsProcessingMove(false);

        // Si falló el envío, verificar autoritativamente con el servidor si la partida ya concluyó
        if (connection && idGame.current > 0) {
          safeSignalRInvoke(connection, "SyncTable1vs1", idGame.current).catch(() => {});
        }

        const isConnErr = error?.message && (
          error.message.includes('estado no conectado') ||
          error.message.includes('not in the') ||
          error.message.includes('WebSocket') ||
          error.message.includes('Cannot send') ||
          error.message.includes('underlying')
        );

        if (!isConnErr) {
          reportAppError({
            source: 'Game1v1',
            errorMessage: `Error al enviar carta (orden ${numOrder}): ${error?.message || error}`,
            roomName: typeof roomName === 'string' ? roomName : undefined,
            username: user?.name,
            userId: user?.id,
            extraData: { dato }
          });
        }

        Swal.fire({
          title: "Microcorte de Red",
          text: "Hubo una interrupción breve de conexión al enviar tu jugada. La carta regresó a tu mano; por favor intenta lanzarla nuevamente.",
          icon: "warning",
          toast: true,
          position: "top-end",
          timer: 4000,
          showConfirmButton: false
        });
      }
    } catch (errGen) {
      console.error("Error general en handleCardClick:", errGen);
      isProcessingRef.current = false;
      setIsProcessingMove(false);
    }
  };

  const handlePedirClick = async () => {
    if (!connection) return;
    if (playerCards.length === 0) return;
    const curr = currentStakeRef.current;
    if (curr >= 9) return;

    // Si hay Tumba activa en algún jugador, Pedir no aplica (ni para 9 ni para tumba de para atrás en 8)
    const isTumba = (visiblePoints.own >= 9 || (partownRef.current === 1 && visiblePoints.own === 8)) ||
                    (visiblePoints.opp >= 9 || (partoppRef.current === 1 && visiblePoints.opp === 8));
    if (isTumba) {
      playVoiceAudio('en_tumba_no_se_pide', "En tumba no se puede pedir.");
      vibrateDevice('reject');
      Swal.fire({
        title: "¡ESTADO DE TUMBA!",
        text: "En Tumba no está permitido pedir.",
        icon: "warning",
        confirmButtonColor: "#d97706"
      });
      return;
    }

    // Regla de alternancia: Si ya pediste tú, no puedes pedir otra vez hasta que el rival revire y sea aceptado
    if (lastStakeAskedByRef.current === 'player') {
      Swal.fire({
        title: "Turno del Rival",
        text: "Ya pediste en esta mano. Tu rival es quien tiene el derecho a pedir.",
        icon: "info",
        confirmButtonColor: "#d97706"
      });
      return;
    }

    const nextStake = curr === 1 ? 3 : (curr === 3 ? 6 : 9);
    const numOrder = nextStake === 3 ? 70 : (nextStake === 6 ? 71 : 72);

    setLastStakeAskedBy('player');
    lastStakeAskedByRef.current = 'player';

    const phrase = nextStake === 3 ? "¡Dame tres!" : nextStake === 6 ? "¡Quiero seis!" : "¡Van nueve!";
    const audioKey = nextStake === 3 ? 'dame_tres' : nextStake === 6 ? 'quiero_seis' : 'van_nueve';
    const annType: AnnouncementType = nextStake === 3 ? 'dame_tres' : nextStake === 6 ? 'quiero_seis' : 'van_nueve';

    // Feedback audiovisual inmediato
    playVoiceAudio(audioKey, phrase);
    vibrateDevice('pedir');
    playSynthSound('canto');
    playCantoSound();
    triggerAnnouncement({
      type: annType,
      title: (phrase || '').toUpperCase(),
      subtitle: `Retando al rival por ${nextStake} piedras`
    }, 2500);

    let dataTurn: string = playerown.current + " " + playeropp.current + " " + (!roundturn.current == true ? " 1" : " 0");
    let dato: Message = { game: idGame.current, order: numOrder, content: dataTurn };
    try {
      console.log("Enviando Pedir al servidor:", dato);
      await safeSignalRInvoke(connection, "Ask369Game", dato);
    } catch (error) {
      console.error("Error al enviar Pedir:", error);
    }
  };

  useEffect(() => {
    if (!connection) return;
    connection.on('Asked369Game', (modelo: Message) => {
      console.log("[Asked369Game] Recibido:", modelo);

      // Candado estricto de Tumba en cliente: en estado de Tumba jamás se procesan retos de 3, 6 ni 9
      const pOwn = pointsown.current;
      const pOpp = pointsopp.current;
      const isTumbaCurrent = (pOwn >= 9 || (partownRef.current === 1 && pOwn === 8)) ||
                             (pOpp >= 9 || (partoppRef.current === 1 && pOpp === 8));
      if (isTumbaCurrent) {
        console.warn("[Asked369Game] Ignorado: la partida está en estado de Tumba. No se permite pedir ni apostar.");
        return;
      }

      const targetStake = modelo.content === "1" ? 3 : (modelo.content === "4" ? 6 : 9);
      const rejectReward = targetStake === 3 ? 1 : (targetStake === 6 ? 3 : 6);

      setLastStakeAskedBy('opp');
      lastStakeAskedByRef.current = 'opp';
      setCurrentStake(targetStake);
      currentStakeRef.current = targetStake;

      const phrase = targetStake === 3 ? "¡Dame tres!" : targetStake === 6 ? "¡Quiero seis!" : "¡Van nueve!";
      const audioKey = targetStake === 3 ? 'dame_tres' : targetStake === 6 ? 'quiero_seis' : 'van_nueve';
      const annType: AnnouncementType = targetStake === 3 ? 'dame_tres' : targetStake === 6 ? 'quiero_seis' : 'van_nueve';

      playVoiceAudio(audioKey, phrase);
      vibrateDevice('pedir');
      playSynthSound('canto');
      const rivalName = datos.current.flag ? datos.current.nametwo : datos.current.nameone;
      const canDoblar = targetStake < 9;

      try { Swal.close(); } catch (_) {}

      setPedirChallenge({
        challengerName: rivalName || "Tu rival",
        targetStake,
        rejectReward,
        canDoblar,
        timeLeft: 12
      });
    });

    return () => {
      connection.off('Asked369Game');
    };
  }, [connection]);

  useEffect(() => {
    if (!connection) return;
    connection.on('Answered369Game', (modelo: Message) => {
      console.log("Answered369Game (Retador):", modelo);
      const parts = modelo.content.split(" ");
      const choice = parts[0];
      const p1 = parts[1] ? parseInt(parts[1]) : null;
      const p2 = parts[2] ? parseInt(parts[2]) : null;

      if (p1 !== null && p2 !== null && !isNaN(p1) && !isNaN(p2)) {
        if (datos.current.flag) {
          updatePointsAndTumba(p1, p2);
        } else {
          updatePointsAndTumba(p2, p1);
        }
      }

      if (choice === "2" || choice === "5" || choice === "8") {
        // El rival aceptó
        const newStake = choice === "2" ? 3 : (choice === "5" ? 6 : 9);
        setCurrentStake(newStake);
        currentStakeRef.current = newStake;
        setLastStakeAskedBy('player');
        lastStakeAskedByRef.current = 'player';
        setPedirChallenge(null);

        playVoiceAudio('acepto', "¡Acepto!");
        playSynthSound('accept');
        vibrateDevice('accept');
        triggerAnnouncement({
          type: 'acepto',
          title: '¡EL RIVAL ACEPTÓ!',
          subtitle: `Mano en juego por ${newStake} piedras. El rival tiene el derecho a revirar.`,
          badge: `Apuesta: ${newStake} piedras`
        }, 2500);
      } else if (choice === "3" || choice === "6" || choice === "9") {
        // El rival rechazó: ¡ganamos la ronda inmediatamente!
        const reward = choice === "3" ? 1 : (choice === "6" ? 3 : 6);
        setPedirChallenge(null);
        playVoiceAudio('no_quiero', "¡No quiero!");
        playSynthSound('win');
        vibrateDevice('winRound');
        triggerAnnouncement({
          type: 'win_round',
          title: '¡EL RIVAL NO QUIERE!',
          subtitle: `¡Ganas ${reward} piedra(s) inmediatamente!`,
          badge: `+${reward} piedras`
        }, 3000);

        setTableCards(prev => [cpEightRef.current]);
        playerCardsRef.current = [];
        setPlayerCards([]);

        setIsWaitingHandChange1v1(true);
        if (handWatchdogTimerRef.current) clearTimeout(handWatchdogTimerRef.current);
        handWatchdogTimerRef.current = setTimeout(async () => {
          if (playerCardsRef.current.length === 0 && connection) {
            console.warn("[Watchdog 1v1] Espera de nueva mano tras rechazo agotada. Solicitando...");
            try {
              await safeSignalRInvoke(connection, "RequestNewHand1vs1", idGame.current);
            } catch (e) {
              console.error("Error en Watchdog RequestNewHand1vs1:", e);
            }
          }
        }, 4500);

        setTimeout(async () => {
          const dato = { game: idGame.current, order: 87, content: "" };
          try {
            await safeSignalRInvoke(connection, "ChangeGame1vs1", dato);
          } catch (err) {
            console.error("Error al cambiar juego tras rechazo:", err);
          }
        }, 2200);
      }
    });

    return () => {
      connection.off('Answered369Game');
    };
  }, [connection]);

  useEffect(() => {
    if (!connection) return;
    connection.on('EndAsk369Round', (modelo: Message) => {
      console.log("EndAsk369Round (Respondedor):", modelo);
      const parts = modelo.content.split(" ");
      const choice = parts[0];
      const p1 = parts[1] ? parseInt(parts[1]) : null;
      const p2 = parts[2] ? parseInt(parts[2]) : null;

      if (p1 !== null && p2 !== null && !isNaN(p1) && !isNaN(p2)) {
        if (datos.current.flag) {
          updatePointsAndTumba(p1, p2);
        } else {
          updatePointsAndTumba(p2, p1);
        }
      }

      if (choice === "2" || choice === "5" || choice === "8") {
        // Aceptaste
        const newStake = choice === "2" ? 3 : (choice === "5" ? 6 : 9);
        setCurrentStake(newStake);
        currentStakeRef.current = newStake;
        setLastStakeAskedBy('opp');
        lastStakeAskedByRef.current = 'opp';
        setPedirChallenge(null);

        playVoiceAudio('acepto', "¡Acepto!");
        playSynthSound('accept');
        vibrateDevice('accept');
        triggerAnnouncement({
          type: 'acepto',
          title: '¡ACEPTASTE EL RETO!',
          subtitle: `Mano en juego por ${newStake} piedras. Tienes derecho a revirar.`,
          badge: `Apuesta: ${newStake} piedras`
        }, 2500);
      } else if (choice === "3" || choice === "6" || choice === "9") {
        // Rechazaste
        const reward = choice === "3" ? 1 : (choice === "6" ? 3 : 6);
        setPedirChallenge(null);
        playVoiceAudio('no_quiero', "¡No quiero!");
        playSynthSound('reject');
        vibrateDevice('reject');
        triggerAnnouncement({
          type: 'no_quiero',
          title: '¡NO QUIERO!',
          subtitle: `Rechazaste el pedido. Tu rival se lleva ${reward} piedra(s).`,
          badge: `Ronda finalizada`
        }, 2500);

        setTableCards(prev => [cpEightRef.current]);
        playerCardsRef.current = [];
        setPlayerCards([]);

        setIsWaitingHandChange1v1(true);
        if (handWatchdogTimerRef.current) clearTimeout(handWatchdogTimerRef.current);
        handWatchdogTimerRef.current = setTimeout(async () => {
          if (playerCardsRef.current.length === 0 && connection) {
            console.warn("[Watchdog 1v1] Espera de nueva mano en EndAsk369Round agotada. Solicitando...");
            try {
              await safeSignalRInvoke(connection, "RequestNewHand1vs1", idGame.current);
            } catch (e) {
              console.error("Error en Watchdog RequestNewHand1vs1:", e);
            }
          }
        }, 4500);

        setTimeout(async () => {
          const dato = { game: idGame.current, order: 87, content: "" };
          try {
            await safeSignalRInvoke(connection, "ChangeGame1vs1", dato);
          } catch (err) {
            console.error("Error al cambiar juego tras rechazo en EndAsk369Round:", err);
          }
        }, 2200);
      }
    });

    return () => {
      connection.off('EndAsk369Round');
    };
  }, [connection]);

  useEffect(() => {
    if (!connection) return;
    connection.on('ResponseCard1vs1', (modelo: Message) => {
      console.log("ResponseCard1vs1: ", modelo);
      setRivalTimeoutData(prev => prev.isOpen ? { ...prev, isOpen: false } : prev);

      const cardMsgKey = `${modelo.order}_${modelo.game}_${modelo.content}`;
      const isDuplicate = (lastProcessedCardRef.current === cardMsgKey);

      if (modelo.order == 84) {
        if (isDuplicate) {
          console.warn("[ResponseCard1vs1] Descartando mensaje orden 84 duplicado:", cardMsgKey);
          return;
        }
        const cardZero: Card = Baraja(parseInt(Trozo(modelo.content, 2)), 0);
        const turnZero: boolean = (Trozo(modelo.content, 3) == "1" ? false : true);
        const oppConnId = Trozo(modelo.content, 0);

        // Blindaje: nunca tratar nuestra propia carta de salida como si fuera del rival
        if (oppConnId && connection?.connectionId && oppConnId === connection.connectionId) {
          console.warn("[ResponseCard1vs1] Descartando orden 84 propia reenviada por sync.");
          return;
        }

        // Blindaje anti-duplicados: descartar orden 84 si la carta ya pertenece a la mano local o es La Vida
        if (playerCardsRef.current.some(c => c.id === cardZero.id) || cpEightRef.current.id === cardZero.id) {
          console.warn(`[AntiDuplicate] Descartando orden 84 desincronizada: la carta ${cardZero.id} ya está en la mano del jugador o es La Vida.`);
          return;
        }

        lastProcessedCardRef.current = cardMsgKey;
        oponentCards.current = Math.max(0, oponentCards.current - 1);

        // Cancelar timeouts previos para evitar colisiones de limpieza de baza
        if (trickPauseTimeoutRef.current) {
          clearTimeout(trickPauseTimeoutRef.current);
          trickPauseTimeoutRef.current = null;
        }
        if (returnDeckTimeoutRef.current) {
          clearTimeout(returnDeckTimeoutRef.current);
          returnDeckTimeoutRef.current = null;
        }
        setIsReturningToDeck(false);
        setTrickWinner(null);

        unlockAudioEngine();
        playCardDropSound();
        playCardSound();
        switchturn.current = true;
        setIsMyTurn(true);
        setTimeLeft(30);
        if (oppConnId) playeropp.current = oppConnId;
        cpoppRef.current = { ...cardZero, playedBy: 'opp' };
        roundturn.current = false;
        setTableCards(prev => [cpEightRef.current, { ...cardZero, playedBy: 'opp' }]);
        isProcessingRef.current = false;
        setIsProcessingMove(false);
        setIsWaitingOppTumba(false);
        console.log("Orden 84: playerturn: ", playerturn.current, " roundturn: ", roundturn.current);
      } else {
        if (isDuplicate) {
          console.warn("[ResponseCard1vs1] Descartando mensaje orden 85 duplicado:", cardMsgKey);
          return;
        }
        lastProcessedCardRef.current = cardMsgKey;
        oponentCards.current = Math.max(0, oponentCards.current - 1);
        const serverLeadId = parseInt(Trozo(modelo.content, 0));
        const serverLifeId = parseInt(Trozo(modelo.content, 2));
        const ownCardSafe: Card = (cpownRef.current?.id >= 0)
          ? cpownRef.current
          : (!isNaN(serverLeadId) && serverLeadId >= 0 ? Baraja(serverLeadId, 0) : cpownRef.current);
        const lifeCardSafe: Card = (cpEightRef.current?.id >= 0)
          ? cpEightRef.current
          : (!isNaN(serverLifeId) && serverLifeId >= 0 ? Baraja(serverLifeId, 0) : cpEightRef.current);
        if (ownCardSafe?.id >= 0) cpownRef.current = ownCardSafe;
        if (lifeCardSafe?.id >= 0) cpEightRef.current = lifeCardSafe;
        const cardZero: Card = Baraja(parseInt(Trozo(modelo.content, 1)), 0);
        const Razon: string = Trozo(modelo.content, 3);
        const Orden: string = Trozo(modelo.content, 4);
        isProcessingRef.current = true;
        setIsProcessingMove(true);
        playCardSound();
        setTableCards([lifeCardSafe, { ...ownCardSafe, playedBy: 'player' }, { ...cardZero, playedBy: 'opp' }]);
        let xcad: string = "";
        const winner = Razon == "1" ? 'player' : 'opp';
        setTrickWinner(winner);

        // Verificar si ocurrió La Cogía (10 de oro vs 1 de oro en cualquier sentido)
        const isCogiaInTrick = (cpownRef.current.id === 7 && cardZero.id === 0) || (cpownRef.current.id === 0 && cardZero.id === 7);
        if (isCogiaInTrick) {
          const playerDidCogia = (cpownRef.current.id === 0);
          if (playerDidCogia) {
            playVoiceAudio('la_cogia_propia', "¡La Cogía! Mataron el diez con el As de oro.");
            vibrateDevice('winMatch');
            playSynthSound('win');
            triggerAnnouncement({
              type: 'la_cogia',
              title: '¡LA COGÍA!',
              subtitle: '¡Cobraste La Cogía con el As de Oro!',
              badge: '+3 piedras automáticas'
            }, 2600);
          } else {
            playVoiceAudio('la_cogia_rival', "¡La Cogía para el rival!");
            vibrateDevice('reject');
            playSynthSound('reject');
            triggerAnnouncement({
              type: 'la_cogia',
              title: '¡LA COGÍA PARA EL RIVAL!',
              subtitle: 'El rival cobró La Cogía con el As de Oro',
              badge: '+3 piedras para el rival'
            }, 2600);
          }
        }

        // PAUSA CALCULADA: 3.5s EN BAZA FINAL (O 2.2s EN BAZAS INTERMEDIAS)
        const isHandOrGameEnding = (Orden == "2" || Orden == "3" || Orden == "4" || Orden == "5");
        const trickPauseMs = isHandOrGameEnding ? 3500 : 2200;

        if (trickPauseTimeoutRef.current) clearTimeout(trickPauseTimeoutRef.current);
        trickPauseTimeoutRef.current = setTimeout(() => {
          setIsReturningToDeck(true);
          playSwooshSound();

          if (returnDeckTimeoutRef.current) clearTimeout(returnDeckTimeoutRef.current);
          returnDeckTimeoutRef.current = setTimeout(() => {
            setIsReturningToDeck(false);
            setTrickWinner(null);

            // Sincronizar puntos desde el servidor
            const poneStr: string = Trozo(modelo.content, 7);
            const ptwoStr: string = Trozo(modelo.content, 8);
            if (poneStr && ptwoStr) {
              const sP1 = parseInt(poneStr);
              const sP2 = parseInt(ptwoStr);
              if (!isNaN(sP1) && !isNaN(sP2)) {
                if (datos.current.flag == true) {
                  updatePointsAndTumba(sP1, sP2);
                } else {
                  updatePointsAndTumba(sP2, sP1);
                }
              }
            }

            const stakePts = currentStakeRef.current;
            const rivalName = datos.current.flag ? datos.current.nametwo : datos.current.nameone;

            if (Razon == "1") {
              if (Orden == "1") {
                pointOne.current = pointOne.current + 1;
                roundturn.current = true;
                switchturn.current = true;
                setIsMyTurn(true);
                setTimeLeft(30);
                hasTimedOut.current = false;
                cpoppRef.current = { id: -1, position: -1, suit: "", number: -1, image: "" };
                cpownRef.current = { id: -1, position: -1, suit: "", number: -1, image: "" };
                setTableCards([cpEightRef.current]);
                isProcessingRef.current = false;
                setIsProcessingMove(false);
              } else if (Orden == "3") {
                isProcessingRef.current = false;
                setIsProcessingMove(false);
                pointOne.current = 0;
                pointTwo.current = 0;
                switchturn.current = false;
                setIsMyTurn(false);
                setTimeLeft(30);
                hasTimedOut.current = false;
                if (playerCardsRef.current.length < 3) {
                  playerCardsRef.current = [];
                  setPlayerCards([]);
                }

                const oppWasInTumba = (pointsopp.current >= 9 || (partoppRef.current === 1 && pointsopp.current === 8));
                if (oppWasInTumba) {
                  playVoiceAudio('rivales_cayeron_tumba', "¡El rival cayó en Tumba! Más tres piedras.");
                  vibrateDevice('winRound');
                  playSynthSound('win');
                  triggerAnnouncement({
                    type: 'win_round',
                    title: '¡EL RIVAL CAYÓ EN TUMBA!',
                    subtitle: '+3 piedras para ti, -3 para él',
                    badge: `Marcador: ${pointsown.current} - ${pointsopp.current}`
                  }, 2600);
                } else {
                  // Evitar doble voz: si la partida ya finalizó o la voz de victoria ya sonó, NO cantar ronda
                  if (!hasPlayedGameOverVoiceRef.current && !isGameOverRef.current && !hasPaidOutRef.current) {
                    if (stakePts > 1) {
                      playVoiceAudio('ganaron_la_mano', "¡Ganaste la mano! Sumas piedras.");
                    } else {
                      playVoiceAudio('ganaste_la_ronda', "¡Ganaste la ronda!");
                    }
                  }
                  vibrateDevice('winRound');
                  playSynthSound('win');
                  triggerAnnouncement({
                    type: 'win_round',
                    title: '¡GANASTE LA RONDA!',
                    subtitle: stakePts > 1 ? `Te llevas ${stakePts} piedras` : 'Sumas 1 piedra a tu cuenta',
                    badge: `Marcador: ${pointsown.current} - ${pointsopp.current}`
                  }, 2600);
                }

                setIsWaitingHandChange1v1(true);
                if (handWatchdogTimerRef.current) clearTimeout(handWatchdogTimerRef.current);
                handWatchdogTimerRef.current = setTimeout(async () => {
                  if (playerCardsRef.current.length === 0 && connection) {
                    console.warn("[Watchdog 1v1] Tiempo de espera agotado. Solicitando nueva mano autoritativa...");
                    try {
                      await safeSignalRInvoke(connection, "RequestNewHand1vs1", idGame.current);
                    } catch (e) {
                      console.error("Error en Watchdog RequestNewHand1vs1:", e);
                    }
                  }
                }, 7500);
              } else if (Orden == "5") {
                switchturn.current = false;
                setIsMyTurn(false);
                // Mantener las cartas sobre el tapete para que el jugador vea claramente la jugada final
                setTableCards([cpEightRef.current, { ...cpownRef.current, playedBy: 'player' }, { ...cardZero, playedBy: 'opp' }]);
                if (!hasPlayedGameOverVoiceRef.current) {
                  hasPlayedGameOverVoiceRef.current = true;
                  stopVoiceAudio();
                  playVoiceAudio('tumba_completada', "¡Ganaste la partida! Tumba completada.");
                  vibrateDevice('winMatch');
                  playSynthSound('win');
                }
                triggerAnnouncement({
                  type: 'win_round',
                  title: '¡CAMPEÓN DEL JUEGO!',
                  subtitle: '¡Tumba completada! Has ganado la partida.',
                  badge: 'VICTORIA'
                }, 4000);
                setTimeout(() => {
                  triggerEpicVictorySequence();
                }, 1200);
              }
            } else {
              if (Orden == "0") {
                pointTwo.current = pointTwo.current + 1;
                roundturn.current = false;
                switchturn.current = false;
                setIsMyTurn(false);
                setTimeLeft(30);
                hasTimedOut.current = false;
                cpoppRef.current = { id: -1, position: -1, suit: "", number: -1, image: "" };
                cpownRef.current = { id: -1, position: -1, suit: "", number: -1, image: "" };
                setTableCards([cpEightRef.current]);
                isProcessingRef.current = false;
                setIsProcessingMove(false);
              } else if (Orden == "2") {
                isProcessingRef.current = false;
                setIsProcessingMove(false);
                pointOne.current = 0;
                pointTwo.current = 0;
                switchturn.current = false;
                setIsMyTurn(false);
                setTimeLeft(30);
                hasTimedOut.current = false;
                if (playerCardsRef.current.length < 3) {
                  playerCardsRef.current = [];
                  setPlayerCards([]);
                }

                setIsWaitingHandChange1v1(true);
                if (handWatchdogTimerRef.current) clearTimeout(handWatchdogTimerRef.current);
                handWatchdogTimerRef.current = setTimeout(async () => {
                  if (playerCardsRef.current.length === 0 && connection) {
                    console.warn("[Watchdog 1v1] Espera de nueva mano agotada en rival. Solicitando...");
                    try {
                      await safeSignalRInvoke(connection, "RequestNewHand1vs1", idGame.current);
                    } catch (e) {
                      console.error("Error en Watchdog RequestNewHand1vs1:", e);
                    }
                  }
                }, 7500);

                const playerWasInTumba = (pointsown.current >= 9 || (partownRef.current === 1 && pointsown.current === 8));
                if (playerWasInTumba) {
                  playVoiceAudio('caiste_en_tumba', "¡Caíste en Tumba! Menos tres piedras.");
                  vibrateDevice('reject');
                  playSynthSound('reject');
                  triggerAnnouncement({
                    type: 'opp_win_round',
                    title: 'PERDISTE EN TUMBA',
                    subtitle: '-3 piedras para ti, +3 para el rival',
                    badge: `Marcador: ${pointsown.current} - ${pointsopp.current}`
                  }, 2600);
                } else {
                  playVoiceAudio('punto_para_rivales', "Punto para el rival.");
                  vibrateDevice('reject');
                  playSynthSound('reject');
                  triggerAnnouncement({
                    type: 'opp_win_round',
                    title: `${(rivalName || 'El rival').toUpperCase()} GANA LA RONDA`,
                    subtitle: stakePts > 1 ? `El rival suma ${stakePts} piedras` : 'El rival suma 1 piedra',
                    badge: `Marcador: ${pointsown.current} - ${pointsopp.current}`
                  }, 2600);
                }
              } else if (Orden == "4") {
                switchturn.current = false;
                setIsMyTurn(false);
                isProcessingRef.current = false;
                setIsProcessingMove(false);
                // Mantener las cartas sobre el tapete para que el jugador vea claramente la jugada final
                setTableCards([cpEightRef.current, { ...cpownRef.current, playedBy: 'player' }, { ...cardZero, playedBy: 'opp' }]);
                if (!hasPlayedGameOverVoiceRef.current) {
                  hasPlayedGameOverVoiceRef.current = true;
                  stopVoiceAudio();
                  playVoiceAudio('derrota_partida', "Partida terminada. Los rivales se llevaron la victoria.");
                  vibrateDevice('reject');
                  playSynthSound('reject');
                }
                triggerAnnouncement({
                  type: 'opp_win_round',
                  title: 'JUEGO TERMINADO',
                  subtitle: 'Tu rival ha completado la tumba.',
                  badge: 'DERROTA'
                }, 4000);
                setTimeout(() => {
                  triggerEpicDefeatSequence({
                    bet: datos.current.coins,
                    message: "Tu rival ha completado la tumba y ganado la partida."
                  });
                }, 1200);
              }
            }
          }, 850);
        }, trickPauseMs);
      }


    });
    return () => {
      connection.off('ResponseCard1vs1');
      if (trickPauseTimeoutRef.current) clearTimeout(trickPauseTimeoutRef.current);
      if (returnDeckTimeoutRef.current) clearTimeout(returnDeckTimeoutRef.current);
    };
  }, [connection]);

  useEffect(() => {
    if (!connection) return;
    connection.on('ReasonRound1vs1', (modelo: string) => {
      console.log("ReasonRound1vs1", modelo);
      isProcessingRef.current = true;
      setIsProcessingMove(true);
      let xcad: string = "";
      const Razon: string = Trozo(modelo, 0);
      const Orden: string = Trozo(modelo, 1);
      console.log("Razon: ", Razon, " playerturn: ", playerturn.current, " roundturn: ", roundturn.current);
      const winner = Razon == "0" ? 'player' : 'opp';
      setTrickWinner(winner);

      // Verificar si ocurrió La Cogía (10 de oro vs 1 de oro en cualquier sentido)
      const isCogiaInTrick = (cpownRef.current.id === 7 && cpoppRef.current.id === 0) || (cpownRef.current.id === 0 && cpoppRef.current.id === 7);
      if (isCogiaInTrick) {
        const playerDidCogia = (cpownRef.current.id === 0);
        if (playerDidCogia) {
          playVoiceAudio('la_cogia_propia', "¡La Cogía! Mataron el diez con el As de oro.");
          vibrateDevice('winMatch');
          playSynthSound('win');
          triggerAnnouncement({
            type: 'la_cogia',
            title: '¡LA COGÍA!',
            subtitle: '¡Cobraste La Cogía con el As de Oro!',
            badge: '+3 piedras automáticas'
          }, 2600);
        } else {
          playVoiceAudio('la_cogia_rival', "¡La Cogía para los rivales!");
          vibrateDevice('reject');
          playSynthSound('reject');
          triggerAnnouncement({
            type: 'la_cogia',
            title: '¡LA COGÍA PARA EL RIVAL!',
            subtitle: 'El rival cobró La Cogía con el As de Oro',
            badge: '+3 piedras para el rival'
          }, 2600);
        }
      }

      // PAUSA CALCULADA: 3.5s EN BAZA FINAL (O 2.2s EN BAZAS INTERMEDIAS)
      const isHandOrGameEnding = (Orden == "2" || Orden == "3" || Orden == "4" || Orden == "5");
      const trickPauseMs = isHandOrGameEnding ? 3500 : 2200;

      if (trickPauseTimeoutRef.current) clearTimeout(trickPauseTimeoutRef.current);
      trickPauseTimeoutRef.current = setTimeout(() => {
        setIsReturningToDeck(true);
        playSwooshSound();

        if (returnDeckTimeoutRef.current) clearTimeout(returnDeckTimeoutRef.current);
        returnDeckTimeoutRef.current = setTimeout(() => {
          setIsReturningToDeck(false);
          setTrickWinner(null);

          // Sincronizar puntos desde el servidor
          const poneStr: string = Trozo(modelo, 4);
          const ptwoStr: string = Trozo(modelo, 5);
          if (poneStr && ptwoStr) {
            const sP1 = parseInt(poneStr);
            const sP2 = parseInt(ptwoStr);
            if (!isNaN(sP1) && !isNaN(sP2)) {
              if (datos.current.flag == true) {
                updatePointsAndTumba(sP1, sP2);
              } else {
                updatePointsAndTumba(sP2, sP1);
              }
            }
          }

          const stakePts = currentStakeRef.current;
          const rivalName = datos.current.flag ? datos.current.nametwo : datos.current.nameone;

          if (Razon == "0") {
            if (Orden == "0") {
              pointOne.current = pointOne.current + 1;
              roundturn.current = true;
              switchturn.current = true;
              setIsMyTurn(true);
              setTimeLeft(30);
              cpoppRef.current = { id: -1, position: -1, suit: "", number: -1, image: "" };
              cpownRef.current = { id: -1, position: -1, suit: "", number: -1, image: "" };
              setTableCards([cpEightRef.current]);
              isProcessingRef.current = false;
              setIsProcessingMove(false);
            } else if (Orden == "2") {
              isProcessingRef.current = false;
              setIsProcessingMove(false);
              pointOne.current = 0;
              pointTwo.current = 0;
              switchturn.current = false;
              setIsMyTurn(false);
              setTimeLeft(30);
              hasTimedOut.current = false;
              if (playerCardsRef.current.length < 3) {
                playerCardsRef.current = [];
                setPlayerCards([]);
              }

              const oppWasInTumba = (pointsopp.current >= 9 || (partoppRef.current === 1 && pointsopp.current === 8));
              if (oppWasInTumba) {
                playVoiceAudio('rivales_cayeron_tumba', "¡El rival cayó en Tumba! Más tres piedras.");
                vibrateDevice('winRound');
                playSynthSound('win');
                triggerAnnouncement({
                  type: 'win_round',
                  title: '¡EL RIVAL CAYÓ EN TUMBA!',
                  subtitle: '+3 piedras para ti, -3 para él',
                  badge: `Marcador: ${pointsown.current} - ${pointsopp.current}`
                }, 2600);
              } else {
                // Evitar doble voz: si la partida ya finalizó o la voz de victoria ya sonó, NO cantar ronda
                if (!hasPlayedGameOverVoiceRef.current && !isGameOverRef.current && !hasPaidOutRef.current) {
                  if (stakePts > 1) {
                    playVoiceAudio('ganaron_la_mano', "¡Ganaste la mano! Sumas piedras.");
                  } else {
                    playVoiceAudio('ganaste_la_ronda', "¡Ganaste la ronda!");
                  }
                }
                vibrateDevice('winRound');
                playSynthSound('win');
                triggerAnnouncement({
                  type: 'win_round',
                  title: '¡GANASTE LA RONDA!',
                  subtitle: stakePts > 1 ? `Te llevas ${stakePts} piedras` : 'Sumas 1 piedra a tu cuenta',
                  badge: `Marcador: ${pointsown.current} - ${pointsopp.current}`
                }, 2600);
              }

              setIsWaitingHandChange1v1(true);
              if (handWatchdogTimerRef.current) clearTimeout(handWatchdogTimerRef.current);
              handWatchdogTimerRef.current = setTimeout(async () => {
                if (playerCardsRef.current.length === 0 && connection) {
                  console.warn("[Watchdog 1v1] Tiempo de espera agotado tras ronda. Solicitando nueva mano...");
                  try {
                    await safeSignalRInvoke(connection, "RequestNewHand1vs1", idGame.current);
                  } catch (e) {
                    console.error("Error en Watchdog RequestNewHand1vs1:", e);
                  }
                }
              }, 7500);
            } else if (Orden == "4") {
              switchturn.current = false;
              setIsMyTurn(false);
              // Mantener las cartas sobre el tapete
              setTableCards([cpEightRef.current, { ...cpoppRef.current, playedBy: 'opp' }, { ...cpownRef.current, playedBy: 'player' }]);
              if (!hasPlayedGameOverVoiceRef.current) {
                hasPlayedGameOverVoiceRef.current = true;
                stopVoiceAudio();
                playVoiceAudio('tumba_completada', "¡Ganaste la partida! Tumba completada.");
                vibrateDevice('winMatch');
                playSynthSound('win');
              }
              triggerAnnouncement({
                type: 'win_round',
                title: '¡CAMPEÓN DEL JUEGO!',
                subtitle: '¡Tumba completada! Has ganado la partida.',
                badge: 'VICTORIA'
              }, 4000);
              setTimeout(() => {
                triggerEpicVictorySequence();
              }, 1200);
            }
          } else {
            if (Orden == "1") {
              pointTwo.current = pointTwo.current + 1;
              roundturn.current = false;
              switchturn.current = false;
              setIsMyTurn(false);
              setTimeLeft(30);
              cpoppRef.current = { id: -1, position: -1, suit: "", number: -1, image: "" };
              cpownRef.current = { id: -1, position: -1, suit: "", number: -1, image: "" };
              setTableCards([cpEightRef.current]);
              isProcessingRef.current = false;
              setIsProcessingMove(false);
            } else if (Orden == "3") {
              isProcessingRef.current = false;
              setIsProcessingMove(false);
              pointOne.current = 0;
              pointTwo.current = 0;
              switchturn.current = false;
              setIsMyTurn(false);
              setTimeLeft(30);
              hasTimedOut.current = false;
              if (playerCardsRef.current.length < 3) {
                playerCardsRef.current = [];
                setPlayerCards([]);
              }

              setIsWaitingHandChange1v1(true);
              if (handWatchdogTimerRef.current) clearTimeout(handWatchdogTimerRef.current);
              handWatchdogTimerRef.current = setTimeout(async () => {
                if (playerCardsRef.current.length === 0 && connection) {
                  console.warn("[Watchdog 1v1] Espera de nueva mano agotada en rival tras ronda. Solicitando...");
                  try {
                    await safeSignalRInvoke(connection, "RequestNewHand1vs1", idGame.current);
                  } catch (e) {
                    console.error("Error en Watchdog RequestNewHand1vs1:", e);
                  }
                }
              }, 7500);

              const playerWasInTumba = (pointsown.current >= 9 || (partownRef.current === 1 && pointsown.current === 8));
              if (playerWasInTumba) {
                playVoiceAudio('caiste_en_tumba', "¡Caíste en Tumba! Menos tres piedras.");
                vibrateDevice('reject');
                playSynthSound('reject');
                triggerAnnouncement({
                  type: 'opp_win_round',
                  title: 'PERDISTE EN TUMBA',
                  subtitle: '-3 piedras para ti, +3 para el rival',
                  badge: `Marcador: ${pointsown.current} - ${pointsopp.current}`
                }, 2600);
              } else {
                playVoiceAudio('punto_para_rivales', "Punto para el rival.");
                vibrateDevice('reject');
                playSynthSound('reject');
                triggerAnnouncement({
                  type: 'opp_win_round',
                  title: `${(rivalName || 'El rival').toUpperCase()} GANA LA RONDA`,
                  subtitle: stakePts > 1 ? `El rival suma ${stakePts} piedras` : 'El rival suma 1 piedra',
                  badge: `Marcador: ${pointsown.current} - ${pointsopp.current}`
                }, 2600);
              }
            } else if (Orden == "5") {
              switchturn.current = false;
              setIsMyTurn(false);
              isProcessingRef.current = false;
              setIsProcessingMove(false);
              // Mantener las cartas sobre el tapete
              setTableCards([cpEightRef.current, { ...cpoppRef.current, playedBy: 'opp' }, { ...cpownRef.current, playedBy: 'player' }]);
              if (!hasPlayedGameOverVoiceRef.current) {
                hasPlayedGameOverVoiceRef.current = true;
                stopVoiceAudio();
                playVoiceAudio('derrota_partida', "Partida terminada. Los rivales se llevaron la victoria.");
                vibrateDevice('reject');
                playSynthSound('reject');
              }
              triggerAnnouncement({
                type: 'opp_win_round',
                title: 'JUEGO TERMINADO',
                subtitle: 'Tu rival ha completado la tumba.',
                badge: 'DERROTA'
              }, 4000);
              setTimeout(() => {
                triggerEpicDefeatSequence({
                  bet: datos.current.coins,
                  message: "Tu rival ha completado la tumba y ganado la partida."
                });
              }, 1200);
            }
          }
        }, 850);
      }, trickPauseMs);
    });
    return () => {
      connection.off('ReasonRound1vs1');
      if (trickPauseTimeoutRef.current) clearTimeout(trickPauseTimeoutRef.current);
      if (returnDeckTimeoutRef.current) clearTimeout(returnDeckTimeoutRef.current);
    };
  }, [connection]);

  // Centinela de seguridad para 1 vs 1: si la mesa tiene cartas de baza (>= 3 cartas con la vida) por más de 6.5s
  useEffect(() => {
    if (tableCards.length >= 3 && !isReturningToDeck) {
      const centinela = setTimeout(() => {
        console.warn("[Centinela 1vs1] Limpieza de seguridad activada tras tiempo de espera");
        setIsReturningToDeck(false);
        setTrickWinner(null);
        setTableCards([cpEightRef.current]);
      }, 6500);
      return () => clearTimeout(centinela);
    }
  }, [tableCards, isReturningToDeck]);

  // Respuesta de Inicio de Juego

  useEffect(() => {
    if (!connection) return;
    connection.on('InitiatedGameSol', (modelo: Message) => {
      //    execRound(modelo,true);
    });
    return () => {
      connection.off('InitiatedGameSol');
    };
  }, [connection]);

  // Respuesta de cambio de Mano

  useEffect(() => {
    if (!connection) return;
    connection.on('ChangedTurnSol', (modelo: Message) => {
      //   execRound(modelo,false);
    });
    return () => {
      connection.off('ChangedTurnSol');
    };
  }, [connection]);

  // Listener para tiempo agotado en 1 vs 1 (30 segundos por turno)
  useEffect(() => {
    if (!connection) return;
    connection.on('RoundTimeoutNotice', (data: any) => {
      console.log("[RoundTimeoutNotice] Notificación recibida:", data);
      hasTimedOut.current = false;
      setTimeLeft(30);
      setIsMyTurn(false);

      if (data.pointsOne !== undefined && data.pointsTwo !== undefined) {
        const sP1 = parseInt(data.pointsOne);
        const sP2 = parseInt(data.pointsTwo);
        if (!isNaN(sP1) && !isNaN(sP2)) {
          if (datos.current.flag == true) {
            updatePointsAndTumba(sP1, sP2);
          } else {
            updatePointsAndTumba(sP2, sP1);
          }
        }
      }

      setTableCards(prev => [cpEightRef.current]);
      playerCardsRef.current = [];
      setPlayerCards([]);

      Swal.fire({
        title: data.won ? '¡RONDA GANADA POR TIEMPO!' : '¡TIEMPO AGOTADO!',
        text: data.message,
        icon: data.won ? 'success' : 'warning',
        timer: 4500,
        timerProgressBar: true,
        confirmButtonColor: '#d97706',
        confirmButtonText: 'Continuar',
        customClass: {
          title: styles.customtitle,
          popup: styles.custompopup
        }
      }).then(async () => {
        if (!data.gameOver && data.won) {
          const dato = { game: idGame.current, order: 87, content: "" };
          try {
            await safeSignalRInvoke(connection, "ChangeGame1vs1", dato);
          } catch (err) {
            console.error("Error al cambiar juego tras timeout:", err);
          }
        } else if (data.gameOver) {
          if (data.won) {
            triggerEpicVictorySequence();
          } else {
            triggerEpicDefeatSequence();
          }
        }
      });
    });

    return () => {
      connection.off('RoundTimeoutNotice');
    };
  }, [connection]);

  // Listener cuando el oponente se rinde / sale de la partida
  useEffect(() => {
    if (!connection) return;
    connection.on('OpponentSurrendered', (data: any) => {
      console.log("[OpponentSurrendered] Rival se rindió:", data);
      if (data?.loserId && connection.connectionId && data.loserId === connection.connectionId) {
        console.warn("[OpponentSurrendered] Ignorado: el connectionId coincide con el perdedor.");
        return;
      }
      setRivalTimeoutData(prev => ({ ...prev, isOpen: false }));
      playSynthSound?.('win');
      triggerEpicVictorySequence({ bet: datos.current.coins, isSurrender: true });
    });

    return () => {
      connection.off('OpponentSurrendered');
    };
  }, [connection]);

  // Listener cuando el usuario actual se rinde
  useEffect(() => {
    if (!connection) return;
    connection.on('YouSurrendered', (data: any) => {
      console.log("[YouSurrendered] Confirmación de rendición:", data);
      // Blindaje estricto: jamás mostrar pantalla de derrota al ganador si el mensaje llega cruzado
      if (hasPaidOutRef.current || isGameOverRef.current) {
        console.warn("[YouSurrendered] Ignorado porque la partida ya fue liquidada/mostrada.");
        return;
      }
      if (
        (data?.winnerId && connection.connectionId && data.winnerId === connection.connectionId) ||
        (data?.loserId && connection.connectionId && data.loserId !== connection.connectionId)
      ) {
        console.warn("[YouSurrendered] Ignorado: este jugador es el GANADOR, no el perdedor.");
        return;
      }
      hasPaidOutRef.current = true;
      isGameOverRef.current = true;
      isProcessingRef.current = false;
      setIsProcessingMove(false);
      setRivalTimeoutData(prev => ({ ...prev, isOpen: false, isClaiming: false }));
      if (handWatchdogTimerRef.current) {
        clearTimeout(handWatchdogTimerRef.current);
        handWatchdogTimerRef.current = null;
      }
      triggerEpicDefeatSequence({
        bet: datos.current.coins,
        message: data?.message || "Has abandonado la partida. Tu contrincante fue declarado ganador."
      });
    });

    connection.on('GameAlreadyFinished', (data: any) => {
      console.warn("[GameAlreadyFinished] Partida ya concluida:", data);
      if (hasPaidOutRef.current || isGameOverRef.current) {
        console.warn("[GameAlreadyFinished] Ignorado porque ya se mostró el resultado final.");
        return;
      }
      hasPaidOutRef.current = true;
      isGameOverRef.current = true;
      isProcessingRef.current = false;
      setIsProcessingMove(false);
      setRivalTimeoutData(prev => ({ ...prev, isOpen: false, isClaiming: false }));
      if (handWatchdogTimerRef.current) {
        clearTimeout(handWatchdogTimerRef.current);
        handWatchdogTimerRef.current = null;
      }
      if (idGame.current && typeof window !== 'undefined' && window.sessionStorage) {
        sessionStorage.setItem(`pericon_finished_game_${idGame.current}`, "true");
      }
      if (isTournamentRoom) {
        Swal.fire({
          title: 'Mesa de Torneo Finalizada',
          text: data?.message || 'Esta partida del torneo ya concluyó. Revisa la llave para ver tu siguiente cruce o el resultado final.',
          icon: 'info',
          confirmButtonText: 'Ver Llave del Torneo',
          confirmButtonColor: '#f59e0b',
          background: '#180e07',
          color: '#fef3c7',
        }).then(() => {
          router.replace(getTournamentBracketUrl());
        });
        return;
      }
      triggerEpicDefeatSequence({
        bet: datos.current.coins,
        message: data?.message || "Esta partida ya ha concluido y fue liquidada."
      });
    });

    connection.on('ClaimRejected', (data: any) => {
      console.warn("[ClaimRejected] Reclamo rechazado:", data);
      setRivalTimeoutData(prev => ({ ...prev, isOpen: false, isClaiming: false }));
      Swal.fire({
        title: "Reclamo No Válido",
        text: data?.message || "Esta partida ya concluyó y no admite más reclamos.",
        icon: "warning",
        confirmButtonText: isTournamentRoom ? "Ver Llave del Torneo" : "Entendido",
        confirmButtonColor: "#f59e0b",
        background: "#180e07",
        color: "#fef3c7",
      }).then(() => {
        router.replace(isTournamentRoom ? getTournamentBracketUrl() : '/desk');
      });
    });

    return () => {
      connection.off('YouSurrendered');
      connection.off('GameAlreadyFinished');
      connection.off('ClaimRejected');
    };
  }, [connection, router]);

  // Listener para la liquidación de apuestas (Premio 80%, Comisión 20% del árbitro)
  useEffect(() => {
    if (!connection) return;

    const handlePayoutData = (data: any) => {
      console.log("[MatchFinishedPayout] Resumen de liquidación de monedas:", data);
      if (!data) return;

      let isWinner = !!data.isWinner;
      let finalData = data;

      // Si viene del broadcast grupal MatchFinishedPayoutNotice
      if (data.winnerUsername !== undefined || data.loserUsername !== undefined) {
        const currentUserName = (user?.name || "").toLowerCase().trim();
        const currentConnId = connection.connectionId;
        isWinner = (data.winnerUsername && data.winnerUsername.toLowerCase().trim() === currentUserName) ||
                   (data.winnerConnectionId && data.winnerConnectionId === currentConnId);

        finalData = {
          isWinner: isWinner,
          isSala: data.isSala,
          bet: data.bet,
          totalPot: data.totalPot,
          houseCommission: data.houseCommission,
          winnerPrize: data.winnerPrize,
          netGain: isWinner ? (data.isSala ? -data.bet : (data.winnerPrize - data.bet)) : -data.bet,
          newBalance: isWinner ? data.winnerNewBalance : data.loserNewBalance,
          newWins: isWinner ? data.winnerWins : data.loserWins,
          newLosses: isWinner ? data.winnerLosses : data.loserLosses,
          level: isWinner ? data.winnerLevel : data.loserLevel,
          message: isWinner ? data.winnerMessage : data.loserMessage,
          winnerName: data.winnerUsername,
          loserName: data.loserUsername,
          isTournament: data.isTournament,
          isTournamentFinal: data.isTournamentFinal,
          tournamentId: data.tournamentId,
          tournamentName: data.tournamentName,
          tournamentRound: data.tournamentRound,
          tournamentBuyIn: data.tournamentBuyIn,
          tournamentTotalPot: data.tournamentTotalPot,
          tournamentCommission: data.tournamentCommission,
          tournamentPrize: data.tournamentPrize,
          finalReady: data.finalReady,
          finalRoomName: data.finalRoomName,
        };
      }

      // Actualizar inmediatamente saldo y estadísticas en localStorage y Redux del usuario
      try {
        const stored = localStorage.getItem("pericon_user");
        if (stored) {
          const userObj = JSON.parse(stored);
          if (finalData.newBalance !== undefined && finalData.newBalance !== null) {
            userObj.coins = finalData.newBalance;
          }
          if (finalData.newWins !== undefined && finalData.newWins !== null) {
            userObj.wins = finalData.newWins;
          }
          if (finalData.newLosses !== undefined && finalData.newLosses !== null) {
            userObj.losses = finalData.newLosses;
          }
          if (finalData.level) {
            userObj.level = finalData.level;
          }
          localStorage.setItem("pericon_user", JSON.stringify(userObj));
          dispatch(setGamePlayer(userObj));
        }
      } catch (e) {
        console.error("Error al actualizar saldo y estadísticas en localStorage:", e);
      }

      setRivalTimeoutData(prev => ({ ...prev, isOpen: false }));
      isProcessingRef.current = false;
      setIsProcessingMove(false);

      if (finalData.isWinner) {
        playCoinWinSound();
        triggerEpicVictorySequence(finalData);
        return;
      }

      // Si no es ganador, activar la secuencia épica de derrota
      triggerEpicDefeatSequence(finalData);
    };

    connection.on('MatchFinishedPayout', handlePayoutData);
    connection.on('MatchFinishedPayoutNotice', handlePayoutData);

    return () => {
      connection.off('MatchFinishedPayout', handlePayoutData);
      connection.off('MatchFinishedPayoutNotice', handlePayoutData);
    };
  }, [connection, router]);

  // Listeners para Revancha 1 vs 1
  useEffect(() => {
    if (!connection) return;

    connection.on('RevanchaRequested1vs1', (data: { requesterName: string; gameId: number }) => {
      console.log("[RevanchaRequested1vs1] Solicitud de revancha recibida:", data);
      const reqName = data.requesterName || "Tu rival";
      setIsRematchPending(false);

      // CERRAR INMEDIATAMENTE CUALQUIER VENTANA DE VICTORIA O DERROTA PARA MOSTRAR LA PETICIÓN AL INSTANTE
      setVictoryModalData(prev => ({ ...prev, isOpen: false }));
      setDefeatModalData(prev => ({ ...prev, isOpen: false }));
      try { Swal.close(); } catch (_) {}

      playSynthSound?.('accept');
      Swal.fire({
        title: "⚔️ ¡PETICIÓN DE REVANCHA!",
        text: `${reqName} te ha solicitado una revancha. ¿Aceptas volver a jugar?`,
        icon: "question",
        showCancelButton: true,
        confirmButtonText: "¡Acepto la Revancha! ⚔️",
        confirmButtonColor: "#16a34a",
        cancelButtonText: "Rechazar ❌",
        cancelButtonColor: "#dc2626",
        timer: 20000,
        timerProgressBar: true,
        allowOutsideClick: false,
        customClass: {
          title: styles.customtitle,
          popup: styles.custompopup
        }
      }).then(async (res) => {
        const myName = user?.name && user.name !== 'nulo' ? user.name : 'Un jugador';
        if (res.isConfirmed) {
          try {
            Swal.fire({
              title: "🔄 Preparando Mesa...",
              text: "Aceptando revancha...",
              allowOutsideClick: false,
              didOpen: () => { Swal.showLoading(null); }
            });
            await safeSignalRInvoke(connection, "AnswerRevancha1vs1", idGame.current, true, myName);
          } catch (e) {
            console.error("Error al aceptar revancha 1vs1:", e);
          }
        } else {
          try {
            await safeSignalRInvoke(connection, "AnswerRevancha1vs1", idGame.current, false, myName);
          } catch (e) {
            console.error("Error al rechazar revancha 1vs1:", e);
          }
          router.replace("/desk");
        }
      });
    });

    connection.on('RevanchaRequestedPending1vs1', (data: { requesterName: string }) => {
      console.log("[RevanchaRequestedPending1vs1] Solicitud enviada en espera:", data);
      setIsRematchPending(true);
    });

    connection.on('RevanchaAccepted1vs1', (data: { responderName: string; gameId: number }) => {
      console.log("[RevanchaAccepted1vs1] Revancha aceptada:", data);
      setIsRematchPending(false);
      setVictoryModalData(prev => ({ ...prev, isOpen: false }));
      setDefeatModalData(prev => ({ ...prev, isOpen: false }));
      hasPaidOutRef.current = false;
      isGameOverRef.current = false;
      hasPlayedGameOverVoiceRef.current = false;
      try { Swal.close(); } catch (_) {}

      updatePointsAndTumba(0, 0);
      pointOne.current = 0;
      pointTwo.current = 0;
      setCurrentStake(1);
      currentStakeRef.current = 1;
      setLastStakeAskedBy(null);
      setTableCards([cpEightRef.current]);
      setPlayerCards([]);
      setIsWaitingHandChange1v1(false);
      hasTimedOut.current = false;
      setTimeLeft(30);

      vibrateDevice?.('winRound');
      playSynthSound?.('accept');
      triggerAnnouncement({
        type: 'acepto',
        title: '¡REVANCHA INICIADA!',
        subtitle: 'Comienza una nueva partida de revancha.',
        badge: 'REVANCHA'
      }, 3500);
    });

    connection.on('RevanchaRejected1vs1', (data: { responderName: string }) => {
      console.log("[RevanchaRejected1vs1] Revancha rechazada:", data);
      setIsRematchPending(false);
      setVictoryModalData(prev => ({ ...prev, isOpen: false }));
      setDefeatModalData(prev => ({ ...prev, isOpen: false }));
      const respName = data.responderName || "Tu contrincante";
      Swal.fire({
        title: "Revancha rechazada",
        text: `${respName} ha rechazado la revancha o no respondió a tiempo.`,
        icon: "info",
        confirmButtonColor: "#d97706",
        confirmButtonText: "Volver al Lobby",
        allowOutsideClick: false,
        customClass: {
          title: styles.customtitle,
          popup: styles.custompopup
        }
      }).then(() => {
        router.replace("/desk");
      });
    });

    return () => {
      connection.off('RevanchaRequested1vs1');
      connection.off('RevanchaRequestedPending1vs1');
      connection.off('RevanchaAccepted1vs1');
      connection.off('RevanchaRejected1vs1');
    };
  }, [connection, router, user]);

  // Listener para Mofa Criolla y Reacciones en Juego
  useEffect(() => {
    if (!connection) return;

    const handleReceiveGameReaction = (payload: any) => {
      console.log("[ReceiveGameReaction] Reacción recibida:", payload);
      if (!payload || !payload.reactionText) return;
      if (idGame.current > 0 && payload.gameId && payload.gameId !== idGame.current) return;

      const isOwnReaction = (payload.isPlayerOne === datos.current.flag);

      if (isOwnReaction) {
        if (playerTauntTimer.current) clearTimeout(playerTauntTimer.current);
        setPlayerTaunt({
          text: payload.reactionText,
          emoji: payload.emoji || '💬',
          senderName: payload.senderName || 'Tú'
        });
        playerTauntTimer.current = setTimeout(() => {
          setPlayerTaunt(null);
        }, 3500);

        speakPhrase(payload.reactionText, 1.05, 1.0);
      } else {
        if (opponentTauntTimer.current) clearTimeout(opponentTauntTimer.current);
        setOpponentTaunt({
          text: payload.reactionText,
          emoji: payload.emoji || '💬',
          senderName: payload.senderName || 'Rival'
        });
        opponentTauntTimer.current = setTimeout(() => {
          setOpponentTaunt(null);
        }, 3500);

        let pitch = 1.0;
        let rate = 1.05;
        const sName = (payload.senderName || '').toLowerCase();
        if (sName.includes('tibisay') || sName.includes('coromoto') || sName.includes('maría') || sName.includes('maria') || sName.includes('gloria')) {
          pitch = 1.25;
          rate = 1.1;
        } else if (sName.includes('rosendo')) {
          pitch = 0.85;
          rate = 0.95;
        } else if (sName.includes('cheo')) {
          pitch = 0.9;
          rate = 1.05;
        }

        speakPhrase(payload.reactionText, rate, pitch);
        playSynthSound('canto');
        vibrateDevice([60, 40, 60]);
      }
    };

    connection.on('ReceiveGameReaction', handleReceiveGameReaction);

    return () => {
      connection.off('ReceiveGameReaction', handleReceiveGameReaction);
      if (playerTauntTimer.current) clearTimeout(playerTauntTimer.current);
      if (opponentTauntTimer.current) clearTimeout(opponentTauntTimer.current);
    };
  }, [connection]);

  useEffect(() => {
    if (cardEffect) {
      const clock = setTimeout(() => {
        const cdSix: Card = paramCards[0];
        const cdTen: number = numCard;
        oponentCards.current = cdTen;
        if (paramFlag == true) {
          setTableCards([cdSix]);
        } else {
          const cdSeven: Card = paramCards[1];
          setTableCards([cdSix, cdSeven]);
        }
      }, 1000); // Espera 2 segundos antes de ejecutarse
      return () => {
        clearTimeout(clock);
        setCardEffect(false);
      }
    };
  }, [cardEffect]);

  const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  const shuffleCards = async () => {
    if (connection) {
      const numberGame: number = played?.game;
      const numberCard: string = "";
      const dato: Message = { game: numberGame, order: 105, content: numberCard };
      try {
        await new Promise(resolve => setTimeout(resolve, 1500));
        console.log("Enviando objeto al servidor:", dato);
        await safeSignalRInvoke(connection, "ChangeTurnSol", dato);
      } catch (error) {
        console.error("Error al enviar objeto al servidor:", error);
      };
    };
  };

  const endGame = async (x: number) => {
    // if (x == 9) setMessage("GANASTE EL JUEGO!!!");
    // else setMessage("PERDISTE EL JUEGO!!!");
    delay(1500);
    hasPaidOutRef.current = true;
    isGameOverRef.current = true;
    router.replace("/desk");
  };

  return (
    <main
      className='fixed inset-0 w-full h-[100dvh] max-h-[100dvh] overflow-hidden select-none bg-[#140a04] text-white'
      style={{ overscrollBehavior: 'none' }}
    >
      <GameAnnouncement announcement={announcement} />
      {isReconnecting && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-amber-600/95 text-white text-xs sm:text-sm font-bold px-5 py-2 rounded-full shadow-2xl backdrop-blur flex items-center gap-2.5 animate-pulse border-2 border-amber-300">
          <span className="w-2.5 h-2.5 rounded-full bg-yellow-300 animate-ping inline-block" />
          <span>Reconectando señal móvil... Tu partida está protegida</span>
        </div>
      )}
      <AudioDiagnosticModal isOpen={showAudioDiagnostic} onClose={() => setShowAudioDiagnostic(false)} voiceManager={voiceManagerRef.current} />
      <VictoryShowcaseModal
        isOpen={victoryModalData.isOpen}
        winnerName={victoryModalData.winnerName}
        winnerAvatar={victoryModalData.winnerAvatar}
        winnerStones={victoryModalData.winnerStones}
        loserName={victoryModalData.loserName}
        loserAvatar={victoryModalData.loserAvatar}
        loserStones={victoryModalData.loserStones}
        stakeCoins={victoryModalData.stakeCoins}
        isFriendlyRoom={isFriendlyRoom}
        isTournament={victoryModalData.isTournament}
        isTournamentFinal={victoryModalData.isTournamentFinal}
        tournamentName={victoryModalData.tournamentName}
        tournamentBuyIn={victoryModalData.tournamentBuyIn}
        tournamentTotalPot={victoryModalData.tournamentTotalPot}
        tournamentCommission={victoryModalData.tournamentCommission}
        tournamentPrize={victoryModalData.tournamentPrize}
        finalReady={victoryModalData.finalReady}
        isRematchPending={isRematchPending}
        onRequestRevancha={() => {
          setVictoryModalData(prev => ({ ...prev, isOpen: false }));
          handleRequestRevancha1vs1();
        }}
        onExitLobby={() => {
          hasPaidOutRef.current = true;
          isGameOverRef.current = true;
          setVictoryModalData(prev => ({ ...prev, isOpen: false }));
          if (victoryModalData.isTournament || isTournamentRoom) {
            const focus = victoryModalData.isTournamentFinal ? 'champion' : 'final';
            router.replace(getTournamentBracketUrl(victoryModalData.tournamentId, focus));
          } else {
            router.replace("/desk");
          }
        }}
      />

      {/* Cuadro Épico de Derrota con Cartas Originales y Desafío de Revancha */}
      <DefeatShowcaseModal
        isOpen={defeatModalData.isOpen}
        winnerName={defeatModalData.winnerName}
        winnerAvatar={defeatModalData.winnerAvatar}
        winnerStones={defeatModalData.winnerStones}
        loserName={defeatModalData.loserName}
        loserAvatar={defeatModalData.loserAvatar}
        loserStones={defeatModalData.loserStones}
        stakeCoins={defeatModalData.stakeCoins}
        newBalance={defeatModalData.newBalance}
        endReason={defeatModalData.endReason}
        isFriendlyRoom={isFriendlyRoom}
        isTournament={defeatModalData.isTournament}
        isTournamentFinal={defeatModalData.isTournamentFinal}
        tournamentName={defeatModalData.tournamentName}
        tournamentBuyIn={defeatModalData.tournamentBuyIn}
        tournamentTotalPot={defeatModalData.tournamentTotalPot}
        isRematchPending={isRematchPending}
        onRequestRevancha={() => {
          setDefeatModalData(prev => ({ ...prev, isOpen: false }));
          handleRequestRevancha1vs1();
        }}
        onExitLobby={() => {
          hasPaidOutRef.current = true;
          isGameOverRef.current = true;
          setDefeatModalData(prev => ({ ...prev, isOpen: false }));
          if (defeatModalData.isTournament || isTournamentRoom) {
            const focus = defeatModalData.isTournamentFinal ? 'final' : undefined;
            router.replace(getTournamentBracketUrl(defeatModalData.tournamentId, focus));
          } else {
            router.replace("/desk");
          }
        }}
      />

      {/* Modal de Alerta por Inactividad o Desconexión del Rival (30s o corte de internet) */}
      <RivalTimeoutModal
        isOpen={rivalTimeoutData.isOpen}
        rivalName={rivalTimeoutData.rivalName}
        rivalAvatar={rivalTimeoutData.rivalAvatar}
        reason={rivalTimeoutData.reason}
        initialSeconds={isOpponentBot() ? 0 : 30}
        isClaiming={rivalTimeoutData.isClaiming}
        onClaimVictory={handleClaimRivalTimeout}
        onWait={() => {
          console.log("[RivalTimeout] Esperando reconexión del rival...");
        }}
      />

      {/* Lobby de Espera para Sala Privada Amistosa 1 vs 1 */}
      {isFriendlyRoom && (!idGame.current || idGame.current === 0) && !hasConnected.current && (
        <div className="fixed inset-0 z-40 bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-gradient-to-b from-[#1c1308] via-[#140c05] to-[#0a0502] border-2 border-amber-500/60 rounded-3xl p-5 sm:p-7 shadow-2xl text-center">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-300 flex items-center justify-center mx-auto text-3xl shadow-lg border border-amber-200/50 mb-3 animate-pulse">
              🎴
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-amber-200 uppercase tracking-wide">
              {typeof roomName === 'string' && roomName.startsWith('sala-torneo-') ? 'MESA DE TORNEO 1 VS 1' : 'SALA PRIVADA 1 VS 1'}
            </h2>
            <p className="text-xs text-amber-300/80 font-semibold mt-1">
              {typeof roomName === 'string' && roomName.startsWith('sala-torneo-') ? 'Eliminación Directa • Esperando al oponente de tu llave' : 'Duelo Mano a Mano • Esperando a tu rival'}
            </p>

            {/* Código y Apuesta */}
            <div className="flex items-center justify-center gap-3 my-4">
              <div className="bg-black/60 border border-amber-500/40 px-3 py-1.5 rounded-xl">
                <span className="text-[10px] text-slate-400 block font-bold">MESA DE JUEGO</span>
                <span className="text-base sm:text-lg font-black text-amber-400 font-mono">{String(roomName).toUpperCase()}</span>
              </div>
              <div className="bg-black/60 border border-amber-500/40 px-3 py-1.5 rounded-xl">
                <span className="text-[10px] text-slate-400 block font-bold">INSCRIPCIÓN</span>
                <span className="text-base sm:text-lg font-black text-emerald-400">{typeof roomName === 'string' && roomName.startsWith('sala-torneo-') ? '✅ PAGADA' : '100 monedas'}</span>
              </div>
            </div>

            {/* Compartir link */}
            <div className="bg-black/70 border border-amber-500/30 rounded-2xl p-3 my-3">
              <span className="text-[11px] font-black uppercase text-amber-300 block text-left mb-1.5">
                🔗 Comparte este link con tu amigo:
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={typeof window !== 'undefined' ? window.location.href : ''}
                  className="flex-1 bg-black/60 border border-slate-700 text-slate-300 text-xs px-3 py-2 rounded-xl outline-none font-mono select-all truncate"
                />
                <button
                  type="button"
                  onClick={handleCopyFriendlyLink}
                  className="bg-amber-500 hover:bg-amber-400 text-black px-3 py-2 rounded-xl text-xs font-black flex items-center gap-1 transition active:scale-95 shadow shrink-0"
                >
                  {copiedLink ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedLink ? 'Copiado' : 'Copiar'}</span>
                </button>
              </div>

              <div className="mt-2.5 flex items-center justify-center">
                <button
                  type="button"
                  onClick={handleShareWhatsApp}
                  className="w-full bg-[#25D366] hover:bg-[#20ba59] text-white py-2 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition active:scale-95 shadow-md"
                >
                  <Share2 size={14} />
                  <span>Compartir por WhatsApp</span>
                </button>
              </div>
            </div>

            {/* Estado de Jugadores */}
            <div className="my-4 grid grid-cols-2 gap-2 text-left">
              <div className="bg-emerald-950/40 border border-emerald-500/40 rounded-xl p-2.5 flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center font-bold text-white text-xs">
                  P1
                </div>
                <div className="truncate">
                  <span className="text-[10px] text-emerald-400 font-bold block">Tú</span>
                  <span className="text-xs font-black text-white truncate block">{user?.name || 'Jugador 1'}</span>
                </div>
              </div>
              <div className="bg-stone-900/40 border border-dashed border-stone-600 rounded-xl p-2.5 flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-stone-800 flex items-center justify-center font-bold text-stone-400 text-xs animate-pulse">
                  ?
                </div>
                <div className="truncate">
                  <span className="text-[10px] text-stone-400 font-bold block">Rival</span>
                  <span className="text-xs font-semibold text-stone-300 truncate block">
                    {friendlyRoomState?.seats && friendlyRoomState.seats.length > 1 ? friendlyRoomState.seats[1]?.name || 'Conectado' : 'Esperando...'}
                  </span>
                </div>
              </div>
            </div>

            {/* Controles de Micrófono en Espera */}
            <div className="flex items-center justify-center gap-2 mb-4 bg-black/50 border border-amber-500/30 p-2 rounded-xl">
              <span className="text-xs text-amber-300/80 font-bold">Micrófono en vivo:</span>
              <button
                type="button"
                onClick={toggleVoiceMute}
                className={`px-3 py-1 rounded-lg text-xs font-black flex items-center gap-1 transition ${
                  isMicMuted ? 'bg-red-800 text-white' : 'bg-emerald-600 text-white'
                }`}
              >
                {isMicMuted ? <MicOff size={13} /> : <Mic size={13} />}
                <span>{isMicMuted ? 'Silenciado' : 'Activo'}</span>
              </button>
            </div>

            <button
              onClick={async () => {
                if (idGame.current > 0 && !hasPaidOutRef.current && !isGameOverRef.current && connection) {
                  try {
                    await safeSignalRInvoke(connection, "SurrenderGame1vs1", {
                      game: idGame.current,
                      order: 89,
                      content: playerown.current
                    });
                  } catch (e) {
                    console.error("Error al rendirse al salir:", e);
                  }
                }
                if (typeof roomName === 'string' && roomName.startsWith('sala-torneo-')) {
                  router.push(getTournamentBracketUrl());
                } else {
                  router.push('/desk');
                }
              }}
              className="text-xs text-red-400 hover:text-red-300 font-bold underline transition cursor-pointer"
            >
              {typeof roomName === 'string' && roomName.startsWith('sala-torneo-') ? 'Volver al bracket del torneo' : 'Cancelar y volver al escritorio'}
            </button>
          </div>
        </div>
      )}

      {/* Modal interactivo de Reto 3-6-9 (Pedir) para Móvil y Desktop */}
      {pedirChallenge && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-md z-[100] flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-gradient-to-b from-amber-950 via-stone-900 to-black border-2 border-yellow-400 rounded-3xl p-5 max-w-sm sm:max-w-md w-full shadow-[0_0_50px_rgba(234,179,8,0.7)] text-center relative overflow-hidden">
            {/* Ícono de Espadas animado */}
            <div className="text-4xl mb-2 animate-bounce">⚔️</div>

            <h2 className="text-xl sm:text-2xl font-black text-yellow-300 uppercase tracking-wide drop-shadow">
              ¡{(pedirChallenge?.challengerName || 'Tu rival').toUpperCase()} PIDE POR {pedirChallenge.targetStake}!
            </h2>

            <p className="text-stone-200 text-xs sm:text-sm mt-2 font-medium leading-relaxed">
              ¿Aceptas jugar esta mano por <span className="font-extrabold text-yellow-400 text-sm sm:text-base">{pedirChallenge.targetStake} piedras</span>?
              <br />
              <span className="text-amber-200/80 text-[11px] block mt-1">
                Si rechazas, tu rival se lleva {pedirChallenge.rejectReward} piedra(s) de inmediato.
              </span>
            </p>

            {/* Barra de progreso de tiempo */}
            <div className="w-full bg-stone-800 rounded-full h-2.5 my-4 overflow-hidden border border-yellow-500/40">
              <div 
                className="bg-yellow-400 h-full transition-all duration-1000 ease-linear rounded-full"
                style={{ width: `${(pedirChallenge.timeLeft / 12) * 100}%` }}
              />
            </div>
            <div className="text-[11px] text-amber-300 font-extrabold uppercase tracking-wider mb-4">
              ⏱️ Tiempo para responder: {pedirChallenge.timeLeft}s
            </div>

            {/* Botones de acción táctiles y grandes para celular */}
            <div className="flex flex-col gap-2.5 w-full">
              <button
                onClick={() => handleAnswerPedir('accept')}
                className="w-full bg-gradient-to-r from-emerald-600 via-green-600 to-emerald-700 hover:from-emerald-500 hover:to-green-500 active:scale-95 text-white font-black py-3 px-4 rounded-2xl text-base sm:text-lg shadow-lg border border-emerald-400 flex items-center justify-center gap-2 cursor-pointer transition-transform"
              >
                <span className="text-xl">✅</span>
                <span>¡Sí, Acepto!</span>
              </button>

              <div className="flex gap-2 w-full">
                <button
                  onClick={() => handleAnswerPedir('deny')}
                  className="flex-1 bg-gradient-to-r from-rose-700 to-red-600 hover:from-rose-600 hover:to-red-500 active:scale-95 text-white font-black py-2.5 px-3 rounded-2xl text-sm sm:text-base shadow-lg border border-rose-400 flex items-center justify-center gap-1.5 cursor-pointer transition-transform"
                >
                  <span>❌</span>
                  <span>No Quiero</span>
                </button>

                {pedirChallenge.canDoblar && (
                  <button
                    onClick={() => handleAnswerPedir('doblar')}
                    className="flex-1 bg-gradient-to-r from-amber-600 via-yellow-500 to-amber-600 hover:from-amber-500 hover:to-yellow-400 active:scale-95 text-black font-black py-2.5 px-3 rounded-2xl text-sm sm:text-base shadow-lg border border-yellow-300 flex items-center justify-center gap-1.5 cursor-pointer transition-transform"
                  >
                    <span>⚡</span>
                    <span>Doblo a {pedirChallenge.targetStake === 3 ? 6 : 9}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Fondo oficial del juego con fijación acelerada por GPU para iOS / Safari / Android */}
      <div 
        className="fixed inset-0 z-0 bg-[#140a04] bg-cover bg-center bg-no-repeat pointer-events-none"
        style={{ backgroundImage: "url('/bg.jpg')" }}
      />
      <div className='bg-goat absolute inset-0 z-0 pointer-events-none'></div>
      <div className='flex flex-col h-full w-full relative overflow-hidden'>
        {/* UI content */}
        <div className='relative z-10'>
          <div className='flex justify-between items-center w-full max-w-4xl mx-auto pt-2 pb-1 px-2 sm:px-6'>
            {/* Temporizador 30s con indicador de turno */}
            <div className={`flex items-center gap-1 sm:gap-1.5 px-2 py-1 rounded-xl border backdrop-blur-md shadow-md transition-all shrink-0 ${
              isMyTurn 
                ? (timeLeft <= 10 
                    ? 'bg-red-950/85 border-red-500 ring-2 ring-red-500/50 animate-pulse' 
                    : 'bg-emerald-950/85 border-emerald-500/60 ring-1 ring-emerald-400/40') 
                : 'bg-stone-900/80 border-amber-900/40 opacity-90'
            }`}>
              <span className='text-xs sm:text-base'>⏱️</span>
              <div className='flex flex-col text-left'>
                <span className={`text-[8px] sm:text-[9px] font-black uppercase tracking-wider leading-none ${
                  isMyTurn ? (timeLeft <= 10 ? 'text-red-400' : 'text-emerald-400') : 'text-amber-400/70'
                }`}>
                  {isMyTurn ? 'Tu turno' : 'Turno rival'}
                </span>
                <span className={`text-xs sm:text-sm font-black font-mono leading-tight ${
                  isMyTurn ? (timeLeft <= 10 ? 'text-red-300' : 'text-emerald-200') : 'text-stone-300'
                }`}>
                  00:{timeLeft.toString().padStart(2, '0')}
                </span>
              </div>
            </div>

            {/* Marcador de Piedras Centrado y con Espacio Asegurado */}
            <div className='flex justify-center shrink-0 mx-1'>
              <Stone
                stoneone={visiblePoints.own}
                stonetwo={visiblePoints.opp}
                isTumbaOne={visiblePoints.own >= 9 || (partown === 1 && visiblePoints.own === 8)}
                isTumbaTwo={visiblePoints.opp >= 9 || (partopp === 1 && visiblePoints.opp === 8)}
              />
            </div>

            {/* Controles de la derecha: Agrupados de forma compacta y elegante */}
            <div className='flex items-center gap-1 sm:gap-1.5 shrink-0'>
              {/* Botón de Sonido del Juego y Desbloqueador de Audio */}
              <button
                type='button'
                onClick={handleToggleSound}
                className={`h-8 w-8 sm:h-9 sm:w-9 rounded-xl border shadow flex items-center justify-center transition-all cursor-pointer ${
                  isSoundMutedState 
                    ? 'bg-stone-800/90 hover:bg-stone-700 border-stone-600 text-stone-400' 
                    : 'bg-amber-950/80 hover:bg-amber-900 border-amber-600/60 text-amber-300'
                }`}
                title={isSoundMutedState ? 'Sonido desactivado (Clic para activar)' : 'Sonido activo (Clic para silenciar)'}
              >
                <span className='text-xs sm:text-sm'>{isSoundMutedState ? '🔇' : '🔊'}</span>
              </button>

              {/* Botones de Voz WebRTC (ocultos sin badge de Bot para discreción total) */}
              {!isOpponentBot() && (
                <>
                  {/* Botón Micrófono 1 vs 1 */}
                  <button
                    type='button'
                    onClick={toggleVoiceMute}
                    className={`h-8 w-8 sm:h-9 sm:w-9 rounded-xl border shadow flex items-center justify-center transition-all cursor-pointer ${
                      isMicMuted
                        ? 'bg-red-950/85 hover:bg-red-900 border-red-500/50 text-red-300'
                        : 'bg-emerald-950/85 hover:bg-emerald-900 border-emerald-500/70 text-emerald-300 shadow-emerald-500/25 ring-1 ring-emerald-500/40'
                    }`}
                    title={isMicMuted ? 'Micrófono SILENCIADO (Clic para activar)' : 'Micrófono EN VIVO (Clic para silenciar)'}
                  >
                    {isMicMuted ? <MicOff size={14} /> : <Mic size={14} className={speakingPeers[datos.current.flag ? 0 : 1] ? 'text-emerald-400 animate-pulse' : ''} />}
                  </button>

                  {/* Botón Ensordecer 1 vs 1 (Solo desktop/tablet para no desbordar en móvil) */}
                  <button
                    type='button'
                    onClick={toggleDeafenAudio}
                    className={`hidden sm:flex h-8 w-8 sm:h-9 sm:w-9 rounded-xl border shadow items-center justify-center transition-all cursor-pointer ${
                      isDeafened
                        ? 'bg-red-950/85 hover:bg-red-900 border-red-500/50 text-red-300'
                        : 'bg-stone-900/90 hover:bg-stone-800 border-stone-600/60 text-stone-300'
                    }`}
                    title={isDeafened ? 'Audio ensordecido (Clic para escuchar al rival)' : 'Ensordecer audio del rival'}
                  >
                    {isDeafened ? <VolumeX size={14} /> : <Volume2 size={14} />}
                  </button>
                </>
              )}

              {/* Botón de Diagnóstico y Prueba de Audio y Micrófono (Solo desktop/tablet) */}
              <button
                type='button'
                onClick={() => setShowAudioDiagnostic(true)}
                className='hidden sm:flex h-8 w-8 sm:h-9 sm:w-9 rounded-xl border border-amber-500/40 bg-stone-900/90 hover:bg-amber-950 text-amber-300 shadow items-center justify-center transition-all cursor-pointer'
                title='Probar y diagnosticar voces y micrófono en vivo'
              >
                <span className='text-xs sm:text-sm'>🎧</span>
              </button>

              {/* Indicador de Señal de Red / Latencia en Vivo (Solo desktop/tablet) */}
              <div
                className="hidden sm:flex h-8 sm:h-9 px-2 sm:px-2.5 rounded-xl border border-stone-700/60 bg-stone-900/90 shadow items-center gap-1.5 text-[11px] font-semibold text-stone-300 select-none cursor-help"
                title={
                  isReconnecting
                    ? "Reconectando señal móvil... Tu partida está protegida."
                    : pingMs !== null
                    ? `Ping: ${pingMs}ms. Calidad de red: ${pingMs < 150 ? 'Excelente' : pingMs < 350 ? 'Buena' : 'Lenta'}`
                    : "Conexión en vivo activa"
                }
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    isReconnecting
                      ? 'bg-amber-500 animate-ping'
                      : pingMs !== null && pingMs > 350
                      ? 'bg-amber-400'
                      : 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                  }`}
                />
                <span className="hidden md:inline text-[10px] text-stone-400 font-mono">
                  {isReconnecting ? "Reconectando" : pingMs !== null ? `${pingMs}ms` : "En vivo"}
                </span>
              </div>

              {/* Botón Salir (Abandonar y rendirse) */}
              <button
                onClick={handleSurrenderClick}
                className='h-8 w-8 sm:h-9 sm:w-9 rounded-xl bg-red-700/90 hover:bg-red-600 active:scale-95 text-white border border-red-500/50 shadow flex items-center justify-center transition-all cursor-pointer shrink-0'
                title='Abandonar partida'
              >
                <span className='text-xs sm:text-sm'>🚪</span>
              </button>
            </div>
          </div>
          {/* Dynamic content */}
          <div className='flex items-center justify-center h-full'>
            <div className='relative'>
              {showOverlay && (
                <div className='fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 flex-col'>
                  <div className='text-white text-2xl'>{textOverlay}</div>
                  {
                    imageOverlay &&
                    <Image src={imageOverlay} alt='overlay' width={300} height={300}
                      className={`w-10/12 max-w-xl h-auto`} />
                  }
                  {ctaLinkOverlay && ctaTextOverlay && (
                    <Link
                      href={ctaLinkOverlay}
                      className={`text-black bg-yellow my-4 px-6 py-2 text-lg 
                        opacity-100 hover:opacity-80 scale-100 hover:scale-95
                        duration-150 rounded-xl font-bold`} >
                      {ctaTextOverlay}
                    </Link>
                  )}
                </div>
              )}
              {/* Área de la Mesa */}
              <div
                className='flex justify-center items-center w-full fixed top-[130px] left-0'
                style={{ height: 'calc(100vh - 220px)' }}>
                <div
                  className={`${isDesktop ? 'bg-table' : 'bg-tablev'} w-full h-full`} />
              </div>

              {/* Contenido sobre la Mesa */}
              <div
                className='z-10 relative text-white flex flex-col justify-between h-full'
                style={{ height: 'calc(100vh - 160px)' }}
              >
                {/* Oponente */}
                <div className='flex justify-center relative'>
                  {/* Burbuja de Mofa Oponente */}
                  {opponentTaunt && (
                    <div className='absolute top-full mt-1 sm:mt-2 left-1/2 -translate-x-1/2 z-50 pointer-events-none animate-in zoom-in-75 fade-in duration-200'>
                      <div className='relative bg-stone-900/95 border-2 border-amber-400 text-amber-200 px-3 py-1.5 rounded-2xl shadow-2xl flex items-center gap-1.5 text-xs sm:text-sm font-black whitespace-nowrap drop-shadow-[0_4px_12px_rgba(0,0,0,0.9)] ring-2 ring-black/60'>
                        <span className='text-base sm:text-lg animate-bounce'>{opponentTaunt.emoji}</span>
                        <span className='tracking-wide'>{opponentTaunt.text}</span>
                        <div className='absolute -top-2 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-b-[8px] border-b-amber-400'></div>
                      </div>
                    </div>
                  )}
                  <div className={`flex flex-col items-center rounded-2xl p-1 sm:p-1.5 transition-all duration-300 ${
                    !isMyTurn 
                      ? 'glow-gold-life border-2 border-yellow-400 bg-yellow-950/70 shadow-ground scale-105' 
                      : 'border-2 border-transparent'
                  }`}>
                    <div className='mt-[-25px] sm:mt-[-35px]'>
                      <div className='relative w-[85px] sm:w-[100px] h-[80px] sm:h-[90px] mt-6 flex justify-center items-center'>
                        <div className='absolute inset-0 bg-white z-0 w-[70px] sm:w-[82px] h-[75px] sm:h-[90px] ml-[8px] sm:ml-[10px]' />
                        <Image
                          src={oponent.avatar} alt='avatar' width={70} height={70}
                          className='absolute z-10 w-[60px] h-[60px] sm:w-[70px] sm:h-[70px]' />
                        <div className='absolute z-20'>
                          <Image
                            src='/overlay.png' alt='overlay' width={120} height={120} />
                        </div>
                        {/* Micrófono / Estado de voz rival */}
                        <div
                          className={`absolute bottom-0 right-1 sm:right-2 z-30 w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center text-[10px] shadow border transition-all ${
                            speakingPeers[datos.current.flag ? 1 : 0]
                              ? 'bg-emerald-500 border-emerald-300 text-white animate-bounce ring-2 ring-emerald-400'
                              : (voicePeerStates[datos.current.flag ? 1 : 0]?.isMuted ? 'bg-red-950 border-red-500 text-red-300' : 'bg-black/80 border-amber-500/50 text-emerald-400')
                          }`}
                          title={speakingPeers[datos.current.flag ? 1 : 0] ? 'El rival está hablando' : (voicePeerStates[datos.current.flag ? 1 : 0]?.isMuted ? 'Rival silenciado' : 'Micrófono rival listo')}
                        >
                          {speakingPeers[datos.current.flag ? 1 : 0] ? <Mic size={12} className='animate-pulse' /> : (voicePeerStates[datos.current.flag ? 1 : 0]?.isMuted ? <MicOff size={11} /> : <Mic size={11} />)}
                        </div>
                      </div>
                      <div className='text-center text-white font-bold text-xs sm:text-sm truncate max-w-[100px]'>
                        @{datos.current.flag == true ? datos.current.nametwo : datos.current.nameone}
                        {/*  @{oponent.username} */}
                      </div>
                    </div>
                    {!isMyTurn && (
                      <div className='mt-0.5 bg-yellow-400 text-black font-black text-[9px] sm:text-[10px] px-2 py-0.5 rounded-full uppercase tracking-wider shadow-md animate-pulse'>
                        ⭐ Turno Rival
                      </div>
                    )}
                  </div>

                  <div className='flex flex-row ml-2 sm:ml-3'>
                    {Array.from({ length: oponentCards.current }, (_, index) => (
                      <div
                        key={index}
                        style={{
                          animationDelay: `${index * 150}ms`
                        }}
                        className={`
                          ${oponentCardStyle(index)}
                          ${isDealing ? 'animate-in fade-in slide-in-from-top-12 zoom-in-75 duration-700' : ''}
                          transition-all duration-500
                        `}
                      >
                        <Image
                          src='/card_back.png' alt={`Carta ${index + 1}`}
                          width={68} height={96}
                          className='w-[44px] h-[64px] sm:w-[62px] sm:h-[88px] rounded shadow-md object-contain'
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Elemento Central: Mazo, La Vida y Zona de Cartas Jugadas (Optimizado Celular) */}
                <div className='flex justify-center w-full px-1'>
                  <div className='flex flex-row items-center gap-1.5 sm:gap-4 bg-black/40 backdrop-blur-md px-2 sm:px-4 py-1.5 sm:py-2 rounded-2xl border border-amber-900/50 shadow-2xl max-w-[98vw]'>
                    {/* Mazo */}
                    <div className='text-center text-white relative flex flex-col items-center'>
                      <div className='relative shadow-ground rounded-lg overflow-hidden border border-amber-800/60 bg-amber-950/40 p-0.5 hover:scale-105 transition-transform'>
                        <Image
                          src='/card_back.png' width={68} height={96} alt='Mazo'
                          className='w-[44px] h-[64px] sm:w-[62px] sm:h-[88px] rounded shadow-sm object-contain'
                        />
                      </div>
                      <span className='text-[9px] sm:text-[10px] text-amber-300/80 font-bold block mt-0.5 tracking-wider uppercase'>Mazo</span>
                    </div>  

                    {/* La Vida (si existe en tableCards[0]) */}
                    {tableCards && tableCards.length > 0 && tableCards[0] && (
                      <div className='relative flex flex-col items-center animate-in fade-in zoom-in-75 duration-500'>
                        <div className='relative rounded-lg p-0.5 glow-gold-life border-2 border-yellow-400 bg-yellow-950/60 shadow-ground'>
                          <Image
                            src={tableCards[0]?.image && typeof tableCards[0].image === 'string' && tableCards[0].image.startsWith('/') ? tableCards[0].image : '/card_back.png'}
                            alt='Vida'
                            width={68}
                            height={96}
                            className='w-[44px] h-[64px] sm:w-[62px] sm:h-[88px] rounded object-contain'
                          />
                        </div>
                        <span className='text-[9px] sm:text-[10px] text-amber-300 font-extrabold block mt-0.5 tracking-wider uppercase drop-shadow'>Vida</span>
                      </div>
                    )}

                    {/* Línea divisoria sutil */}
                    <div className='h-14 sm:h-16 w-px bg-amber-500/20 mx-0.5 sm:mx-1'></div>

                    {/* Cartas lanzadas en la mesa (Máximo 2 cartas enfrentadas con pausa para apreciar) */}
                    <div className='flex flex-row gap-2 sm:gap-3 items-center min-w-[130px] sm:min-w-[170px] justify-center min-h-[85px] sm:min-h-[105px]'>
                      {tableCards && tableCards.slice(1).map((card: any, index: any) => {
                        const isOpponentCard = card?.playedBy
                          ? card.playedBy === 'opp'
                          : ((index === 0 && !roundturn.current) || (index === 1 && roundturn.current));
                        return (
                          <div
                            key={`${card.id}-${index}`}
                            className={`
                              relative flex flex-col items-center
                              ${isReturningToDeck 
                                ? 'card-glide-to-deck' 
                                : isOpponentCard 
                                  ? 'card-glide-in-opp' 
                                  : 'card-glide-in-player'
                              }
                            `}
                          >
                            <div className={`
                              rounded-lg shadow-ground border overflow-hidden hover:scale-105 transition-all
                              ${trickWinner 
                                ? ((trickWinner === 'player' && !isOpponentCard) || (trickWinner === 'opp' && isOpponentCard)
                                    ? 'border-amber-400 ring-2 ring-amber-400/80' 
                                    : 'border-stone-700 opacity-80')
                                : 'border-black/50'
                              }
                            `}>
                              <Image
                                src={card?.image && typeof card.image === 'string' && card.image.startsWith('/') ? card.image : '/card_back.png'}
                                alt='Carta en mesa'
                                width={72}
                                height={102}
                                className='w-[48px] h-[70px] sm:w-[66px] sm:h-[94px] rounded object-contain'
                              />
                            </div>
                            
                            <div className='flex flex-col items-center mt-1'>
                              <span className={`text-[9px] sm:text-[10px] font-black uppercase px-1.5 py-0.2 rounded-full shadow ${
                                isOpponentCard ? 'bg-rose-950/80 text-rose-300 border border-rose-500/40' : 'bg-emerald-950/80 text-emerald-300 border border-emerald-500/40'
                              }`}>
                                {isOpponentCard ? 'Rival' : 'Tú'}
                              </span>
                              {trickWinner && (
                                <span className={`text-[8px] sm:text-[9px] font-extrabold mt-0.5 px-1 rounded shadow animate-pulse ${
                                  (trickWinner === 'player' && !isOpponentCard) || (trickWinner === 'opp' && isOpponentCard)
                                    ? 'bg-amber-400 text-black'
                                    : 'bg-black/60 text-stone-400'
                                }`}>
                                  {(trickWinner === 'player' && !isOpponentCard) || (trickWinner === 'opp' && isOpponentCard)
                                    ? '⭐ Ganó'
                                    : '❌ Perdió'}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                      {(!tableCards || tableCards.length <= 1) && (
                        <span className='text-[11px] sm:text-xs text-amber-200/40 italic px-2 select-none'>
                          Mesa limpia
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Indicador de Regla del Pelao / Negar 5 de Oro */}
                {(() => {
                  const currentLifeId = cpEightRef.current?.id ?? -1;
                  const isOppLead = roundturn.current === false && switchturn.current === true;
                  const isOppTrump = isOppLead && (cpoppRef.current?.id !== undefined && cpoppRef.current.id !== -1)
                    ? isTrumpCard(cpoppRef.current.id, currentLifeId)
                    : false;
                  const playerHasTrump = playerCards.some(c => isTrumpCard(c.id, currentLifeId));
                  const isFirstBaza = playerCards.length === 3;
                  const hasCincoDeOro = playerCards.some(c => c.id === 4);
                  const trumpsCount = playerCards.filter(c => isTrumpCard(c.id, currentLifeId)).length;
                  const canDenyCinco = isFirstBaza && hasCincoDeOro && trumpsCount === 1;
                  const isPelaoActive = playerCards.length > 1 && isOppTrump && playerHasTrump;

                  if (!isPelaoActive) return null;

                  if (canDenyCinco) {
                    return (
                      <div className='flex justify-center mb-1.5 sm:mb-2 animate-bounce-subtle px-2'>
                        <div className='flex items-center gap-1.5 sm:gap-2 bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-black px-3 py-1 sm:px-4 sm:py-1.5 rounded-full font-black text-[11px] sm:text-xs shadow-xl border-2 border-yellow-200 text-center leading-tight'>
                          <span className='text-xs sm:text-sm'>👑</span>
                          <span>5 DE ORO: ¡Puedes negarlo y tirar otra carta, o jugarlo!</span>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div className='flex justify-center mb-1.5 sm:mb-2 animate-bounce-subtle px-2'>
                      <div className='flex items-center gap-1.5 sm:gap-2 bg-gradient-to-r from-amber-600 via-yellow-500 to-amber-600 text-black px-3 py-1 sm:px-4 sm:py-1 rounded-full font-black text-[11px] sm:text-xs shadow-xl border-2 border-amber-300 text-center leading-tight'>
                        <span className='text-xs sm:text-sm'>⚡</span>
                        <span>PELAO: ¡Salieron con triunfo, debes lanzar triunfo!</span>
                      </div>
                    </div>
                  );
                })()}

                {/* Contador de tiempo para decisión de Tumba */}
                {tumbaCountdown !== null && (
                  <div className='flex justify-center mb-3 animate-pulse'>
                    <div className='flex flex-col sm:flex-row items-center gap-2 bg-gradient-to-r from-stone-900 via-black to-stone-900 border-2 border-yellow-400 text-yellow-300 px-5 py-2 rounded-2xl shadow-2xl'>
                      <div className='flex items-center gap-2 font-black text-xs sm:text-sm tracking-wide'>
                        <span className='text-lg sm:text-xl'>⏳</span>
                        <span>ANALIZA TUS CARTAS Y LA VIDA</span>
                      </div>
                      <div className='bg-yellow-400 text-black font-black text-xs sm:text-sm px-2.5 py-0.5 rounded-full shadow'>
                        Decisión en: {tumbaCountdown}s
                      </div>
                    </div>
                  </div>
                )}

                {/* Aviso cuando el rival está decidiendo en Tumba */}
                {isWaitingOppTumba && (
                  <div className='flex justify-center mb-3 animate-pulse'>
                    <div className='flex flex-col sm:flex-row items-center gap-2 bg-gradient-to-r from-stone-900 via-black to-stone-900 border-2 border-amber-500 text-amber-300 px-5 py-2 rounded-2xl shadow-2xl'>
                      <div className='flex items-center gap-2 font-black text-xs sm:text-sm tracking-wide'>
                        <span className='text-lg sm:text-xl'>⏳</span>
                        <span>EL RIVAL ESTÁ EN TUMBA</span>
                      </div>
                      <div className='bg-amber-500 text-black font-black text-xs sm:text-sm px-2.5 py-0.5 rounded-full shadow'>
                        Esperando su decisión...
                      </div>
                    </div>
                  </div>
                )}

                {/* Player */}
                <div className='flex justify-center mb-2 sm:mb-4 relative'>
                  {/* Burbuja de Mofa Jugador */}
                  {playerTaunt && (
                    <div className='absolute -top-12 sm:-top-14 left-1/2 -translate-x-1/2 z-50 pointer-events-none animate-in zoom-in-75 fade-in duration-200'>
                      <div className='relative bg-stone-900/95 border-2 border-yellow-400 text-yellow-300 px-3 py-1.5 rounded-2xl shadow-2xl flex items-center gap-1.5 text-xs sm:text-sm font-black whitespace-nowrap drop-shadow-[0_4px_12px_rgba(0,0,0,0.9)] ring-2 ring-black/60'>
                        <span className='text-base sm:text-lg animate-bounce'>{playerTaunt.emoji}</span>
                        <span className='tracking-wide'>{playerTaunt.text}</span>
                        <div className='absolute -bottom-2 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[8px] border-t-yellow-400'></div>
                      </div>
                    </div>
                  )}
                  <div className={`flex flex-col items-center rounded-2xl p-1 sm:p-1.5 transition-all duration-300 ${
                    isMyTurn && !isProcessingMove && tumbaCountdown === null && !isWaitingOppTumba
                      ? 'glow-gold-life border-2 border-yellow-400 bg-yellow-950/70 shadow-ground scale-105' 
                      : 'border-2 border-transparent'
                  }`}>
                    <div className=''>
                      <div className='relative w-[85px] sm:w-[100px] h-[80px] sm:h-[90px] flex justify-center items-center'>
                        <div className='absolute inset-0 bg-white z-0 w-[70px] sm:w-[82px] h-[75px] sm:h-[90px] ml-[8px] sm:ml-[10px]' />
                        <img
                          src={gameplayer?.avatarUrl && gameplayer.avatarUrl.length > 5 ? gameplayer.avatarUrl : '/avatar.png'}
                          alt='avatar'
                          className='absolute z-10 w-[60px] h-[60px] sm:w-[70px] sm:h-[70px] object-cover rounded-full'
                        />
                        <div className='absolute z-20'>
                          <Image
                            src='/overlay.png' alt='overlay' width={120} height={120} />
                        </div>
                        {/* Micrófono / Estado de voz propio */}
                        <div
                          className={`absolute bottom-0 right-1 sm:right-2 z-30 w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center text-[10px] shadow border transition-all ${
                            speakingPeers[datos.current.flag ? 0 : 1]
                              ? 'bg-emerald-500 border-emerald-300 text-white animate-bounce ring-2 ring-emerald-400'
                              : (isMicMuted ? 'bg-red-950 border-red-500 text-red-300' : 'bg-black/80 border-amber-500/50 text-emerald-400')
                          }`}
                          title={speakingPeers[datos.current.flag ? 0 : 1] ? 'Estás hablando' : (isMicMuted ? 'Micrófono silenciado' : 'Micrófono activo')}
                        >
                          {speakingPeers[datos.current.flag ? 0 : 1] ? <Mic size={12} className='animate-pulse' /> : (isMicMuted ? <MicOff size={11} /> : <Mic size={11} />)}
                        </div>
                      </div>
                      <div className='text-center text-white font-bold text-xs sm:text-sm truncate max-w-[100px]'>
                        @{datos.current.flag == false ? datos.current.nametwo : datos.current.nameone}
                        {/* @{user.name} */}
                      </div>
                    </div>
                    {isMyTurn && !isProcessingMove && tumbaCountdown === null && !isWaitingOppTumba && (
                      <div className='mt-0.5 bg-yellow-400 text-black font-black text-[9px] sm:text-[10px] px-2 py-0.5 rounded-full uppercase tracking-wider shadow-md animate-pulse'>
                        ⭐ Tu Turno
                      </div>
                    )}
                  </div>

                  <div className={`flex flex-row ml-2 sm:ml-3 relative z-20 ${isProcessingMove || isDealing || isReturningToDeck || tumbaCountdown !== null || isWaitingOppTumba ? 'pointer-events-none opacity-60 cursor-not-allowed' : ''}`}>
                    {playerCards && (() => {
                      const currentLifeId = cpEightRef.current?.id ?? -1;
                      const isOppLead = roundturn.current === false && switchturn.current === true;
                      const isOppTrump = isOppLead && (cpoppRef.current?.id !== undefined && cpoppRef.current.id !== -1)
                        ? isTrumpCard(cpoppRef.current.id, currentLifeId)
                        : false;
                      const playerHasTrump = playerCards.some(c => isTrumpCard(c.id, currentLifeId));
                      const isFirstBaza = playerCards.length === 3;
                      const hasCincoDeOro = playerCards.some(c => c.id === 4);
                      const trumpsCount = playerCards.filter(c => isTrumpCard(c.id, currentLifeId)).length;
                      const canDenyCinco = isFirstBaza && hasCincoDeOro && trumpsCount === 1;
                      const isPelaoActive = isOppTrump && playerHasTrump && !canDenyCinco;

                      return playerCards.map((card, index) => {
                        const isTrump = isTrumpCard(card.id, currentLifeId);
                        const isBlockedByPelao = isPelaoActive && !isTrump;

                        return (
                          <div
                            key={card.id}
                            style={{
                              animationDelay: `${index * 150}ms`,
                              transitionDelay: `${index * 40}ms`
                            }}
                            className={`
                              ${playerCardStyle(index)} cursor-pointer duration-300 touch-card relative
                              ${selectedCard?.image === card.image && `opacity-50 scale-95`}
                              ${isDealing ? 'animate-in fade-in slide-in-from-bottom-12 zoom-in-75 duration-700' : ''}
                              ${isBlockedByPelao ? 'opacity-30 grayscale filter pointer-events-none cursor-not-allowed scale-95' : ''}
                              ${isPelaoActive && isTrump ? 'scale-105' : ''}
                              ${!isBlockedByPelao ? 'active:scale-110 active:-translate-y-5 sm:hover:-translate-y-4 sm:hover:scale-105 hover:shadow-2xl transition-all' : ''}
                            `}
                            onClick={() => {
                              if ((switchturn.current || isMyTurn) && !isProcessingMove && !isDealing && tumbaCountdown === null && !isWaitingOppTumba) {
                                handleCardClick(card);
                              }
                            }}
                          >
                            {isPelaoActive && isTrump && (
                              <div className='absolute -top-3 left-1/2 -translate-x-1/2 bg-amber-400 text-amber-950 font-black text-[9px] px-1.5 py-0.5 rounded-full shadow border border-amber-200 uppercase tracking-tighter whitespace-nowrap z-30 animate-pulse'>
                                Triunfo
                              </div>
                            )}
                            <Image
                              src={card?.image && typeof card.image === 'string' && card.image.startsWith('/') ? card.image : '/card_back.png'}
                              width={72}
                              height={102}
                              alt={`Carta ${index + 1}`}
                              className={`w-[50px] h-[74px] sm:w-[68px] sm:h-[98px] rounded shadow-md object-contain ${isPelaoActive && isTrump ? 'ring-4 ring-amber-400 ring-offset-2 ring-offset-emerald-950 shadow-xl shadow-amber-400/50' : ''}`}
                            />
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>



                {/* Botones de Acción y Temporizador */}
                <div className='fixed right-2 bottom-3 sm:bottom-6 sm:right-6 z-30 flex flex-row items-center gap-1.5'>
                  {/* Menú Flotante de Mofa Criolla */}
                  <div className='relative'>
                    {showTauntMenu && (
                      <div className='absolute bottom-full mb-2 right-0 z-50 bg-stone-900/95 border-2 border-amber-500/80 rounded-2xl p-2 shadow-2xl backdrop-blur-md flex flex-col gap-1 min-w-[200px] sm:min-w-[220px] animate-in zoom-in-95 fade-in duration-150'>
                        <div className='text-[10px] font-black uppercase text-amber-400/90 px-2 py-0.5 border-b border-amber-500/30 flex justify-between items-center'>
                          <span>🎭 Mofa Criolla</span>
                          <button onClick={() => setShowTauntMenu(false)} className='text-stone-400 hover:text-white p-0.5 text-xs'>✕</button>
                        </div>
                        {TAUNT_PRESETS.map((t) => (
                          <button
                            key={t.key}
                            disabled={tauntCooldown > 0}
                            onClick={() => handleSendTaunt(t)}
                            className='flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-amber-950/80 active:bg-amber-900 text-left text-xs font-bold text-stone-100 transition-all hover:text-amber-300 disabled:opacity-40 disabled:cursor-not-allowed'
                          >
                            <span className='text-base'>{t.emoji}</span>
                            <span className='truncate'>{t.text}</span>
                          </button>
                        ))}
                        {tauntCooldown > 0 && (
                          <div className='text-[10px] text-center text-amber-400 font-semibold py-0.5'>
                            Espera {tauntCooldown}s...
                          </div>
                        )}
                      </div>
                    )}

                    <button
                      className={`bg-stone-900/90 hover:bg-stone-800 active:scale-95 text-amber-300 font-extrabold py-1.5 px-2.5 sm:py-2 sm:px-3 rounded-full shadow-lg transition-all duration-150 text-xs sm:text-sm border border-amber-500/50 flex items-center gap-1.5 ${showTauntMenu ? 'ring-2 ring-amber-400 bg-amber-950/80' : ''}`}
                      onClick={() => setShowTauntMenu(!showTauntMenu)}
                      title='Mofa criolla'
                    >
                      <span className='text-sm sm:text-base'>🎭</span>
                      <span className='hidden sm:inline text-xs font-black'>Mofa</span>
                      {tauntCooldown > 0 && (
                        <span className='text-[9px] bg-amber-500/20 text-amber-300 px-1 rounded-full'>
                          {tauntCooldown}s
                        </span>
                      )}
                    </button>
                  </div>

                  {/* Temporizador de 30s con Auto-juego en segundo plano (sin duplicar el reloj de cabecera) */}
                  <GameTurnTimer
                    isMyTurn={switchturn.current && !isProcessingMove && !isDealing && playerCards.length > 0 && tumbaCountdown === null && !isWaitingOppTumba}
                    onTimeout={handleTurnTimeout1v1}
                    maxSeconds={30}
                    className='hidden'
                  />

                  <button
                    className='bg-amber-600 hover:bg-amber-500 text-black font-extrabold py-1.5 px-3.5 sm:py-2 sm:px-4 rounded-full shadow-lg transition-transform duration-150 scale-100 hover:scale-95 disabled:opacity-40 disabled:pointer-events-none text-xs sm:text-sm border border-amber-400/40'
                    onClick={() => {
                      // Tumbar
                    }}
                    disabled={!isTumbaActive}
                  >Tumbar</button>
                  <button
                    className='bg-yellow-500 hover:bg-yellow-400 active:scale-95 text-black font-black py-1.5 px-3.5 sm:py-2 sm:px-4 rounded-full shadow-lg transition-transform duration-150 disabled:opacity-40 disabled:pointer-events-none text-xs sm:text-sm border border-yellow-300/40'
                    onClick={handlePedirClick}
                    disabled={!canPedir}
                    title={
                      isTumbaActive
                        ? 'No se puede pedir en Tumba'
                        : (lastStakeAskedBy === 'player' ? 'Esperando que el rival responda o revire' : (!isMyTurn ? 'Solo puedes pedir en tu turno' : 'Pedir aumento de piedras'))
                    }
                  >
                    {currentStake >= 9 
                      ? 'Límite 9' 
                      : (lastStakeAskedBy === 'player' 
                          ? 'Esperando rival...' 
                          : (currentStake === 1 ? 'Pedir 3' : (currentStake === 3 ? 'Pedir 6' : 'Pedir 9'))
                        )
                    }
                  </button>
                </div>
                {/* className='bg-yellow-700 hover:bg-yellow-500 text-black font-bold py-2 px-4 rounded-tl-[5px] rounded-bl-[5px] shadow-lg transition-transform duration-150 scale-100 hover:scale-95' */}
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}

/*
  useEffect(() => {
    if (!connection) return;
    let cpThree : number = 0;
    let cpZero : number = 0;
    let cp01 : number = 0;
    let cp02 : number = 0;
    let xcad : string = "";    
    connection.on('ProcessedGameMove', (modelo: Message) => {
      console.log(modelo);
      const cpOne : Card = Baraja(Porcion(modelo.content,0),0);
      const cpTwo : Card = Baraja(Porcion(modelo.content,1),1);
      cpThree = Porcion(modelo.content,2);
      const cpFour : Card = Baraja(Porcion(modelo.content,3),0);
      const cpFive : Card = Baraja(Porcion(modelo.content,4),1);   
      cpZero = oponentCards.current - 1;
      cp01 = pointOne;
      cp02 = pointTwo;
      console.log("Valor de order: " + modelo.order);         
      console.log("Valor de cpThree: " + cpThree);      
      if (cpThree == 1) {
        cp01 = cp01 + 1; setPointOne(cp01); 
      } else {
        cp02 = cp02 + 1; setPointTwo(cp02);
      }
      if (modelo.order == 102) oponentCards.current = cpZero;
      setPlayerCards(prevCards => prevCards.filter(card => card.id != cpOne.id)); 
  
      if (modelo.order == 102) {
        setTableCards([cpEight, cpOne, cpTwo]);
      } else {
        setTableCards([cpEight, cpTwo, cpOne]);
      } 

      if (cp01 < 2 && cp02 < 2) {
        if (cpThree != 1) xcad = "Pierdes. La ronda va: ";
          else xcad = "Ganas. La ronda va: ";
        xcad = xcad + cp01.toString() + " a " + cp02.toString();

        const alertOne = AlertMessage(xcad,1);
        Swal.fire(alertOne.firstMessage).then(() => {
          if (cpThree != 1) {
           // setRoundturn(false);
            if (modelo.order == 102) setNumCard(cpZero - 1);
               else setNumCard(cpZero);
            setParamFlag(false);
            setParamCards([cpEight, cpFour]);
            setCardEffect(true);
          } else {
           // setRoundturn(true);
            if (modelo.order == 104) setNumCard(cpZero + 1);
              else setNumCard(cpZero);
            setParamFlag(true);
            setParamCards([cpEight]);            
            setCardEffect(true);
          }
        });
      } else {
        if (cp01 == 2) {
          setPointsown(pointsown + 1);
          xcad = "Punto para tí!";
        } else {
          setPointsopp(pointsopp + 1);
          xcad = "Punto para tu oponente";
        }
        const alertTwo = AlertMessage(xcad,1);
        Swal.fire(alertTwo.firstMessage).then(() => {
          if (((pointsown + 1) != 10) && ((pointsopp + 1) != 10)) {
            delay(1500);
            shuffleCards();
          }
          else endGame(pointsown);          
        });
      }
    });
    return () => {
      connection.off('ProcessedGameMove');
    };
  }, [connection, playerCards, pointOne, pointTwo, , cardEffect, numCard, paramCards, paramFlag]);
*/

  /*  useEffect(() => {
      if (!connection) return;
      connection.on('ResponseCard1vs1', (modelo: Message) => {
        console.log(modelo);
        oponentCards.current = oponentCards.current - 1;
        if (modelo.order == 84) {
          const cardZero : Card = Baraja(parseInt(Trozo(modelo.content,2)),0);
          const turnZero : boolean = (Trozo(modelo.content,3) == "1" ? true : false);
          roundturn.current = !roundturn.current;        
       //   roundturn.current = turnZero;
          cpoppRef.current = cardZero;
          setTableCards(prev => [cpEightRef.current, cpoppRef.current]);
        } else {
          const cardZero : Card = Baraja(parseInt(Trozo(modelo.content,1)),0);
          const Razon : string = Trozo(modelo.content,3);
          setTableCards([cpEightRef.current, { ...cpownRef.current, playedBy: 'player' }, { ...cardZero, playedBy: 'opp' }]);
          let xcad : string = "";
          console.log("Razon: ",Razon," playerturn: ",playerturn);
          if (Razon == playerturn.current) {
            pointOne.current = pointOne.current + 1;
            xcad = "Ganaste la Ronda! Puntuación: " + pointOne.current.toString();
            xcad += "-" + pointTwo.current.toString();
            if (roundturn.current == false) roundturn.current = true;
          } else {
            pointTwo.current = pointTwo.current + 1;
            xcad = "Perdiste la Ronda! Puntuación: " + pointOne.current.toString();
            xcad += "-" + pointTwo.current.toString();
            if (roundturn.current == true) roundturn.current = false;
          }        
          if (pointOne.current < 2 && pointTwo.current < 2) {
            const alertOne = AlertMessage(xcad,4000);
            Swal.fire(alertOne.firstMessage).then( () => {
              setTableCards(prev => [cpEightRef.current]);      
            });               
          } else {
            if (pointOne.current == 2)  {
              xcad = "Ganaste la Ronda y Ganas Punto!";
              pointsown.current += 1;
            } else {
              xcad = "Perdiste la Ronda: " + datos.current.nametwo + " gana Punto!";
              pointsopp.current += 1;
            }
            const alertTwo = AlertMessage(xcad,4000);
            Swal.fire(alertTwo.firstMessage);
          };
        }
      });
      return () => {
        connection.off('ResponseCard1vs1');
      };
    }, [connection]); */

  /*
    useEffect(() => {
      if (!connection) return;
      connection.on('ReasonRound1vs1', (Razon: string) => {
        console.log(Razon);
        let resp : boolean = (Razon == "01" ? true : false);
        let xcad : string = "";
        if (Razon == playerturn.current) {
          pointTwo.current = pointTwo.current + 1;
          xcad = "Ganaste la Ronda! Puntuación: " + pointTwo.current.toString();
          xcad += "-" + pointOne.current.toString();
          if (roundturn.current == false) roundturn.current = true;
        } else {
          pointOne.current = pointOne.current + 1;
          xcad = "Perdiste la Ronda! Puntuación: " + pointTwo.current.toString();
          xcad += "-" + pointOne.current.toString();
          if (roundturn.current == true) roundturn.current = false;
        }        
        if (pointOne.current < 2 && pointTwo.current < 2) {
          const alertOne = AlertMessage(xcad,4000);
          Swal.fire(alertOne.firstMessage).then( () => {
            setTableCards(prev => [cpEightRef.current]);      
          });               
        } else {
          if (pointTwo.current == 2) {
            xcad = "Ganaste la Ronda y Ganas Punto!";
            pointsown.current += 1;
          } else {
            xcad = "Perdiste la Ronda: " + datos.current.nameone + " gana Punto!";
            pointsopp.current += 1;
          } 
          const alertTwo = AlertMessage(xcad,4000);
          Swal.fire(alertTwo.firstMessage);
        };
      });
      return () => {
        connection.off('ReasonRound1vs1');
      };
    }, [connection]); */
