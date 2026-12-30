'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Trophy, Lock, Users, Swords, Crown, Sparkles, X, Check, RefreshCw, AlertCircle, Play, Eye, Coins, Share2 } from 'lucide-react';
import { generateVictoryCardFile } from '@/lib/victoryCardGenerator';

interface TournamentBracketModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser?: any;
  initialTournamentId?: number | null;
  initialFocus?: 'final' | 'champion' | null;
}

export default function TournamentBracketModal({
  isOpen,
  onClose,
  currentUser,
  initialTournamentId = null,
  initialFocus = null,
}: TournamentBracketModalProps) {
  const router = useRouter();
  const bracketScrollRef = useRef<HTMLDivElement | null>(null);
  const finalColRef = useRef<HTMLDivElement | null>(null);
  const championColRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(false);
  const [tournamentData, setTournamentData] = useState<any>(null);
  const [selectedTournamentId, setSelectedTournamentId] = useState<number | null>(initialTournamentId);
  const [passwordInput, setPasswordInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [shareCopied, setShareCopied] = useState(false);
  const [joining, setJoining] = useState(false);
  const [userTickets, setUserTickets] = useState<number>(Number(currentUser?.tournamentTickets ?? 0));
  const [pendingInvite, setPendingInvite] = useState<any>(null);
  const [respondingInvite, setRespondingInvite] = useState(false);
  const [starting, setStarting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [fillingBots, setFillingBots] = useState(false);

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "https://pericon-api-production.up.railway.app";

  useEffect(() => {
    if (isOpen && initialTournamentId && initialTournamentId > 0) {
      setSelectedTournamentId(initialTournamentId);
    }
  }, [isOpen, initialTournamentId]);

  useEffect(() => {
    if (!isOpen || !initialFocus || !tournamentData) return;
    const timer = setTimeout(() => {
      const target = initialFocus === 'champion' ? championColRef.current : finalColRef.current;
      if (target && bracketScrollRef.current) {
        target.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [isOpen, initialFocus, tournamentData]);

  const fetchTournament = async (clearMessages = false, targetId?: number | null) => {
    try {
      setLoading(true);
      if (clearMessages) setErrorMsg('');
      const effectiveId = targetId !== undefined ? targetId : selectedTournamentId;
      const qs = effectiveId ? `?tournamentId=${effectiveId}` : '';
      const res = await fetch(`${apiUrl}/api/tournaments/active${qs}`);
      if (res.ok) {
        const data = await res.json();
        setTournamentData(data);
        if (!effectiveId && data?.tournament?.id) {
          setSelectedTournamentId(data.tournament.id);
        }
      }
    } catch (e) {
      console.error("Error al cargar torneo:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchTournament(true, selectedTournamentId);
      if (currentUser?.id) {
        fetch(`${apiUrl}/api/user/profile?id=${currentUser.id}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((profile) => {
            if (profile && typeof profile.tournamentTickets === 'number') {
              setUserTickets(profile.tournamentTickets);
            }
          })
          .catch(() => {});
        fetch(`${apiUrl}/api/tournaments/my-pending-invite?userId=${currentUser.id}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((invData) => {
            if (invData?.hasInvite && invData.invite) {
              setPendingInvite(invData.invite);
            } else {
              setPendingInvite(null);
            }
          })
          .catch(() => {});
      }
      const interval = setInterval(() => fetchTournament(false, selectedTournamentId), 3500);
      return () => clearInterval(interval);
    }
  }, [isOpen, selectedTournamentId, currentUser?.id]);

  if (!isOpen) return null;

  const t = tournamentData?.tournament;
  const tournamentRooms: any[] = tournamentData?.tournaments || [];
  const participants = tournamentData?.participants || [];
  const matches = tournamentData?.matches || [];

  const isUserJoined = participants.some((p: any) => p.userId === currentUser?.id);
  const hasAdminToken = typeof window !== 'undefined' && !!(sessionStorage.getItem('guardian_admin_token') || localStorage.getItem('guardian_admin_token'));
  const isAdminUser = Boolean(
    currentUser?.isAdmin === true ||
    (currentUser?.username && String(currentUser.username).toLowerCase() === 'admin') ||
    hasAdminToken
  );

  const isUserAssignedToMatch = (match: any) => {
    if (!match || !currentUser) return false;
    const matchById = Boolean(currentUser.id && (match.playerOneId === currentUser.id || match.playerTwoId === currentUser.id));
    const userLower = String(currentUser.username || '').toLowerCase();
    const matchByName = Boolean(
      userLower && (
        String(match.playerOneUsername || '').toLowerCase() === userLower ||
        String(match.playerTwoUsername || '').toLowerCase() === userLower
      )
    );
    return matchById || matchByName;
  };

  // Buscar si el usuario actual tiene una partida en curso en este momento
  const activeUserMatch = matches.find((m: any) =>
    m.status === 'EnJuego' &&
    (
      (currentUser?.id && (m.playerOneId === currentUser.id || m.playerTwoId === currentUser.id)) ||
      (currentUser?.username && (m.playerOneUsername === currentUser.username || m.playerTwoUsername === currentUser.username))
    )
  );

  const handleEnterMatch = (match: any) => {
    let room = '';
    if (match.round === 'Final') {
      room = `sala-torneo-${t?.id || 1}-final`;
    } else {
      room = `sala-torneo-${t?.id || 1}-m${match.matchIndex}`;
    }
    onClose();
    router.push(`/game/${room}?friendly=1&bet=0`);
  };

  const handleStartTournament = async () => {
    try {
      setStarting(true);
      setErrorMsg('');
      setSuccessMsg('');
      const adminToken = typeof window !== 'undefined' ? (sessionStorage.getItem('guardian_admin_token') || localStorage.getItem('guardian_admin_token') || '') : '';
      const res = await fetch(`${apiUrl}/api/tournaments/start`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(adminToken ? { 'X-Admin-Token': adminToken } : {})
        },
        body: JSON.stringify({ tournamentId: t?.id })
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.message || 'Error al inicializar el torneo.');
      } else {
        setSuccessMsg(data.message || '¡Torneo iniciado exitosamente!');
        fetchTournament();
      }
    } catch (e) {
      setErrorMsg('Error de conexión al iniciar el torneo.');
    } finally {
      setStarting(false);
    }
  };

  const handleFillBots = async () => {
    try {
      setFillingBots(true);
      setErrorMsg('');
      setSuccessMsg('');
      const adminToken = typeof window !== 'undefined' ? (sessionStorage.getItem('guardian_admin_token') || localStorage.getItem('guardian_admin_token') || '') : '';
      const res = await fetch(`${apiUrl}/api/tournaments/fill-bots`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(adminToken ? { 'X-Admin-Token': adminToken } : {})
        },
        body: JSON.stringify({ tournamentId: t?.id })
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.message || 'Error al agregar bots de prueba.');
      } else {
        setSuccessMsg(data.message || 'Bots de prueba agregados.');
        fetchTournament(false);
      }
    } catch (e) {
      setErrorMsg('Error de conexión al agregar bots de prueba.');
    } finally {
      setFillingBots(false);
    }
  };

  const handleResetPilot = async () => {
    if (!window.confirm('¿Reiniciar este torneo piloto para comenzar una nueva prueba desde cero?')) return;
    try {
      setResetting(true);
      setErrorMsg('');
      setSuccessMsg('');
      const adminToken = typeof window !== 'undefined' ? (sessionStorage.getItem('guardian_admin_token') || localStorage.getItem('guardian_admin_token') || '') : '';
      const res = await fetch(`${apiUrl}/api/tournaments/reset-pilot`, {
        method: 'POST',
        headers: adminToken ? { 'X-Admin-Token': adminToken } : undefined
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.message || 'Error al reiniciar el torneo.');
      } else {
        setSuccessMsg(data.message || 'Torneo piloto reiniciado correctamente.');
        setSelectedTournamentId(data.tournamentId || null);
        fetchTournament(false, data.tournamentId || null);
      }
    } catch (e) {
      setErrorMsg('Error de red al reiniciar torneo.');
    } finally {
      setResetting(false);
    }
  };

  const handleRespondInvite = async (accept: boolean) => {
    if (!pendingInvite?.id || !currentUser?.id) return;
    try {
      setRespondingInvite(true);
      setErrorMsg('');
      setSuccessMsg('');
      const res = await fetch(`${apiUrl}/api/tournaments/respond-invite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inviteId: pendingInvite.id,
          userId: currentUser.id,
          accept
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.message || 'No se pudo procesar la invitación.');
      } else {
        setPendingInvite(null);
        setSuccessMsg(data.message || (accept ? '¡Invitación aceptada!' : 'Invitación rechazada.'));
        if (accept && data.tournamentId) {
          setSelectedTournamentId(data.tournamentId);
          fetchTournament(false, data.tournamentId);
        } else {
          fetchTournament(false);
        }
      }
    } catch {
      setErrorMsg('Error de conexión al responder la invitación.');
    } finally {
      setRespondingInvite(false);
    }
  };

  const handleJoin = async (useTicket = false) => {
    if (!currentUser || !currentUser.id) {
      setErrorMsg('Debes iniciar sesión para inscribirte en el torneo.');
      return;
    }
    if (t?.isPrivate && !passwordInput.trim()) {
      setErrorMsg('Por favor ingresa la contraseña del torneo.');
      return;
    }

    try {
      setJoining(true);
      setErrorMsg('');
      setSuccessMsg('');

      const res = await fetch(`${apiUrl}/api/tournaments/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tournamentId: t.id,
          userId: currentUser.id,
          password: passwordInput.trim(),
          useTicket
        })
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.message || 'Error al inscribirse en el torneo.');
      } else {
        setSuccessMsg(data.message || '¡Inscripción exitosa!');
        if (typeof data.tournamentTickets === 'number') {
          setUserTickets(data.tournamentTickets);
        }
        if (typeof window !== 'undefined') {
          try {
            const raw = localStorage.getItem('pericon_user');
            if (raw) {
              const parsed = JSON.parse(raw);
              if (typeof data.userCoins === 'number') parsed.coins = data.userCoins;
              if (typeof data.tournamentTickets === 'number') parsed.tournamentTickets = data.tournamentTickets;
              localStorage.setItem('pericon_user', JSON.stringify(parsed));
            }
          } catch {}
        }
        fetchTournament();
      }
    } catch (err: any) {
      setErrorMsg('Error de conexión al inscribirte en el torneo.');
    } finally {
      setJoining(false);
    }
  };

  const isFourPlayer = (t?.maxParticipants === 4) || (matches.length > 0 && !matches.some((m: any) => m.round === 'Cuartos')) || (!t?.maxParticipants || t?.maxParticipants === 4);

  // Cuartos de Final (4 matches para 8 jugadores)
  const qMatches = matches.filter((m: any) => m.round === 'Cuartos');
  // Semifinales (2 matches)
  const sMatches = matches.filter((m: any) => m.round === 'Semifinal');
  // Gran Final (1 match)
  const fMatch = matches.find((m: any) => m.round === 'Final');

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-4 bg-black/90 backdrop-blur-md animate-in fade-in duration-200 overflow-x-hidden">
      <div className="relative w-full max-w-5xl max-h-[95dvh] overflow-y-auto overflow-x-hidden rounded-3xl border-2 border-amber-500/60 bg-[#0d1117] p-3.5 sm:p-6 text-white shadow-[0_0_50px_rgba(245,158,11,0.25)]">
        
        {/* Encabezado del Torneo */}
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-amber-500/20 pb-3 mb-4">
          <div className="flex items-start gap-2.5 sm:gap-3 min-w-0 flex-1">
            <div className="flex h-10 w-10 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-600 text-slate-950 font-black shadow-[0_0_20px_rgba(245,158,11,0.4)]">
              <Trophy className="h-5 w-5 sm:h-7 sm:w-7" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <h2 className="text-sm sm:text-xl font-black text-amber-300 uppercase tracking-wide break-words leading-tight">
                  {t?.name || "Torneo Diario El Pericón"}
                </h2>
                {t?.isPrivate && (
                  <span className="flex items-center gap-1 bg-amber-500/20 text-amber-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-amber-500/40 whitespace-nowrap">
                    <Lock size={10} /> Privado
                  </span>
                )}
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase border whitespace-nowrap ${
                  t?.status === 'Finalizado'
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                    : t?.status === 'Inscripciones'
                    ? 'bg-blue-500/20 text-blue-300 border-blue-500/40'
                    : 'bg-amber-500/20 text-amber-300 border-amber-500/40 animate-pulse'
                }`}>
                  Fase: {t?.status || 'Inscripciones'}
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-amber-200/60 font-medium mt-0.5 flex flex-wrap items-center gap-1">
                <span>Llave de Eliminación Directa ({isFourPlayer ? "4 Jugadores" : "8 Jugadores"}) • Pozo:</span>
                <span className="inline-flex items-center gap-1 text-amber-300 font-bold">
                  <Coins className="h-3.5 w-3.5 text-amber-400" /> {(t?.totalPot || (isFourPlayer ? 4000 : 8000)).toLocaleString('es-VE')} monedas
                </span>
                <span className="text-cyan-300 font-bold">
                  • Inicia: {t?.scheduledStartVzla || 'Hoy 08:00 PM VET'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 ml-auto">
            {isAdminUser && t?.status === 'Inscripciones' && participants.length < (t?.maxParticipants || 4) && (
              <button
                onClick={handleFillBots}
                disabled={fillingBots}
                className="rounded-xl border border-cyan-500/40 bg-cyan-950/50 px-2.5 py-1.5 text-[11px] font-bold text-cyan-200 hover:border-cyan-400 hover:bg-cyan-900/60 transition flex items-center gap-1.5 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                title="Rellenar cupos con bots para probar el torneo"
              >
                <Users size={12} />
                <span className="hidden sm:inline">{fillingBots ? 'Agregando...' : 'Rellenar Bots'}</span>
              </button>
            )}
            {isAdminUser && (
              <button
                onClick={handleResetPilot}
                disabled={resetting}
                className="rounded-xl border border-amber-500/30 bg-amber-950/40 px-2.5 py-1.5 text-[11px] font-bold text-amber-300/80 hover:border-red-500/50 hover:bg-red-950/40 hover:text-red-300 transition flex items-center gap-1.5 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                title="Reiniciar torneo piloto (reembolsa monedas)"
              >
                <RefreshCw size={12} className={resetting ? 'animate-spin' : ''} />
                <span className="hidden sm:inline">{resetting ? 'Reiniciando...' : 'Reiniciar Piloto'}</span>
              </button>
            )}
            <button
              onClick={onClose}
              aria-label="Cerrar modal de torneo"
              className="rounded-xl p-2 text-amber-200/70 hover:bg-amber-500/10 hover:text-white transition cursor-pointer shrink-0"
            >
              <X size={22} />
            </button>
          </div>
        </div>

        {/* 1. BANNER DESTACADO: Partida Activa del Jugador Conectado (oculto si ya mostramos banner verde de Gran Final) */}
        {activeUserMatch && !(initialFocus === 'final' && fMatch && isUserAssignedToMatch(fMatch) && fMatch.status !== 'Finalizado') && (
          <div className="mb-4 rounded-2xl border-2 border-yellow-400 bg-gradient-to-r from-amber-950 via-yellow-950/90 to-amber-950 p-4 shadow-[0_0_35px_rgba(245,158,11,0.5)] flex flex-col sm:flex-row items-center justify-between gap-3 animate-pulse">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-slate-950 shadow-md">
                <Swords className="h-6 w-6" />
              </div>
              <div className="text-left">
                <div className="flex items-center gap-2">
                  <span className="bg-red-500 text-white text-[9px] font-black uppercase px-2 py-0.5 rounded-full animate-bounce">
                    🔴 ¡ES TU TURNO DE JUGAR!
                  </span>
                  <span className="text-xs font-bold text-amber-300">
                    {activeUserMatch.round === 'Final' ? '🏆 Gran Final' : `Mesa ${activeUserMatch.matchIndex + 1} (Semifinal)`}
                  </span>
                </div>
                <p className="text-xs sm:text-sm font-black text-white mt-0.5">
                  {activeUserMatch.playerOneUsername || 'Jugador 1'} <span className="text-amber-400">VS</span> {activeUserMatch.playerTwoUsername || 'Jugador 2'}
                </p>
              </div>
            </div>

            <button
              onClick={() => handleEnterMatch(activeUserMatch)}
              className="w-full sm:w-auto shrink-0 bg-gradient-to-r from-yellow-400 via-amber-400 to-yellow-500 hover:from-yellow-300 hover:to-amber-300 active:scale-95 text-slate-950 font-black text-xs sm:text-sm px-6 py-2.5 rounded-xl transition shadow-[0_0_20px_rgba(245,158,11,0.6)] flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play size={16} fill="currentColor" />
              <span>ENTRAR A MI PARTIDA</span>
            </button>
          </div>
        )}

        {/* Selector de múltiples salas 8:00 PM cuando una se llena */}
        {tournamentRooms.length > 1 && (
          <div className="mb-3 flex items-center gap-2 overflow-x-auto pb-1">
            {tournamentRooms.map((room: any, idx: number) => {
              const isSelected = room.id === t?.id;
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => {
                    setSelectedTournamentId(room.id);
                    fetchTournament(true, room.id);
                  }}
                  className={`shrink-0 px-3 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-amber-500 text-slate-950 border-amber-300 shadow'
                      : room.isFull
                      ? 'bg-emerald-950/40 text-emerald-300 border-emerald-500/40 hover:bg-emerald-900/50'
                      : 'bg-slate-900/80 text-amber-200/80 border-amber-500/30 hover:border-amber-400'
                  }`}
                >
                  <span>Sala {idx + 1}</span>
                  <span className="font-mono text-[10px]">
                    ({room.currentParticipants}/{room.maxParticipants})
                  </span>
                  <span className="text-[9px] uppercase">
                    {room.status !== 'Inscripciones' ? room.status : (room.isFull ? 'Llena' : 'Abierta')}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Reglas de horario fijo 8:00 PM VET */}
        {t?.status === 'Inscripciones' && (
          <div className="mb-3 rounded-xl border border-cyan-500/30 bg-cyan-950/20 px-3 py-2 text-[11px] text-cyan-100/90 flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>Horario fijo 8:00 PM VET:</strong> Torneo abierto sin clave • Aviso automático 15 min antes • 1 inscrito = se cancela y reembolsa • 2 = Gran Final directa por su pozo • 3 = se completa el cuarto cupo automáticamente • <strong>{t?.graceMinutes || 3} min de gracia</strong>.
            </span>
          </div>
        )}

        {/* 1.5 BANNER: Cupo completo esperando 8:00 PM */}
        {!isAdminUser && t?.status === 'Inscripciones' && participants.length >= (t?.maxParticipants || 4) && (
          <div className="mb-4 rounded-2xl border-2 border-emerald-400/70 bg-emerald-950/40 p-3.5 text-center">
            <span className="text-xs font-black uppercase text-emerald-300 block">
              Cupo completo ({participants.length}/{t?.maxParticipants || 4}) — Inicia automáticamente {t?.scheduledStartVzla || 'hoy a las 8:00 PM VET'}
            </span>
            <span className="text-[11px] text-white/75">
              Te avisaremos 15 minutos antes. Tendrás {t?.graceMinutes || 3} minutos de gracia para entrar a tu mesa.
            </span>
          </div>
        )}

        {/* 2. BANNER ADMIN: Botón para Inicializar Torneo con 2+ jugadores */}
        {isAdminUser && t?.status === 'Inscripciones' && participants.length >= 2 && (
          <div className="mb-4 rounded-2xl border-2 border-emerald-400 bg-emerald-950/60 p-4 shadow-[0_0_25px_rgba(16,185,129,0.3)] flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-white font-black text-lg">
                <Users size={20} />
              </div>
              <div className="text-left">
                <span className="text-xs font-black uppercase text-emerald-300 block">
                  {participants.length >= (t?.maxParticipants || 4)
                    ? `CUPO COMPLETO (${participants.length}/${t?.maxParticipants || 4} JUGADORES LISTOS)`
                    : `${participants.length} JUGADORES INSCRITOS (MODO ADMIN)`}
                </span>
                <span className="text-xs text-white/80">
                  {participants.length >= 4
                    ? 'Presiona el botón para generar los emparejamientos y arrancar las partidas.'
                    : 'Puedes iniciar ya mismo (2 jugadores: Gran Final directa; 4 jugadores: Semifinales).'}
                </span>
              </div>
            </div>

            <button
              onClick={handleStartTournament}
              disabled={starting}
              className="w-full sm:w-auto shrink-0 bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-400 hover:to-green-500 active:scale-95 text-white font-black text-xs sm:text-sm px-6 py-2.5 rounded-xl transition shadow-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Play size={16} fill="currentColor" />
              <span>{starting ? 'Iniciando...' : 'INICIAR TORNEO AHORA'}</span>
            </button>
          </div>
        )}

        {/* Invitación pendiente exclusiva para HOY (Aceptar / Rechazar) */}
        {pendingInvite && (
          <div className="mb-4 rounded-2xl border-2 border-amber-400 bg-gradient-to-r from-amber-950/90 via-emerald-950/80 to-amber-950/90 p-4 shadow-[0_0_25px_rgba(245,158,11,0.35)] flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-left">
              <span className="text-xs font-black uppercase text-amber-300 block">
                ¡Tienes una Entrada Gratis para el Torneo de HOY!
              </span>
              <span className="text-[11px] text-white/90 block mt-0.5">
                <strong>{pendingInvite.tournamentName}</strong> • Vence: <strong>{pendingInvite.expiresAtVzla}</strong>.
                Solo es válida para jugar <strong>HOY</strong>; debes aceptarla o rechazarla antes del inicio.
              </span>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
              <button
                onClick={() => handleRespondInvite(true)}
                disabled={respondingInvite}
                className="flex-1 sm:flex-none bg-gradient-to-r from-emerald-500 to-green-400 hover:brightness-110 text-slate-950 font-black text-xs px-4 py-2 rounded-xl transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {respondingInvite ? '...' : 'Aceptar y Jugar HOY'}
              </button>
              <button
                onClick={() => handleRespondInvite(false)}
                disabled={respondingInvite}
                className="flex-1 sm:flex-none bg-red-950/80 hover:bg-red-900 text-red-200 border border-red-500/50 font-bold text-xs px-4 py-2 rounded-xl transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                Rechazar
              </button>
            </div>
          </div>
        )}

        {/* Barra de Inscripción (Abierta sin clave, o con contraseña si el admin crea un torneo privado) */}
        {!isUserJoined && t?.status === 'Inscripciones' && (
          <div className={`mb-4 rounded-2xl border p-3.5 sm:p-4 flex flex-col sm:flex-row items-center justify-between gap-3 ${
            t?.isPrivate
              ? 'border-amber-500/40 bg-amber-950/30'
              : 'border-emerald-400/50 bg-emerald-950/30 shadow-[0_0_20px_rgba(16,185,129,0.18)]'
          }`}>
            <div className={`flex items-center gap-2.5 text-xs sm:text-sm ${t?.isPrivate ? 'text-amber-200' : 'text-emerald-100'}`}>
              {t?.isPrivate ? (
                <Lock className="text-amber-400 shrink-0" size={18} />
              ) : (
                <Trophy className="text-amber-300 shrink-0" size={20} />
              )}
              <span>
                {t?.isPrivate ? (
                  <>
                    <strong>Torneo privado:</strong> Requiere contraseña para inscribirse (Entrada:{' '}
                    <span className="inline-flex items-center gap-1 font-bold text-amber-300">
                      <Coins className="h-3.5 w-3.5 text-amber-400" /> {(t?.buyInCoins || 1000).toLocaleString('es-VE')} monedas
                    </span>
                    ).
                  </>
                ) : (
                  <>
                    <strong className="text-emerald-300">Inscripción abierta (sin clave):</strong> Entrada{' '}
                    <span className="inline-flex items-center gap-1 font-black text-amber-300">
                      <Coins className="h-3.5 w-3.5 text-amber-400" /> {(t?.buyInCoins || 1000).toLocaleString('es-VE')} monedas
                    </span>
                    {' '}• Premio al Campeón:{' '}
                    <strong className="text-yellow-300">
                      {Math.round(((t?.buyInCoins || 1000) * (t?.maxParticipants || 4)) * 0.9).toLocaleString('es-VE')} monedas
                    </strong>
                  </>
                )}
              </span>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              {t?.isPrivate && (
                <input
                  type="text"
                  placeholder="Contraseña del torneo"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className="w-full sm:w-48 rounded-xl bg-black/60 border border-amber-500/40 px-3 py-1.5 text-xs text-white placeholder-amber-200/40 focus:outline-none focus:border-amber-400"
                />
              )}
              {userTickets > 0 && (
                <button
                  onClick={() => handleJoin(true)}
                  disabled={joining}
                  className="w-full sm:w-auto shrink-0 bg-gradient-to-r from-emerald-500 to-green-400 hover:from-emerald-400 hover:to-green-300 text-slate-950 font-black text-xs sm:text-sm px-5 py-2.5 rounded-xl transition shadow-md disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  {joining ? 'Inscribiendo...' : `Usar Ticket Gratis (${userTickets})`}
                </button>
              )}
              <button
                onClick={() => handleJoin(false)}
                disabled={joining}
                className="w-full sm:w-auto shrink-0 bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black text-xs sm:text-sm px-5 py-2.5 rounded-xl transition shadow-md disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                {joining ? 'Inscribiendo...' : `Inscribirme (${(t?.buyInCoins || 1000).toLocaleString('es-VE')} monedas)`}
              </button>
            </div>
          </div>
        )}

        {isUserJoined && t?.status === 'Inscripciones' && (
          <div className="mb-4 rounded-xl border border-emerald-500/40 bg-emerald-950/20 px-3.5 py-2 text-xs font-bold text-emerald-300 flex items-center justify-between">
            <span>✅ Ya estás inscrito en este torneo. Esperando inicio...</span>
            <span className="text-emerald-400 font-mono">Cupos: {participants.length}/{t?.maxParticipants || (isFourPlayer ? 4 : 8)}</span>
          </div>
        )}

        {errorMsg && (
          <div className="mb-4 rounded-xl border border-red-500/40 bg-red-950/20 p-2.5 text-xs text-red-300 font-medium flex items-center gap-2">
            <AlertCircle size={15} /> {errorMsg}
          </div>
        )}

        {successMsg && (
          <div className="mb-4 rounded-xl border border-emerald-500/40 bg-emerald-950/20 p-2.5 text-xs text-emerald-300 font-medium flex items-center gap-2">
            <Check size={15} /> {successMsg}
          </div>
        )}

        {/* DIAGRAMA DE LLAVES DEL TORNEO */}
        {(() => {
          const isCurrentUserChampion = Boolean(
            t?.status === 'Finalizado' &&
            currentUser &&
            (
              (t?.winnerUserId && Number(t.winnerUserId) === Number(currentUser.id)) ||
              (t?.winnerUsername && currentUser.username && String(t.winnerUsername).toLowerCase() === String(currentUser.username).toLowerCase())
            )
          );
          const championPrize = Math.max(0, (t?.totalPot || 200) - (t?.houseCommission || Math.round((t?.totalPot || 200) * 0.1)));
          const handleShareChampion = async () => {
            const txt = `🏆 ¡GANÉ EL TORNEO "${t?.name || 'Torneo Casona'}" EN EL PERICÓN! 👑\n\nMe llevé la copa y ${championPrize} monedas de premio.\n\n¡Desafíame en https://pericon.lat !`;
            try {
              const file = await generateVictoryCardFile({
                winnerName: currentUser?.username || t?.winnerUsername || 'Campeón',
                loserName: t?.runnerUpUsername || 'Finalista',
                winnerStones: 10,
                loserStones: 0,
                netEarnings: championPrize,
                isChampion: true,
                tournamentName: t?.name || 'Torneo El Pericón',
                inviteUrl: 'https://pericon.lat',
              });
              if (file && typeof navigator !== 'undefined' && navigator.share) {
                const canShareFiles =
                  typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
                if (canShareFiles) {
                  await navigator.share({ title: '¡Campeón del Torneo!', text: txt, files: [file] });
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
            } catch {}
            try {
              if (navigator.clipboard) {
                await navigator.clipboard.writeText(txt);
                setShareCopied(true);
                setTimeout(() => setShareCopied(false), 2500);
              }
            } catch {}
          };

          if (isCurrentUserChampion) {
            return (
              <div className="mb-3 rounded-2xl border-2 border-yellow-400 bg-gradient-to-r from-yellow-950/70 via-amber-900/50 to-yellow-950/70 p-3.5 flex flex-wrap items-center justify-between gap-2 shadow-[0_0_25px_rgba(250,204,21,0.3)]">
                <div className="flex items-center gap-2.5 text-left">
                  <Crown className="h-6 w-6 text-yellow-300 shrink-0" />
                  <div>
                    <p className="text-xs sm:text-sm font-black text-yellow-200 uppercase">
                      ¡Felicitaciones, eres el Campeón del Torneo!
                    </p>
                    <p className="text-[11px] text-amber-100/90">
                      Ganaste <strong>{championPrize} monedas</strong> de premio en <strong>{t?.name || 'el torneo'}</strong>.
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleShareChampion}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-600 to-indigo-600 hover:from-pink-500 hover:to-indigo-500 px-3.5 py-2 text-xs font-black text-white shadow cursor-pointer"
                >
                  {shareCopied ? <Check size={14} /> : <Share2 size={14} />}
                  <span>{shareCopied ? '¡Copiado!' : 'Compartir Victoria'}</span>
                </button>
              </div>
            );
          }

          if (initialFocus === 'final' && fMatch && isUserAssignedToMatch(fMatch) && fMatch.status !== 'Finalizado') {
            return (
              <div className="mb-3 rounded-2xl border-2 border-emerald-400/80 bg-emerald-950/50 p-3.5 flex flex-wrap items-center justify-between gap-2 shadow-[0_0_20px_rgba(16,185,129,0.25)]">
                <div className="flex items-center gap-2.5 text-left">
                  <Trophy className="h-5 w-5 text-emerald-300 shrink-0" />
                  <div>
                    <p className="text-xs sm:text-sm font-black text-emerald-200 uppercase">
                      ¡Felicitaciones! Ganaste la semifinal y estás en la Gran Final
                    </p>
                    <p className="text-[11px] text-emerald-100/80">
                      {fMatch.status === 'EnJuego'
                        ? 'Tu rival ya está definido. ¡Presiona "Jugar Final" cuando estés listo!'
                        : 'Esperando a que finalice la otra semifinal para conocer a tu rival.'}
                    </p>
                  </div>
                </div>
                {fMatch.status === 'EnJuego' && (
                  <button
                    onClick={() => handleEnterMatch(fMatch)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 px-4 py-2 text-xs font-black text-slate-950 shadow cursor-pointer"
                  >
                    <Play size={13} fill="currentColor" />
                    <span>Jugar Gran Final</span>
                  </button>
                )}
              </div>
            );
          }

          return null;
        })()}

        <div ref={bracketScrollRef} className="relative overflow-x-auto py-4">
          {isFourPlayer ? (
            /* LLAVE DE 4 JUGADORES (SEMIFINALES -> GRAN FINAL -> TROFEO) */
            <div className="min-w-[620px] max-w-4xl mx-auto grid grid-cols-3 gap-6 items-center">

              {/* COLUMNA 1: SEMIFINALES (4 Casillas en 2 Cruces) */}
              <div className="flex flex-col h-[420px]">
                <div className="text-[11px] font-black uppercase tracking-wider text-amber-400 text-center mb-1 pt-1">
                  Semifinales (1 vs 1)
                </div>

                <div className="flex flex-col justify-around flex-1">
                {[0, 1].map((sIdx) => {
                  const match = sMatches.find((m: any) => m.matchIndex === sIdx);
                  const p1 = match?.playerOneUsername || participants[sIdx * 2]?.username || `Jugador ${sIdx * 2 + 1}`;
                  const p2 = match?.playerTwoUsername || participants[sIdx * 2 + 1]?.username || `Jugador ${sIdx * 2 + 2}`;
                  const p1Won = match?.winnerUsername && match?.winnerUsername === p1;
                  const p2Won = match?.winnerUsername && match?.winnerUsername === p2;
                  const isUserInMatch = currentUser && (
                    (match?.playerOneId === currentUser?.id || match?.playerTwoId === currentUser?.id) ||
                    (currentUser?.username && (match?.playerOneUsername === currentUser?.username || match?.playerTwoUsername === currentUser?.username))
                  );

                  return (
                    <div key={sIdx} className="relative flex flex-col gap-1.5 my-2">
                      <div className="text-[10px] font-bold text-amber-300/70 mb-0.5">
                        Mesa {sIdx + 1}
                      </div>

                      {/* Jugador 1 */}
                      <div className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg border text-xs font-bold transition-all ${
                        p1Won
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300 shadow-[0_0_12px_rgba(52,211,153,0.3)]'
                          : match?.winnerUsername && !p1Won
                          ? 'border-red-500/40 bg-red-950/20 text-red-300/50'
                          : 'border-white/20 bg-slate-900/80 text-white'
                      }`}>
                        <span className="truncate max-w-[120px]">{p1}</span>
                        {p1Won && <span className="text-[10px] text-emerald-400">FINALISTA 🏆</span>}
                      </div>

                      {/* Jugador 2 */}
                      <div className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg border text-xs font-bold transition-all ${
                        p2Won
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300 shadow-[0_0_12px_rgba(52,211,153,0.3)]'
                          : match?.winnerUsername && !p2Won
                          ? 'border-red-500/40 bg-red-950/20 text-red-300/50'
                          : 'border-white/20 bg-slate-900/80 text-white'
                      }`}>
                        <span className="truncate max-w-[120px]">{p2}</span>
                        {p2Won && <span className="text-[10px] text-emerald-400">FINALISTA 🏆</span>}
                      </div>

                      {/* Botón de Entrada / Estado por Mesa */}
                      {match && (
                        <div className="flex items-center justify-between pt-0.5">
                          <span className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                            match.status === 'Finalizado'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : match.status === 'EnJuego'
                              ? 'bg-amber-500/20 text-amber-300 animate-pulse'
                              : 'bg-white/10 text-white/40'
                          }`}>
                            {match.status === 'Finalizado' ? '✅ Finalizada' : (match.status === 'EnJuego' ? '🔴 En Juego' : '⏳ Pendiente')}
                          </span>

                          {match.status === 'EnJuego' && isUserInMatch && (
                            <button
                              onClick={() => handleEnterMatch(match)}
                              className="text-[10px] font-black text-amber-300 hover:text-white bg-amber-500/30 hover:bg-amber-500/50 px-2 py-0.5 rounded transition flex items-center gap-1 cursor-pointer"
                            >
                              <Play size={9} fill="currentColor" />
                              <span>Jugar</span>
                            </button>
                          )}
                        </div>
                      )}

                      {/* Conector Ortogonal hacia Gran Final */}
                      <div className="absolute -right-6 top-1/2 -translate-y-1/2 w-6 h-[80px] border-r-2 border-t-2 border-b-2 border-amber-500/40 rounded-r-md pointer-events-none" />
                    </div>
                  );
                })}
                </div>
              </div>

              {/* COLUMNA 2: GRAN FINAL (2 Finalistas) */}
              <div ref={finalColRef} className="flex flex-col h-[420px] pl-2">
                <div className="text-[11px] font-black uppercase tracking-wider text-amber-400 text-center mb-1 pt-1">
                  Gran Final
                </div>

                <div className={`relative flex flex-col gap-3 my-auto rounded-2xl transition-all ${
                  initialFocus === 'final'
                    ? 'p-3 ring-2 ring-amber-400/90 bg-amber-500/10 shadow-[0_0_25px_rgba(245,158,11,0.35)]'
                    : ''
                }`}>
                  {/* Finalista 1 */}
                  <div className={`flex items-center justify-between px-3.5 py-3 rounded-xl border text-xs font-bold transition-all ${
                    fMatch?.winnerUsername && fMatch?.winnerUsername === fMatch?.playerOneUsername
                      ? 'border-yellow-400 bg-yellow-500/20 text-yellow-300 shadow-[0_0_15px_rgba(250,204,21,0.5)]'
                      : fMatch?.playerOneUsername
                      ? 'border-amber-400/60 bg-amber-950/40 text-amber-200'
                      : 'border-dashed border-white/10 bg-slate-900/40 text-white/40'
                  }`}>
                    <span className="truncate max-w-[130px]">{fMatch?.playerOneUsername || (sMatches[0]?.winnerUsername || "Finalista 1")}</span>
                    {fMatch?.winnerUsername && fMatch?.winnerUsername === fMatch?.playerOneUsername && (
                      <Crown size={14} className="text-yellow-400" />
                    )}
                  </div>

                  {/* Finalista 2 */}
                  <div className={`flex items-center justify-between px-3.5 py-3 rounded-xl border text-xs font-bold transition-all ${
                    fMatch?.winnerUsername && fMatch?.winnerUsername === fMatch?.playerTwoUsername
                      ? 'border-yellow-400 bg-yellow-500/20 text-yellow-300 shadow-[0_0_15px_rgba(250,204,21,0.5)]'
                      : fMatch?.playerTwoUsername
                      ? 'border-amber-400/60 bg-amber-950/40 text-amber-200'
                      : 'border-dashed border-white/10 bg-slate-900/40 text-white/40'
                  }`}>
                    <span className="truncate max-w-[130px]">{fMatch?.playerTwoUsername || (sMatches[1]?.winnerUsername || "Finalista 2")}</span>
                    {fMatch?.winnerUsername && fMatch?.winnerUsername === fMatch?.playerTwoUsername && (
                      <Crown size={14} className="text-yellow-400" />
                    )}
                  </div>

                  {/* Botón de Entrada a la Final */}
                  {fMatch && (
                    <div className="flex items-center justify-between pt-0.5">
                      <span className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                        fMatch.status === 'Finalizado'
                          ? 'bg-yellow-500/20 text-yellow-300'
                          : fMatch.status === 'EnJuego'
                          ? 'bg-amber-500/20 text-amber-300 animate-pulse'
                          : 'bg-white/10 text-white/40'
                      }`}>
                        {fMatch.status === 'Finalizado' ? '🏆 Finalizado' : (fMatch.status === 'EnJuego' ? '🔴 En Juego' : '⏳ Esperando')}
                      </span>

                      {fMatch.status === 'EnJuego' && isUserAssignedToMatch(fMatch) && (
                        <button
                          onClick={() => handleEnterMatch(fMatch)}
                          className="text-[10px] font-black text-amber-300 hover:text-white bg-amber-500/30 hover:bg-amber-500/50 px-2.5 py-0.5 rounded transition flex items-center gap-1 cursor-pointer"
                        >
                          <Play size={10} fill="currentColor" />
                          <span>Jugar Final</span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* Conector Ortogonal hacia Trofeo */}
                  <div className="absolute -right-6 top-1/2 -translate-y-1/2 w-6 h-0.5 bg-amber-500/60 pointer-events-none" />
                </div>
              </div>

              {/* COLUMNA 3: TROFEO DE CAMPEÓN */}
              <div ref={championColRef} className="flex flex-col items-center justify-center h-[420px]">
                <div className={`relative flex flex-col items-center justify-center w-full max-w-[180px] p-5 rounded-2xl border-2 bg-gradient-to-b from-[#241a0d] to-[#120c06] animate-pulse ${
                  initialFocus === 'champion'
                    ? 'border-yellow-300 ring-2 ring-yellow-300/70 shadow-[0_0_45px_rgba(250,204,21,0.55)]'
                    : 'border-amber-400/80 shadow-[0_0_35px_rgba(245,158,11,0.3)]'
                }`}>
                  
                  {/* Corona y Trofeo */}
                  <div className="relative mb-2">
                    <div className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-yellow-300 via-amber-400 to-amber-600 text-slate-950 shadow-[0_0_25px_rgba(250,204,21,0.6)]">
                      <Trophy className="h-10 w-10 sm:h-12 sm:w-12" />
                    </div>
                    <Crown className="absolute -top-3 left-1/2 -translate-x-1/2 h-6 w-6 text-yellow-200" />
                  </div>

                  <span className="text-[11px] font-black uppercase tracking-widest text-yellow-300 text-center">
                    Campeón
                  </span>

                  <span className="mt-1 text-xs sm:text-sm font-extrabold text-white text-center truncate max-w-full">
                    {t?.winnerUsername || fMatch?.winnerUsername || "En Disputa"}
                  </span>

                  <span className="mt-1 text-[10px] font-semibold text-amber-200/70 inline-flex items-center gap-1">
                    <span>Premio:</span>
                    <Coins className="h-3 w-3 text-amber-400" />
                    <span>{Math.round((t?.totalPot || 4000) * 0.9).toLocaleString('es-VE')}</span>
                  </span>
                </div>
              </div>

            </div>
          ) : (
            /* LLAVE DE 8 JUGADORES (CUARTOS -> SEMIS -> FINAL -> TROFEO) */
            <div className="min-w-[780px] grid grid-cols-4 gap-4 items-center">

              {/* COLUMNA 1: CUARTOS DE FINAL (8 Casillas en 4 Parejas) */}
              <div className="flex flex-col justify-between h-[480px]">
                <div className="text-[11px] font-black uppercase tracking-wider text-amber-400 text-center mb-1">
                  Cuartos de Final
                </div>

                {[0, 1, 2, 3].map((mIdx) => {
                  const match = qMatches.find((m: any) => m.matchIndex === mIdx);
                  const p1 = match?.playerOneUsername || participants[mIdx * 2]?.username || `Jugador ${mIdx * 2 + 1}`;
                  const p2 = match?.playerTwoUsername || participants[mIdx * 2 + 1]?.username || `Jugador ${mIdx * 2 + 2}`;
                  const p1Won = match?.winnerUsername && match?.winnerUsername === p1;
                  const p2Won = match?.winnerUsername && match?.winnerUsername === p2;

                  return (
                    <div key={mIdx} className="relative flex flex-col gap-1.5 my-1">
                      {/* Caja Jugador 1 */}
                      <div className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs font-bold transition-all ${
                        p1Won
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300 shadow-[0_0_12px_rgba(52,211,153,0.3)]'
                          : match?.winnerUsername && !p1Won
                          ? 'border-red-500/40 bg-red-950/20 text-red-300/50'
                          : 'border-white/20 bg-slate-900/80 text-white'
                      }`}>
                        <span className="truncate max-w-[110px]">{p1}</span>
                        {p1Won && <span className="text-[10px] text-emerald-400">WIN 🏆</span>}
                      </div>

                      {/* Caja Jugador 2 */}
                      <div className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs font-bold transition-all ${
                        p2Won
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300 shadow-[0_0_12px_rgba(52,211,153,0.3)]'
                          : match?.winnerUsername && !p2Won
                          ? 'border-red-500/40 bg-red-950/20 text-red-300/50'
                          : 'border-white/20 bg-slate-900/80 text-white'
                      }`}>
                        <span className="truncate max-w-[110px]">{p2}</span>
                        {p2Won && <span className="text-[10px] text-emerald-400">WIN 🏆</span>}
                      </div>

                      {/* Conector Ortogonal hacia Semis */}
                      <div className="absolute -right-4 top-1/2 -translate-y-1/2 w-4 h-[44px] border-r-2 border-t-2 border-b-2 border-amber-500/40 rounded-r-md pointer-events-none" />
                    </div>
                  );
                })}
              </div>

              {/* COLUMNA 2: SEMIFINALES (4 Casillas en 2 Parejas) */}
              <div className="flex flex-col justify-around h-[480px] pl-2">
                <div className="text-[11px] font-black uppercase tracking-wider text-amber-400 text-center mb-1">
                  Semifinales
                </div>

                {[0, 1].map((sIdx) => {
                  const match = sMatches.find((m: any) => m.matchIndex === sIdx);
                  const p1 = match?.playerOneUsername || (sIdx === 0 ? "Ganador Q1" : "Ganador Q3");
                  const p2 = match?.playerTwoUsername || (sIdx === 0 ? "Ganador Q2" : "Ganador Q4");
                  const p1Won = match?.winnerUsername && match?.winnerUsername === p1;
                  const p2Won = match?.winnerUsername && match?.winnerUsername === p2;

                  return (
                    <div key={sIdx} className="relative flex flex-col gap-2 my-2">
                      {/* Caja Semifinalista 1 */}
                      <div className={`flex items-center justify-between px-3 py-2.5 rounded-lg border text-xs font-bold transition-all ${
                        p1Won
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300 shadow-[0_0_12px_rgba(52,211,153,0.3)]'
                          : match?.winnerUsername && !p1Won
                          ? 'border-red-500/40 bg-red-950/20 text-red-300/50'
                          : p1.startsWith("Ganador")
                          ? 'border-dashed border-white/10 bg-slate-900/40 text-white/40'
                          : 'border-amber-400/50 bg-amber-950/30 text-amber-200'
                      }`}>
                        <span className="truncate max-w-[120px]">{p1}</span>
                        {p1Won && <span className="text-[10px] text-emerald-400">FINALISTA</span>}
                      </div>

                      {/* Caja Semifinalista 2 */}
                      <div className={`flex items-center justify-between px-3 py-2.5 rounded-lg border text-xs font-bold transition-all ${
                        p2Won
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300 shadow-[0_0_12px_rgba(52,211,153,0.3)]'
                          : match?.winnerUsername && !p2Won
                          ? 'border-red-500/40 bg-red-950/20 text-red-300/50'
                          : p2.startsWith("Ganador")
                          ? 'border-dashed border-white/10 bg-slate-900/40 text-white/40'
                          : 'border-amber-400/50 bg-amber-950/30 text-amber-200'
                      }`}>
                        <span className="truncate max-w-[120px]">{p2}</span>
                        {p2Won && <span className="text-[10px] text-emerald-400">FINALISTA</span>}
                      </div>

                      {/* Conector Ortogonal hacia Final */}
                      <div className="absolute -right-4 top-1/2 -translate-y-1/2 w-4 h-[90px] border-r-2 border-t-2 border-b-2 border-amber-500/40 rounded-r-md pointer-events-none" />
                    </div>
                  );
                })}
              </div>

              {/* COLUMNA 3: GRAN FINAL (2 Casillas) */}
              <div className="flex flex-col justify-center h-[480px] pl-2">
                <div className="text-[11px] font-black uppercase tracking-wider text-amber-400 text-center mb-2">
                  Gran Final
                </div>

                <div className="relative flex flex-col gap-3 my-auto">
                  {/* Finalista 1 */}
                  <div className={`flex items-center justify-between px-3.5 py-3 rounded-xl border text-xs font-bold transition-all ${
                    fMatch?.winnerUsername && fMatch?.winnerUsername === fMatch?.playerOneUsername
                      ? 'border-yellow-400 bg-yellow-500/20 text-yellow-300 shadow-[0_0_15px_rgba(250,204,21,0.5)]'
                      : fMatch?.playerOneUsername
                      ? 'border-amber-400/60 bg-amber-950/40 text-amber-200'
                      : 'border-dashed border-white/10 bg-slate-900/40 text-white/40'
                  }`}>
                    <span className="truncate max-w-[130px]">{fMatch?.playerOneUsername || "Finalista 1"}</span>
                    {fMatch?.winnerUsername && fMatch?.winnerUsername === fMatch?.playerOneUsername && (
                      <Crown size={14} className="text-yellow-400" />
                    )}
                  </div>

                  {/* Finalista 2 */}
                  <div className={`flex items-center justify-between px-3.5 py-3 rounded-xl border text-xs font-bold transition-all ${
                    fMatch?.winnerUsername && fMatch?.winnerUsername === fMatch?.playerTwoUsername
                      ? 'border-yellow-400 bg-yellow-500/20 text-yellow-300 shadow-[0_0_15px_rgba(250,204,21,0.5)]'
                      : fMatch?.playerTwoUsername
                      ? 'border-amber-400/60 bg-amber-950/40 text-amber-200'
                      : 'border-dashed border-white/10 bg-slate-900/40 text-white/40'
                  }`}>
                    <span className="truncate max-w-[130px]">{fMatch?.playerTwoUsername || "Finalista 2"}</span>
                    {fMatch?.winnerUsername && fMatch?.winnerUsername === fMatch?.playerTwoUsername && (
                      <Crown size={14} className="text-yellow-400" />
                    )}
                  </div>

                  {/* Conector Ortogonal hacia Trofeo */}
                  <div className="absolute -right-4 top-1/2 -translate-y-1/2 w-4 h-0.5 bg-amber-500/60 pointer-events-none" />
                </div>
              </div>

              {/* COLUMNA 4: TROFEO DE CAMPEÓN */}
              <div className="flex flex-col items-center justify-center h-[480px]">
                <div className="relative flex flex-col items-center justify-center w-full max-w-[170px] p-5 rounded-2xl border-2 border-amber-400/80 bg-gradient-to-b from-[#241a0d] to-[#120c06] shadow-[0_0_35px_rgba(245,158,11,0.3)] animate-pulse">
                  
                  {/* Corona y Trofeo */}
                  <div className="relative mb-2">
                    <div className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-yellow-300 via-amber-400 to-amber-600 text-slate-950 shadow-[0_0_25px_rgba(250,204,21,0.6)]">
                      <Trophy className="h-10 w-10 sm:h-12 sm:w-12" />
                    </div>
                    <Crown className="absolute -top-3 left-1/2 -translate-x-1/2 h-6 w-6 text-yellow-200" />
                  </div>

                  <span className="text-[11px] font-black uppercase tracking-widest text-yellow-300 text-center">
                    Campeón
                  </span>

                  <span className="mt-1 text-xs sm:text-sm font-extrabold text-white text-center truncate max-w-full">
                    {t?.winnerUsername || "En Disputa"}
                  </span>

                  <span className="mt-1 text-[10px] font-semibold text-amber-200/70 inline-flex items-center gap-1">
                    <span>Premio:</span>
                    <Coins className="h-3 w-3 text-amber-400" />
                    <span>{Math.round((t?.totalPot || 400) * 0.9)}</span>
                  </span>
                </div>
              </div>

            </div>
          )}
        </div>

        {/* Footer con controles */}
        <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs text-amber-200/60">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping inline-block" />
            <span>Sincronización en tiempo real activa (3.5s)</span>
          </div>

          <button
            onClick={() => fetchTournament(true)}
            disabled={loading}
            className="flex items-center gap-1.5 text-amber-400 hover:text-amber-300 font-bold transition cursor-pointer"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            Actualizar Llave
          </button>
        </div>

      </div>
    </div>
  );
}
