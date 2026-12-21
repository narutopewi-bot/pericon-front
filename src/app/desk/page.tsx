"use client";

import * as React from 'react'
import Image from "next/image"
import * as fonts from "@/components/fonts"
import Duel from "./_components/duel"
import NewDuel from "./_components/newduel"
import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";

import { useSignalRContext } from '@/lib/signalrcontext';
import { useDispatch, useSelector } from "react-redux";

import { GamePlayer, setGamePlayer } from "@/store/slices/gameplayerSlice";
import { RootState } from "@/store/store";
import GameHeaderMenu from "@/components/game-header-menu";
import ProfileModal from "@/components/profile-modal";
import WalletModal from "@/components/wallet-modal";
import PericonTutorialModal from "@/components/pericon-tutorial-modal";
import LeaderboardModal from "@/components/leaderboard-modal";
import MoneyTutorialModal from "@/components/money-tutorial-modal";
import FeedbackModal from "@/components/feedback-modal";
import TournamentBracketModal from "@/components/tournament-bracket-modal";
import ReferralModal from "@/components/referral-modal";
import DailyStreakRouletteModal from "@/components/daily-streak-roulette-modal";
import { playChatPopSound } from "@/lib/soundEffects";
import { safeSignalRInvoke } from "@/lib/safeSignalR";
import Swal from "sweetalert2";
import LiveTicker from "@/components/live-ticker";
import { isApkEnvironment } from "@/lib/nativeBridge";

export default function Desk() {
  const router = useRouter();
  const dispatch = useDispatch();
  const [open, setOpen] = React.useState(false);
  const [newopen, setNewopen] = React.useState(false);
  const [isApk, setIsApk] = useState<boolean>(true);
  const [showApkBanner, setShowApkBanner] = useState<boolean>(false);

  const showMaintenanceNotice = (moduleName: string) => {
    Swal.fire({
      title: `¡${moduleName.toUpperCase()} EN MANTENIMIENTO!`,
      html: `
        <div style="text-align: center; font-size: 14px; padding: 4px 0;">
          <p style="color: #cbd5e1; margin-bottom: 8px;">Estamos preparando y calibrando esta modalidad para las próximas actualizaciones del juego.</p>
          <div style="background: rgba(245, 158, 11, 0.15); border: 1px solid rgba(245, 158, 11, 0.4); border-radius: 12px; padding: 10px; color: #fde68a; font-weight: bold;">
            ⚔️ Por ahora puedes competir en el modo <strong>DUELO</strong> (Solitario y 1 contra 1 por monedas).
          </div>
        </div>
      `,
      icon: 'info',
      confirmButtonText: 'Entendido',
      confirmButtonColor: '#d97706',
      background: '#1a0e06',
      color: '#fff',
      customClass: {
        popup: 'border-2 border-amber-500/50 rounded-3xl shadow-2xl'
      }
    });
  };

  const handleCreatePrivateRoom = () => {
    if ((dataplayer?.coins ?? 0) < 100) {
      Swal.fire({
        title: 'SALDO INSUFICIENTE',
        text: `Crear una sala privada cuesta 100 monedas (tienes ${dataplayer?.coins ?? 0}). Recarga monedas para crear tu mesa.`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Recargar Monedas',
        cancelButtonText: 'Cerrar',
        confirmButtonColor: '#22c55e',
        cancelButtonColor: '#475569',
        background: '#090d16',
        color: '#fff',
      }).then((r) => {
        if (r.isConfirmed) setWalletOpen(true);
      });
      return;
    }

    Swal.fire({
      title: 'CREAR SALA PRIVADA',
      html: `
        <div style="text-align: center; padding: 4px 0;">
          <p style="color: #cbd5e1; font-size: 14px; margin-bottom: 16px;">
            Elige la modalidad para jugar con tus amigos:
          </p>
          <div style="display: flex; flex-direction: column; gap: 12px; margin-bottom: 16px;">
            <button id="swal-btn-1v1" type="button" style="background: linear-gradient(135deg, #1e293b, #0f172a); border: 2px solid #3b82f6; border-radius: 16px; padding: 14px; text-align: left; cursor: pointer; color: white; display: flex; align-items: center; gap: 14px; box-shadow: 0 4px 12px rgba(59, 130, 246, 0.2); transition: all 0.2s;">
              <div style="background: #2563eb; width: 44px; height: 44px; border-radius: 12px; display: flex; align-items: center; justify-content: center; font-size: 22px; flex-shrink: 0;">🎴</div>
              <div>
                <div style="font-weight: 800; font-size: 15px; color: #60a5fa; letter-spacing: 0.5px;">MANO A MANO (1 vs 1)</div>
                <div style="font-size: 12px; color: #94a3b8; margin-top: 2px;">Duelo directo de 2 jugadores con micrófono en vivo</div>
              </div>
            </button>
            <button id="swal-btn-2v2" type="button" style="background: linear-gradient(135deg, #14281d, #07170f); border: 2px solid #22c55e; border-radius: 16px; padding: 14px; text-align: left; cursor: pointer; color: white; display: flex; align-items: center; gap: 14px; box-shadow: 0 4px 12px rgba(34, 197, 94, 0.2); transition: all 0.2s;">
              <div style="background: #16a34a; width: 44px; height: 44px; border-radius: 12px; display: flex; align-items: center; justify-content: center; font-size: 22px; flex-shrink: 0;">👥</div>
              <div>
                <div style="font-weight: 800; font-size: 15px; color: #4ade80; letter-spacing: 0.5px;">EN PAREJAS (2 vs 2)</div>
                <div style="font-size: 12px; color: #86efac; margin-top: 2px;">Mesa de 4 jugadores (2 contra 2) con chat de voz en vivo</div>
              </div>
            </button>
          </div>
          <div style="background: rgba(245, 158, 11, 0.15); border: 1px solid rgba(245, 158, 11, 0.4); border-radius: 12px; padding: 10px; color: #fde68a; font-size: 12px;">
            Costo de entrada: <strong>100 monedas</strong> por jugador (tarifa para la casa). ¡Ambas modalidades incluyen micrófono en vivo!
          </div>
        </div>
      `,
      showConfirmButton: false,
      showCancelButton: true,
      cancelButtonText: 'Cancelar',
      cancelButtonColor: '#475569',
      background: '#090d16',
      color: '#fff',
      customClass: {
        popup: 'border-2 border-amber-500/50 rounded-3xl shadow-2xl'
      },
      didOpen: () => {
        const btn1v1 = document.getElementById('swal-btn-1v1');
        const btn2v2 = document.getElementById('swal-btn-2v2');
        if (btn1v1) {
          btn1v1.addEventListener('click', () => {
            Swal.close();
            const randomCode = Math.floor(1000 + Math.random() * 9000);
            const roomName = `sala-${randomCode}`;
            router.push(`/game/${roomName}?bet=100&friendly=1&creator=1`);
          });
        }
        if (btn2v2) {
          btn2v2.addEventListener('click', () => {
            Swal.close();
            const randomCode = Math.floor(1000 + Math.random() * 9000);
            const roomName = `sala-${randomCode}`;
            router.push(`/game2v2/${roomName}?bet=100&friendly=1&creator=1`);
          });
        }
      }
    });
  };

  const handleJoinPrivateRoom = () => {
    if ((dataplayer?.coins ?? 0) < 100) {
      Swal.fire({
        title: 'SALDO INSUFICIENTE',
        text: `Unirte a una sala privada cuesta 100 monedas (tienes ${dataplayer?.coins ?? 0}). Recarga monedas para ingresar.`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Recargar Monedas',
        cancelButtonText: 'Cerrar',
        confirmButtonColor: '#22c55e',
        cancelButtonColor: '#475569',
        background: '#15091e',
        color: '#fff',
      }).then((r) => {
        if (r.isConfirmed) setWalletOpen(true);
      });
      return;
    }

    Swal.fire({
      title: 'UNIRSE A SALA PRIVADA',
      html: `
        <div style="text-align: center; padding: 6px 0;">
          <p style="color: #cbd5e1; font-size: 13px; margin-bottom: 12px;">
            Ingresa el código que te compartió tu amigo (ej: <strong>SALA-4821</strong> o <strong>4821</strong>) o pega el enlace completo.<br/>
            <span style="color: #facc15; font-weight: bold;">Tarifa de entrada: 100 monedas</span>
          </p>
          <input id="swal-room-code" type="text" placeholder="Ej: SALA-4821 o pega el link" style="width: 85%; background:#0f172a; border:1px solid #a855f7; border-radius:10px; padding:10px 14px; color:#e9d5ff; font-size:14px; font-weight:bold; text-align:center;" />
        </div>
      `,
      icon: 'info',
      showCancelButton: true,
      confirmButtonText: 'Entrar a la Sala (100 monedas)',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#9333ea',
      cancelButtonColor: '#475569',
      background: '#15091e',
      color: '#fff',
      customClass: {
        popup: 'border-2 border-purple-500/50 rounded-3xl shadow-2xl'
      },
      preConfirm: () => {
        const input = document.getElementById('swal-room-code') as HTMLInputElement;
        const val = (input?.value || '').trim();
        if (!val) {
          Swal.showValidationMessage('Ingresa un código de sala o enlace válido');
          return false;
        }
        return val;
      }
    }).then(async (res) => {
      if (res.isConfirmed && res.value) {
        let inputVal = res.value.trim();
        let targetRoom = inputVal;

        if (inputVal.includes('/game2v2/')) {
          const afterSlash = inputVal.split('/game2v2/')[1];
          targetRoom = afterSlash.split('?')[0];
          router.push(`/game2v2/${targetRoom}?bet=100&friendly=1`);
          return;
        } else if (inputVal.includes('/game/')) {
          const afterSlash = inputVal.split('/game/')[1];
          targetRoom = afterSlash.split('?')[0];
          router.push(`/game/${targetRoom}?bet=100&friendly=1`);
          return;
        }

        targetRoom = targetRoom.toLowerCase().replace(/[^a-z0-9_-]/g, '');
        if (!targetRoom.startsWith('sala-') && !targetRoom.startsWith('match-')) {
          targetRoom = `sala-${targetRoom}`;
        }

        // Consultar al backend mediante GetRoomInfo para auto-detectar si es 1v1 o 2v2
        if (connection) {
          try {
            const info: any = await connection.invoke('GetRoomInfo', targetRoom);
            if (info && info.exists) {
              if (info.mode === '1v1') {
                router.push(`/game/${targetRoom}?bet=100&friendly=1`);
                return;
              } else if (info.mode === '2v2') {
                router.push(`/game2v2/${targetRoom}?bet=100&friendly=1`);
                return;
              }
            }
          } catch (e) {
            console.warn('Error al verificar info de sala:', e);
          }
        }

        // Si no se pudo detectar automáticamente, consultar al usuario:
        Swal.fire({
          title: 'TIPO DE SALA',
          text: `¿La sala ${targetRoom.toUpperCase()} es 1 vs 1 o 2 vs 2?`,
          showDenyButton: true,
          confirmButtonText: '🎴 1 vs 1 (Mano a Mano)',
          denyButtonText: '👥 2 vs 2 (En Parejas)',
          confirmButtonColor: '#2563eb',
          denyButtonColor: '#16a34a',
          background: '#090d16',
          color: '#fff',
        }).then((choice) => {
          if (choice.isConfirmed) {
            router.push(`/game/${targetRoom}?bet=100&friendly=1`);
          } else if (choice.isDenied) {
            router.push(`/game2v2/${targetRoom}?bet=100&friendly=1`);
          }
        });
      }
    });
  };

  // Estados de Modales: Perfil, Monedero, Tutorial y Ranking
  const [profileOpen, setProfileOpen] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [moneyTutorialOpen, setMoneyTutorialOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [tournamentOpen, setTournamentOpen] = useState(false);
  const [tournamentInitialId, setTournamentInitialId] = useState<number | null>(null);
  const [tournamentInitialFocus, setTournamentInitialFocus] = useState<'final' | 'champion' | null>(null);
  const [referralOpen, setReferralOpen] = useState(false);
  const [dailyStreakOpen, setDailyStreakOpen] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("tournament") === "active" || params.get("tournament") === "1") {
        const rawId = Number(params.get("tournamentId"));
        if (Number.isFinite(rawId) && rawId > 0) setTournamentInitialId(rawId);
        const focus = params.get("focus");
        if (focus === "final" || focus === "champion") {
          setTournamentInitialFocus(focus);
        }
        setTournamentOpen(true);
      }
      const promo = params.get("promo") || params.get("codigo");
      if (promo) {
        const stored = localStorage.getItem("pericon_user");
        if (stored) {
          try {
            const u = JSON.parse(stored);
            const uid = u.id || u.userId;
            if (uid && !isNaN(Number(uid))) {
              const apiUrl = process.env.NEXT_PUBLIC_API_URL || "https://pericon-api-production.up.railway.app";
              fetch(`${apiUrl}/api/user/redeem-promo`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ userId: Number(uid), code: promo.trim().toUpperCase() })
              })
                .then(r => r.json())
                .then(data => {
                  if (data.success) {
                    Swal.fire({
                      icon: "success",
                      title: "¡CUPÓN DEL FLYER CANJEADO!",
                      background: "#1c1917",
                      color: "#fef08a",
                      confirmButtonColor: "#f59e0b",
                      html: `<p style="color:#e2e8f0; font-size:14px; margin-top:8px;">Has escaneado el flyer promocional y se te han acreditado <strong>+${data.coinsAwarded} monedas</strong> a tu saldo.</p>`
                    });
                    fetch(`${apiUrl}/api/user/${uid}/profile`)
                      .then(pr => pr.ok ? pr.json() : null)
                      .then(prof => {
                        if (prof) {
                          dispatch(setGamePlayer({
                            ...u,
                            coins: prof.coins ?? data.newBalance,
                            bonusCoins: prof.bonusCoins,
                          }));
                        }
                      });
                  }
                })
                .catch(() => {});
            }
          } catch {}
        }
        const newUrl = window.location.pathname;
        window.history.replaceState({}, document.title, newUrl);
      }
    }
  }, [dispatch]);

  interface AnnouncementPayload {
    id?: number;
    title?: string;
    message: string;
    type?: string;
    createdAt?: string;
  }
  const [globalAnnouncement, setGlobalAnnouncement] = useState<AnnouncementPayload | null>(null);
  const [activeReconnectMatch, setActiveReconnectMatch] = useState<{
    hasActiveMatch: boolean;
    gameId: number;
    roomName: string;
    isBotMatch: boolean;
    isPlayerOne: boolean;
    opponentName: string;
    bet: number;
    pointsOwn: number;
    pointsOpp: number;
    isInTumba: boolean;
    maxGraceSeconds: number;
    graceRemainingSeconds: number;
  } | null>(null);
  const [reconnectSecondsLeft, setReconnectSecondsLeft] = useState<number>(0);

  useEffect(() => {
    if (!activeReconnectMatch?.hasActiveMatch) {
      setReconnectSecondsLeft(0);
      return;
    }
    let left = Math.min(60, Math.max(0, Number(activeReconnectMatch.graceRemainingSeconds ?? 60)));
    setReconnectSecondsLeft(left);
    if (left <= 0) {
      setActiveReconnectMatch(null);
      return;
    }
    const tick = setInterval(() => {
      left -= 1;
      if (left <= 0) {
        clearInterval(tick);
        setReconnectSecondsLeft(0);
        setActiveReconnectMatch(null);
      } else {
        setReconnectSecondsLeft(left);
      }
    }, 1000);
    return () => clearInterval(tick);
  }, [activeReconnectMatch?.gameId, activeReconnectMatch?.graceRemainingSeconds, activeReconnectMatch?.hasActiveMatch]);

  const handleDismissAnnouncement = () => {
    if (globalAnnouncement?.id && typeof window !== "undefined") {
      try {
        localStorage.setItem(`pericon_dismissed_announcement_${globalAnnouncement.id}`, "true");
      } catch {}
    }
    setGlobalAnnouncement(null);
  };

  const connection = useSignalRContext(); 
  const hasConnected = React.useRef(false);
  const gamep = useSelector((state: RootState) => state.gameplayer);

  const [dataplayer, setDataplayer] = React.useState<GamePlayer>({
    id: "",
    name: "",
    email: "",
    coins: 100,
    active: true,
    wins: 0,
    losses: 0,
    level: "Novato",
    avatarUrl: "",
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "https://pericon-api-production.up.railway.app";
    const checkReconnect = () => {
      const uid = dataplayer.id && !String(dataplayer.id).startsWith("guest_") ? String(dataplayer.id) : "";
      const uname = dataplayer.name || "";
      if (!uid && !uname) return;
      const qs = new URLSearchParams();
      if (uid) qs.set("userId", uid);
      if (uname) qs.set("username", uname);
      fetch(`${apiUrl}/api/user/active-match?${qs.toString()}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.hasActiveMatch && data?.gameId && Number(data?.graceRemainingSeconds ?? 0) > 0) {
            setActiveReconnectMatch(data);
          } else {
            setActiveReconnectMatch(null);
          }
        })
        .catch(() => {});
    };

    checkReconnect();
    const interval = setInterval(checkReconnect, 8000);
    const onFocus = () => checkReconnect();
    const onVis = () => { if (document.visibilityState === "visible") checkReconnect(); };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [dataplayer.id, dataplayer.name]);

  const duelToggle = () => {
    setOpen(!open);
  };

  const duelToggle02 = () => {
    setNewopen(!newopen);
  };

  const handleFinishNewDuel = () => {
    setNewopen(false);
  };

  const openNewDuel = () => {
    setNewopen(true);
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      // Detección de entorno APK vs Navegador Web
      const isApp = isApkEnvironment();
      setIsApk(isApp);
      const apkBannerDismissed = sessionStorage.getItem("pericon_apk_banner_dismissed");
      if (!isApp && !apkBannerDismissed) {
        setShowApkBanner(true);
      }

      // Verificar si ya vio el tutorial
      const seen = localStorage.getItem("pericon_tutorial_seen");
      if (!seen) {
        setTutorialOpen(true);
      }

      // Consultar aviso global activo del servidor
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "https://pericon-api-production.up.railway.app";
      fetch(`${apiUrl}/api/admin/announcement/active`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data) {
            const ann = data.announcement || (data.id ? data : null);
            if (ann && ann.id && ann.message) {
              const isDismissed = localStorage.getItem(`pericon_dismissed_announcement_${ann.id}`);
              if (!isDismissed) {
                setGlobalAnnouncement(ann);
              }
            }
          }
        })
        .catch(() => {});

      const stored = localStorage.getItem("pericon_user");
      if (!stored) {
        router.push("/iniciar-sesion");
        return;
      }
      try {
        const u = JSON.parse(stored);
        if (!u || !u.username || u.username.startsWith("Invitado_") || u.id?.toString().startsWith("guest_")) {
          localStorage.removeItem("pericon_user");
          router.push("/iniciar-sesion");
          return;
        }
            const playerObj = {
              id: u.id?.toString() || "1",
              name: u.username,
              email: u.email || "",
              coins: u.coins ?? 1000,
              wins: u.wins ?? 0,
              losses: u.losses ?? 0,
              level: u.level || "Novato",
              avatarUrl: u.avatarUrl || "",
              active: true,
            };
            dispatch(setGamePlayer(playerObj));
            setDataplayer(playerObj);

            // Sincronizar estadísticas desde la API
            const apiUrl = process.env.NEXT_PUBLIC_API_URL || "https://pericon-api-production.up.railway.app";
            const lookupKey = (u.id && u.id !== "1" && !isNaN(Number(u.id)))
              ? u.id
              : (u.email || u.username || u.id || "1");
            const qParams = new URLSearchParams();
            if (u.email) qParams.append("email", u.email);
            if (u.username) qParams.append("username", u.username);

            fetch(`${apiUrl}/api/user/${encodeURIComponent(lookupKey)}/profile?${qParams.toString()}`)
              .then((res) => (res.ok ? res.json() : null))
              .then((data) => {
                if (data) {
                  const updated = {
                    id: data.id?.toString() || playerObj.id,
                    name: data.username || playerObj.name,
                    email: data.email || playerObj.email,
                    coins: data.coins ?? playerObj.coins,
                    wins: data.wins ?? 0,
                    losses: data.losses ?? 0,
                    level: data.level || "Novato",
                    avatarUrl: data.avatarUrl || playerObj.avatarUrl,
                    active: true,
                  };
                  dispatch(setGamePlayer(updated));
                  setDataplayer(updated);

                  // Guardar inmediatamente en localStorage para persistir saldo
                  try {
                    const rawStored = localStorage.getItem("pericon_user");
                    const prevStored = rawStored ? JSON.parse(rawStored) : {};
                    localStorage.setItem(
                      "pericon_user",
                      JSON.stringify({
                        ...prevStored,
                        id: updated.id,
                        username: updated.name,
                        email: updated.email,
                        coins: updated.coins,
                        wins: updated.wins,
                        losses: updated.losses,
                        level: updated.level,
                        avatarUrl: updated.avatarUrl,
                      })
                    );
                  } catch (err) {
                    console.error("Error al persistir pericon_user en localStorage:", err);
                  }
                }
              })
              .catch((err) => console.warn("Sync profile notice:", err));
        } catch (e) {
          console.error(e);
        }
      }
    }, [dispatch]);

  useEffect(() => {
    if (gamep.name && gamep.name !== "nulo") {
      setDataplayer((prev) => ({
        ...prev,
        id: gamep.id && !isNaN(Number(gamep.id)) ? gamep.id : prev.id,
        name: gamep.name,
        coins: gamep.coins,
        email: gamep.email,
      }));
    }
  }, [gamep]);

  useEffect(() => {
    if (!connection) return;
    connection.on('GetPlayer', (modelo: GamePlayer) => {
      console.log("GetPlayer recibido:", modelo);
      // Keep authenticated name and numeric database ID if model returns generic connection info
      setDataplayer((prev) => ({
        ...modelo,
        id: prev.id && !isNaN(Number(prev.id)) ? prev.id : (modelo.id && !isNaN(Number(modelo.id)) ? modelo.id : prev.id),
        name: prev.name && prev.name !== "nulo" ? prev.name : modelo.name,
        coins: typeof prev.coins === "number" && prev.coins >= 0 ? prev.coins : modelo.coins,
      }));
    });

    connection.on('GlobalAnnouncement', (data: AnnouncementPayload | null) => {
      console.log('[GlobalAnnouncement recibido]', data);
      if (!data || !data.message) {
        setGlobalAnnouncement(null);
      } else {
        setGlobalAnnouncement(data);
        playChatPopSound();
      }
    });

    connection.on('ActiveMatchPending1vs1', (data: any) => {
      console.log('[ActiveMatchPending1vs1 recibido]', data);
      if (!data?.hasActiveMatch) return;

      // Cerrar modales si estuvieran abiertos
      setOpen(false);
      setNewopen(false);

      Swal.fire({
        title: 'PARTIDA ACTIVA EN CURSO',
        html: `
          <div style="text-align: center; padding: 4px 0;">
            <p style="color: #cbd5e1; font-size: 15px; margin-bottom: 12px;">
              Tienes una jugada activa contra <strong style="color: #60a5fa;">${data.opponentName || 'tu rival'}</strong> por <strong style="color: #facc15;">${data.coins || 100} monedas</strong>.
            </p>
            <div style="background: rgba(245, 158, 11, 0.15); border: 1px solid rgba(245, 158, 11, 0.4); border-radius: 12px; padding: 10px; color: #fde68a; font-size: 13px; margin-bottom: 10px;">
              ⏱️ Tienes <strong>${data.secondsLeft || 60} segundos</strong> para reconectarte y jugar con <strong>tus mismas cartas</strong>.
            </div>
            <p style="color: #94a3b8; font-size: 13px;">¿Deseas reconectar ahora?</p>
          </div>
        `,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: '⚡ Sí, reconectar',
        cancelButtonText: '❌ Abandonar partida',
        confirmButtonColor: '#2563eb',
        cancelButtonColor: '#ef4444',
        background: '#15091e',
        color: '#fff',
        allowOutsideClick: false,
        customClass: {
          popup: 'border-2 border-amber-500/50 rounded-3xl shadow-2xl'
        }
      }).then(async (result) => {
        if (result.isConfirmed) {
          const serialized = encodeURIComponent(data.serializedDatos);
          router.push(`/game/999?datos=${serialized}&reconnect=1`);
        } else if (result.dismiss === Swal.DismissReason.cancel) {
          if (connection) {
            await safeSignalRInvoke(connection, "AbandonActiveMatch1vs1", data.gameId, data.isPlayerOne);
          }
        }
      });
    });

    return () => {
      connection.off('GetPlayer');
      connection.off('GlobalAnnouncement');
      connection.off('ActiveMatchPending1vs1');
    };
  }, [connection, router]); 

  useEffect(() => {
    if (!connection) return;

    const runIdentify = async () => {
      try {
        await safeSignalRInvoke(connection, "SetPlayer");
        if (gamep.name && gamep.name !== "nulo") {
          await safeSignalRInvoke(connection, "IdentifyPlayer", gamep.name, gamep.email, gamep.coins);
          // Consulta si hay partida activa pendiente dentro del lapso de 1 minuto
          await safeSignalRInvoke(connection, "CheckActiveMatch1vs1", gamep.id || "", gamep.name || "");
        }
      } catch (error) {
        console.error("Error al identificar jugador en desk:", error);
      }
    };

    if (!hasConnected.current) {
      runIdentify();
      hasConnected.current = true;
    }

    const handleRestored = () => {
      console.log("[Desk] Conexión restablecida. Re-identificando jugador...");
      runIdentify();
    };

    window.addEventListener("pericon:signalr:restored", handleRestored);
    return () => {
      window.removeEventListener("pericon:signalr:restored", handleRestored);
    };
  }, [connection, gamep]); 

  return (
    <div className="relative w-full max-w-[100vw] min-h-screen flex flex-col overflow-x-hidden">
      <LiveTicker />
      {/* Menú Superior y Barra de Estado del Jugador */}
      <GameHeaderMenu
        player={dataplayer}
        onOpenProfile={() => setProfileOpen(true)}
        onOpenWallet={() => setWalletOpen(true)}
        onOpenTutorial={() => setTutorialOpen(true)}
        onOpenLeaderboard={() => setLeaderboardOpen(true)}
        onOpenFeedback={() => setFeedbackOpen(true)}
      />

      {/* Banner Descargar App Oficial Android (Solo navegadores web fuera de la APK) */}
      {!isApk && showApkBanner && (
        <div className="w-full px-3 py-2 bg-gradient-to-r from-[#0c2214] via-[#122e1b] to-[#0c2214] border-b border-emerald-500/40 flex items-center justify-between gap-2 shadow-lg animate-in slide-in-from-top duration-200 z-20">
          <div className="flex items-center gap-2.5 max-w-4xl mx-auto flex-1 min-w-0">
            <span className="text-lg shrink-0">📲</span>
            <p className="text-xs text-emerald-200 font-medium truncate">
              <strong className="text-white font-black">¿Juegas desde el navegador?</strong> Instala la App Oficial de Android para partidas más fluidas y notificaciones en vivo.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href="/el-pericon.apk"
              download="el-pericon.apk"
              className="px-3 py-1 rounded-xl bg-gradient-to-r from-emerald-500 to-green-500 hover:from-emerald-400 hover:to-green-400 text-slate-950 font-black text-xs shadow-md shadow-emerald-500/30 flex items-center gap-1 active:scale-95 transition"
            >
              <span>⬇️</span>
              <span>Descargar APK (3 MB)</span>
            </a>
            <button
              onClick={() => {
                setShowApkBanner(false);
                if (typeof window !== "undefined") {
                  sessionStorage.setItem("pericon_apk_banner_dismissed", "true");
                }
              }}
              className="text-emerald-400/70 hover:text-white text-xs px-1.5 py-1 rounded hover:bg-black/30 transition"
              title="Cerrar banner"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Banner de Reconexión a Partida en Curso (1vs1 / Bot / Torneo - máximo 60s) */}
      {activeReconnectMatch?.hasActiveMatch && reconnectSecondsLeft > 0 && (
        <div className="w-full px-3 py-2.5 bg-gradient-to-r from-emerald-950 via-emerald-800 to-teal-900 text-white border-b-2 border-emerald-400 shadow-2xl z-40">
          <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
            <div className="text-center sm:text-left">
              <p className="text-xs sm:text-sm font-black uppercase tracking-wide text-emerald-200 flex items-center justify-center sm:justify-start gap-2">
                <span>¡Tienes una partida en curso! {activeReconnectMatch.isInTumba ? '• En Tumba' : ''}</span>
                <span className="bg-amber-400 text-slate-950 font-mono text-[10px] sm:text-xs px-2 py-0.5 rounded-full">
                  {reconnectSecondsLeft}s
                </span>
              </p>
              <p className="text-[11px] sm:text-xs text-white/90">
                Vs <strong>{activeReconnectMatch.opponentName}</strong> • Marcador{' '}
                <strong>{activeReconnectMatch.pointsOwn} - {activeReconnectMatch.pointsOpp}</strong>
                {activeReconnectMatch.bet > 0 ? ` • Apuesta ${activeReconnectMatch.bet} monedas` : ' • Partida de Torneo'}
                {` • Expira en ${reconnectSecondsLeft}s`}
              </p>
            </div>
            <div className="flex w-full sm:w-auto items-center gap-2 shrink-0">
              <button
                onClick={async () => {
                  const matchToAbandon = activeReconnectMatch;
                  setActiveReconnectMatch(null);
                  setReconnectSecondsLeft(0);
                  if (connection && matchToAbandon?.gameId) {
                    try {
                      await safeSignalRInvoke(connection, "AbandonActiveMatch1vs1", matchToAbandon.gameId, matchToAbandon.isPlayerOne);
                    } catch {}
                  }
                }}
                className="flex-1 sm:flex-initial rounded-xl border border-rose-400/60 bg-rose-950/60 hover:bg-rose-900/80 text-rose-200 font-bold text-xs px-3.5 py-2 uppercase tracking-wider active:scale-95 transition cursor-pointer"
              >
                Descartar
              </button>
              <button
                onClick={() => {
                  const room = encodeURIComponent(activeReconnectMatch.roomName || `sala-reconectar-${activeReconnectMatch.gameId}`);
                  router.push(`/game/${room}?rejoin=${activeReconnectMatch.gameId}&isP1=${activeReconnectMatch.isPlayerOne ? '1' : '0'}`);
                }}
                className="flex-[2] sm:flex-initial rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 hover:from-amber-300 hover:to-yellow-200 text-slate-950 font-black text-xs sm:text-sm px-5 py-2 uppercase tracking-wider shadow-lg active:scale-95 transition cursor-pointer"
              >
                Reconectar ({reconnectSecondsLeft}s)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Banner de Anuncio Global en Vivo y Persistente */}
      {globalAnnouncement && (
        <div
          className={`w-full px-4 py-2.5 flex items-center justify-between shadow-2xl z-30 animate-in slide-in-from-top duration-300 border-b ${
            globalAnnouncement.type === "alerta"
              ? "bg-gradient-to-r from-red-600 via-amber-600 to-red-600 text-white border-red-400"
              : globalAnnouncement.type === "torneo"
              ? "bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-500 text-amber-950 font-black border-amber-300"
              : globalAnnouncement.type === "promo"
              ? "bg-gradient-to-r from-purple-700 via-pink-600 to-amber-500 text-white border-pink-400"
              : "bg-gradient-to-r from-amber-600 via-yellow-400 to-amber-600 text-black border-amber-400"
          }`}
        >
          <div className="flex items-center gap-3 max-w-5xl mx-auto flex-1 justify-center text-center">
            <span className="text-xl animate-bounce shrink-0">
              {globalAnnouncement.type === "torneo" && "🏆"}
              {globalAnnouncement.type === "alerta" && "⚠️"}
              {globalAnnouncement.type === "promo" && "🎁"}
              {globalAnnouncement.type !== "torneo" &&
                globalAnnouncement.type !== "alerta" &&
                globalAnnouncement.type !== "promo" &&
                "📢"}
            </span>
            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2.5 text-left sm:text-center">
              {globalAnnouncement.title && (
                <span className="font-black text-xs sm:text-sm uppercase tracking-wider underline decoration-amber-900/40">
                  {globalAnnouncement.title}:
                </span>
              )}
              <span className="font-extrabold text-xs sm:text-sm tracking-wide">
                {globalAnnouncement.message}
              </span>
              {globalAnnouncement.type === "torneo" && (
                <button
                  onClick={() => setTournamentOpen(true)}
                  className="mt-1 sm:mt-0 inline-flex items-center justify-center rounded-lg bg-amber-950 text-yellow-300 hover:bg-black px-3 py-1 text-[11px] font-black uppercase tracking-wide shadow cursor-pointer shrink-0 transition"
                >
                  Ver Torneo
                </button>
              )}
            </div>
          </div>
          <button
            onClick={handleDismissAnnouncement}
            className="text-inherit hover:opacity-70 font-black text-xs px-2.5 py-1 rounded-lg bg-black/15 hover:bg-black/25 transition shrink-0 ml-2"
            title="Cerrar anuncio"
          >
            ✕
          </button>
        </div>
      )}

      {/* Dynamic Game Modes Content: Grid 2x2 Gamer Pro */}
      <div className="w-full max-w-[100vw] overflow-x-hidden flex-1 flex flex-col items-center justify-center px-2 py-3 sm:p-6 relative z-10 min-h-[calc(88vh-80px)]">
        <div className="w-full max-w-[min(340px,94vw)] sm:max-w-xl mx-auto flex flex-col items-center min-w-0 overflow-x-hidden">
          
          {/* Título de sección sutil */}
          <div className="text-center mb-3 sm:mb-4">
            <span className="text-[10px] sm:text-xs font-black tracking-widest text-amber-300 uppercase bg-black/70 border border-amber-500/50 px-3.5 py-1 rounded-full shadow-lg backdrop-blur-md inline-flex items-center gap-1.5">
              <span>🌵</span>
              <span>PULPERÍA DE CARORA • MODOS DE JUEGO</span>
            </span>
          </div>

          {/* Barra de Eventos y Recompensas (Torneo Diario, Referidos, Racha/Ruleta) */}
          <div className="grid grid-cols-3 gap-2 w-full pt-3 mb-3 sm:mb-4 select-none">
            {/* Torneo Diario Abierto con Llaves */}
            <button
              onClick={() => setTournamentOpen(true)}
              className="relative flex flex-col items-center justify-center pt-2.5 pb-2 px-1 rounded-2xl bg-gradient-to-b from-amber-950/80 via-amber-900/60 to-black border-2 border-amber-500/70 hover:border-amber-400 active:scale-95 transition-all shadow-lg shadow-amber-500/20 group cursor-pointer min-w-0"
            >
              <div className="absolute -top-3 bg-amber-400 text-slate-950 text-[8px] sm:text-[9px] font-black uppercase px-2 py-0.5 rounded-full border border-yellow-200 shadow z-10 whitespace-nowrap">
                ABIERTO
              </div>
              <div className="text-xl sm:text-2xl mt-1 group-hover:scale-110 transition">🏆</div>
              <span className="text-[10px] sm:text-xs font-black text-amber-300 uppercase tracking-tight truncate w-full px-0.5 mt-0.5 text-center">
                TORNEO 4P
              </span>
              <span className="text-[8px] sm:text-[9px] text-amber-200/80 font-medium truncate w-full px-0.5 text-center">
                4J • 8:00 PM
              </span>
            </button>

            {/* Referidos: Invita y Gana */}
            <button
              onClick={() => setReferralOpen(true)}
              className="relative flex flex-col items-center justify-center pt-2.5 pb-2 px-1 rounded-2xl bg-gradient-to-b from-emerald-950/80 via-emerald-900/60 to-black border-2 border-emerald-500/70 hover:border-emerald-400 active:scale-95 transition-all shadow-lg shadow-emerald-500/20 group cursor-pointer min-w-0"
            >
              <div className="absolute -top-3 bg-emerald-500 text-slate-950 text-[8px] sm:text-[9px] font-black uppercase px-2 py-0.5 rounded-full border border-emerald-200 shadow z-10 whitespace-nowrap">
                +150 🪙
              </div>
              <div className="text-xl sm:text-2xl mt-1 group-hover:scale-110 transition">👥</div>
              <span className="text-[10px] sm:text-xs font-black text-emerald-300 uppercase tracking-tight truncate w-full px-0.5 mt-0.5 text-center">
                REFERIDOS
              </span>
              <span className="text-[8px] sm:text-[9px] text-emerald-200/80 font-medium truncate w-full px-0.5 text-center">
                Invita y Gana
              </span>
            </button>

            {/* Racha y Ruleta del Chivo */}
            <button
              onClick={() => setDailyStreakOpen(true)}
              className="relative flex flex-col items-center justify-center pt-2.5 pb-2 px-1 rounded-2xl bg-gradient-to-b from-rose-950/80 via-red-900/60 to-black border-2 border-rose-500/70 hover:border-rose-400 active:scale-95 transition-all shadow-lg shadow-rose-500/20 group cursor-pointer min-w-0"
            >
              <div className="absolute -top-3 bg-rose-500 text-white text-[8px] sm:text-[9px] font-black uppercase px-2 py-0.5 rounded-full border border-rose-300 shadow z-10 whitespace-nowrap">
                🔥 DIARIO
              </div>
              <div className="text-xl sm:text-2xl mt-1 group-hover:scale-110 transition">🐐</div>
              <span className="text-[10px] sm:text-xs font-black text-rose-300 uppercase tracking-tight truncate w-full px-0.5 mt-0.5 text-center">
                RACHA & RULETA
              </span>
              <span className="text-[8px] sm:text-[9px] text-rose-200/80 font-medium truncate w-full px-0.5 text-center">
                30 a 100 🪙
              </span>
            </button>
          </div>

          {/* Cuadrícula Optimizada de 3 Modos Principales */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-4 w-full">

            {/* 1. DUELO (Activo: Solitario y 1 vs 1) */}
            <div
              onClick={() => duelToggle()}
              className="rounded-2xl sm:rounded-3xl border-2 border-blue-500/70 p-3 sm:p-4 flex flex-col items-center justify-between text-center relative cursor-pointer active:scale-95 hover:scale-[1.02] transition-all duration-150 bg-gradient-to-b from-[#1b1e2e]/90 via-[#12141f]/95 to-[#0a0b12] shadow-lg shadow-blue-500/20 backdrop-blur-md group"
            >
              <div className="absolute -top-2.5 right-2 bg-blue-600 text-white border-blue-300 font-black text-[8px] sm:text-[9px] uppercase tracking-wider px-2 py-0.5 rounded-full shadow border">
                🔥 POPULAR
              </div>
              <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-tr from-blue-700 to-sky-400 p-2 shadow-lg border border-blue-200/50 flex items-center justify-center mt-1 group-hover:rotate-6 transition transform">
                <Image priority src="/duel.svg" alt="Duelo" width={40} height={40} className="w-7 h-7 sm:w-10 sm:h-10 object-contain drop-shadow" />
              </div>
              <div className="mt-2">
                <h3 className={`text-xs sm:text-base text-white tracking-wider font-extrabold ${fonts.bowlbyOneSC.className}`}>
                  DUELO
                </h3>
                <p className={`text-slate-300 text-[9.5px] sm:text-xs font-medium leading-tight mt-0.5 ${fonts.almarai.className}`}>
                  1 vs 1 o Solitario por monedas
                </p>
              </div>
              <div className="w-full mt-2 bg-blue-600/30 border border-blue-400/50 text-blue-200 rounded-xl py-1 sm:py-1.5 text-[10px] sm:text-xs font-black flex items-center justify-center gap-1 group-hover:bg-blue-600 group-hover:text-white transition">
                <span>JUGAR</span>
                <span>➜</span>
              </div>
            </div>

            {/* 2. CREAR SALA (Activo: Salas Privadas) */}
            <div
              onClick={() => handleCreatePrivateRoom()}
              className="rounded-2xl sm:rounded-3xl border-2 border-emerald-500/70 hover:border-emerald-400 p-3 sm:p-4 flex flex-col items-center justify-between text-center relative cursor-pointer active:scale-95 hover:scale-[1.02] transition-all duration-150 bg-gradient-to-b from-[#0d2417]/90 via-[#07170f]/95 to-[#030d08] shadow-lg shadow-emerald-500/20 backdrop-blur-md group"
            >
              <div className="absolute -top-2.5 right-2 bg-emerald-600 text-white font-black text-[8px] sm:text-[9px] uppercase tracking-wider px-2 py-0.5 rounded-full shadow border border-emerald-300">
                👑 SALA PRIVADA
              </div>
              <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-400 p-2 shadow-lg border border-emerald-200/50 flex items-center justify-center mt-1 group-hover:rotate-6 transition transform">
                <Image src="/room.svg" alt="Crear Sala" width={40} height={40} className="w-7 h-7 sm:w-10 sm:h-10 object-contain drop-shadow" />
              </div>
              <div className="mt-2">
                <h3 className={`text-xs sm:text-base text-emerald-100 tracking-wider font-extrabold ${fonts.bowlbyOneSC.className}`}>
                  CREAR SALA
                </h3>
                <p className={`text-emerald-200/80 text-[9.5px] sm:text-xs font-medium leading-tight mt-0.5 ${fonts.almarai.className}`}>
                  Mesa privada con amigos
                </p>
              </div>
              <div className="w-full mt-2 bg-emerald-600/30 border border-emerald-400/50 rounded-xl py-1 sm:py-1.5 text-[10px] sm:text-xs font-black text-emerald-200 flex items-center justify-center gap-1 group-hover:bg-emerald-600 group-hover:text-white transition">
                <span>CREAR MESA</span>
                <span>➜</span>
              </div>
            </div>

            {/* 3. UNIRSE (Activo: Código de Sala o Enlace) */}
            <div
              onClick={() => handleJoinPrivateRoom()}
              className="rounded-2xl sm:rounded-3xl border-2 border-purple-500/70 hover:border-purple-400 p-3 sm:p-4 flex flex-col items-center justify-between text-center relative cursor-pointer active:scale-95 hover:scale-[1.02] transition-all duration-150 bg-gradient-to-b from-[#21112b]/90 via-[#14081c]/95 to-[#0b030f] shadow-lg shadow-purple-500/20 backdrop-blur-md group"
            >
              <div className="absolute -top-2.5 right-2 bg-purple-600 text-white font-black text-[8px] sm:text-[9px] uppercase tracking-wider px-2 py-0.5 rounded-full shadow border border-purple-300">
                🔑 CÓDIGO O LINK
              </div>
              <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-tr from-purple-600 to-fuchsia-400 p-2 shadow-lg border border-purple-200/50 flex items-center justify-center mt-1 group-hover:rotate-6 transition transform">
                <Image src="/join.svg" alt="Unirse" width={40} height={40} className="w-7 h-7 sm:w-10 sm:h-10 object-contain drop-shadow" />
              </div>
              <div className="mt-2">
                <h3 className={`text-xs sm:text-base text-purple-100 tracking-wider font-extrabold ${fonts.bowlbyOneSC.className}`}>
                  UNIRSE
                </h3>
                <p className={`text-purple-200/80 text-[9.5px] sm:text-xs font-medium leading-tight mt-0.5 ${fonts.almarai.className}`}>
                  Únete con código recibido
                </p>
              </div>
              <div className="w-full mt-2 bg-purple-600/30 border border-purple-400/50 rounded-xl py-1 sm:py-1.5 text-[10px] sm:text-xs font-black text-purple-200 flex items-center justify-center gap-1 group-hover:bg-purple-600 group-hover:text-white transition">
                <span>ENTRAR AHORA</span>
                <span>➜</span>
              </div>
            </div>

          </div>

          {/* Barra de estado inferior */}
          <div className="w-full mt-3 sm:mt-5 py-2 px-3 sm:px-4 bg-black/60 backdrop-blur-md rounded-2xl border border-amber-500/30 flex flex-wrap items-center justify-between gap-2 text-[10px] sm:text-xs">
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="w-2 h-2 rounded-full bg-green-500 animate-ping"></span>
              <span className="font-bold text-slate-200">Servidores activos</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-3">
              <button
                onClick={() => setLeaderboardOpen(true)}
                className="text-yellow-400 hover:text-yellow-300 font-extrabold flex items-center gap-1 bg-yellow-500/15 border border-yellow-500/40 px-2 py-0.5 rounded-full text-[10px] sm:text-xs transition shadow-sm hover:scale-105"
              >
                <span>🏆</span>
                <span>Top 10</span>
              </button>
              <button
                onClick={() => setMoneyTutorialOpen(true)}
                className="text-emerald-400 hover:text-emerald-300 font-extrabold flex items-center gap-1 bg-emerald-500/15 border border-emerald-500/40 px-2 py-0.5 rounded-full text-[10px] sm:text-xs transition shadow-sm hover:scale-105 cursor-pointer"
              >
                <span>💰</span>
                <span className="hidden sm:inline">Recargas y</span> Retiros
              </button>
              <button
                onClick={() => setTutorialOpen(true)}
                className="text-amber-400 hover:text-amber-300 font-extrabold underline flex items-center gap-1 text-[10px] sm:text-xs"
              >
                📖 Tutorial
              </button>
            </div>
          </div>

        </div>

        {/* Modal de Duelo */}
        <Duel open={open} duelToggle={duelToggle} />

        {/* NewDuel */}
        <NewDuel open={newopen} duelToggle={duelToggle02} onFinish={handleFinishNewDuel} />
      </div>

      {/* Modal de Perfil y Nivel del Jugador */}
      <ProfileModal
        isOpen={profileOpen}
        onClose={() => setProfileOpen(false)}
        player={dataplayer}
        onProfileUpdated={(updated) => {
          setDataplayer((prev) => ({
            ...prev,
            name: updated.username || updated.name || prev.name,
            avatarUrl: updated.avatarUrl !== undefined ? updated.avatarUrl : prev.avatarUrl,
          }));
        }}
      />

      {/* Modal del Monedero y Recargas */}
      <WalletModal
        isOpen={walletOpen}
        onClose={() => setWalletOpen(false)}
        userId={dataplayer.id && !isNaN(Number(dataplayer.id)) ? dataplayer.id : (gamep.id || "")}
        coins={dataplayer.coins}
      />

      {/* Modal del Ranking Top 10 */}
      <LeaderboardModal
        isOpen={leaderboardOpen}
        onClose={() => setLeaderboardOpen(false)}
      />

      {/* Modal del Tutorial Animado (Flotación suave del Chivo) */}
      <PericonTutorialModal
        isOpen={tutorialOpen}
        onClose={() => setTutorialOpen(false)}
        animationStyle="float"
      />

      {/* Modal de Guía de Dinero, Recargas, Retiros y Juego Responsable */}
      <MoneyTutorialModal
        isOpen={moneyTutorialOpen}
        onClose={() => setMoneyTutorialOpen(false)}
      />

      {/* Modal de Opiniones, Sugerencias y Experiencias del Jugador */}
      <FeedbackModal
        isOpen={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        player={{
          id: dataplayer.id,
          name: dataplayer.name,
          email: dataplayer.email,
        }}
      />

      {/* Modal de Torneo Piloto con Llaves Orthogonales */}
      <TournamentBracketModal
        isOpen={tournamentOpen}
        onClose={() => {
          setTournamentOpen(false);
          setTournamentInitialFocus(null);
        }}
        initialTournamentId={tournamentInitialId}
        initialFocus={tournamentInitialFocus}
        currentUser={{
          id: dataplayer.id && !isNaN(Number(dataplayer.id)) ? Number(dataplayer.id) : 1,
          username: dataplayer.name || "Jugador",
          coins: dataplayer.coins
        }}
      />

      {/* Modal de Programa de Referidos (150/100 🪙) */}
      <ReferralModal
        isOpen={referralOpen}
        onClose={() => setReferralOpen(false)}
        currentUser={{
          id: dataplayer.id && !isNaN(Number(dataplayer.id)) ? Number(dataplayer.id) : 1,
          username: dataplayer.name || "Jugador",
          coins: dataplayer.coins
        }}
        onRewardApplied={() => {
          const apiUrl = process.env.NEXT_PUBLIC_API_URL || "https://pericon-api-production.up.railway.app";
          if (dataplayer.id) {
            fetch(`${apiUrl}/api/user/${dataplayer.id}/profile`)
              .then(res => res.ok ? res.json() : null)
              .then(data => {
                if (data && data.coins !== undefined) {
                  setDataplayer(prev => ({ ...prev, coins: data.coins }));
                  dispatch(setGamePlayer({ ...dataplayer, coins: data.coins }));
                }
              }).catch(() => {});
          }
        }}
      />

      {/* Modal de Racha Diaria (30-100 🪙) y Ruleta del Chivo */}
      <DailyStreakRouletteModal
        isOpen={dailyStreakOpen}
        onClose={() => setDailyStreakOpen(false)}
        currentUser={{
          id: dataplayer.id && !isNaN(Number(dataplayer.id)) ? Number(dataplayer.id) : 1,
          username: dataplayer.name || "Jugador",
          coins: dataplayer.coins,
          dailyStreak: (dataplayer as any).dailyStreak || 1
        }}
        onCoinsClaimed={(newBalance) => {
          setDataplayer(prev => ({ ...prev, coins: newBalance }));
          dispatch(setGamePlayer({ ...dataplayer, coins: newBalance }));
        }}
      />
    </div>
  )
}
