"use client";

import React, { useState } from "react";
import Image from "next/image";
import * as fonts from "@/components/fonts";
import { getPlayerLevelInfo } from "@/lib/levelHelper";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import { clearGamePlayer } from "@/store/slices/gameplayerSlice";
import { isApkEnvironment } from "@/lib/nativeBridge";

interface GameHeaderMenuProps {
  player: {
    id: string;
    name: string;
    email: string;
    coins: number;
    wins?: number;
    losses?: number;
    avatarUrl?: string;
  };
  onOpenProfile: () => void;
  onOpenWallet: () => void;
  onOpenTutorial: () => void;
  onOpenLeaderboard?: () => void;
  onOpenFeedback?: () => void;
}

export default function GameHeaderMenu({
  player,
  onOpenProfile,
  onOpenWallet,
  onOpenTutorial,
  onOpenLeaderboard,
  onOpenFeedback,
}: GameHeaderMenuProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const router = useRouter();
  const dispatch = useDispatch();

  const wins = player.wins ?? 0;
  const levelInfo = getPlayerLevelInfo(wins);
  const isGuardian = (player.name || "").trim().toLowerCase() === "guardian";

  const handleLogout = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("pericon_user");
    }
    dispatch(clearGamePlayer());
    router.push("/");
  };

  const handleOpenAdmin = () => {
    setMenuOpen(false);
    if (typeof window !== "undefined") {
      sessionStorage.removeItem("guardian_session_auth");
      sessionStorage.removeItem("guardian_admin_token");
    }
    router.push("/admin");
  };

  return (
    <header className="w-full max-w-[100vw] bg-black/80 backdrop-blur-md border-b border-amber-500/40 px-2.5 sm:px-4 py-1.5 sm:py-2 z-40 relative select-none">
      <div className="max-w-6xl mx-auto flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-1.5 gap-y-1.5 sm:gap-2">
        {/* 1. Brand / Logo & Inicio (Siempre arriba a la izquierda) */}
        <div className="order-1 sm:mr-auto flex items-center shrink-0">
          <button
            onClick={() => router.push("/")}
            className="flex items-center hover:opacity-90 active:scale-95 transition"
            title="Volver al Inicio"
          >
            <Image
              src="/brand.svg"
              width={80}
              height={25}
              alt="Pericón"
              priority
              className="h-5 sm:h-7 w-auto"
            />
          </button>
        </div>

        {/* 2. Tarjeta del Jugador (Centrada en fila 1 en móvil, junto al monedero en PC) */}
        <div className="order-2 flex-1 sm:flex-none flex justify-center min-w-0">
          <button
            onClick={onOpenProfile}
            title="Ver mi perfil y nivel"
            className="flex items-center gap-1.5 bg-[#2a1708]/90 hover:bg-[#3d220c] border border-amber-500/50 rounded-full py-1 px-2 sm:px-2.5 transition shadow-sm group active:scale-95 max-w-full min-w-0"
          >
            <div className="relative w-5 h-5 sm:w-7 sm:h-7 rounded-full border border-amber-400 overflow-hidden bg-black/40 flex items-center justify-center text-[10px] sm:text-xs font-black text-amber-300 shrink-0">
              <img
                src={player.avatarUrl && player.avatarUrl.length > 5 ? player.avatarUrl : "/avatar.png"}
                alt={player.name || "Jugador"}
                className="w-full h-full object-cover rounded-full"
              />
            </div>

            <div className="flex flex-col items-start text-left leading-tight min-w-0">
              <span className="text-[11px] sm:text-xs font-bold text-amber-100 group-hover:text-amber-300 transition max-w-[95px] sm:max-w-[120px] truncate">
                {player.name || "Jugador"}
              </span>
              <span className={`text-[8px] sm:text-[9px] font-black uppercase tracking-wider flex items-center gap-0.5 ${levelInfo.badgeTextColor}`}>
                <span>{levelInfo.badge}</span>
                <span className="hidden sm:inline">Nivel {levelInfo.level}</span>
                <span className="sm:hidden">Nv.{levelInfo.level}</span>
              </span>
            </div>
          </button>
        </div>

        {/* 3. Botón Llamativo de Recargar Monedas (Fila completa en móvil; integrado en fila única en PC) */}
        <button
          onClick={onOpenWallet}
          title="Recargar monedas y abrir monedero"
          aria-label="Recargar monedas"
          className="order-4 sm:order-3 basis-full sm:basis-auto w-full sm:w-auto relative overflow-hidden flex items-center justify-between sm:justify-start gap-2 sm:gap-2.5 bg-gradient-to-r from-[#2c1905] via-[#4f2e07] to-[#0f351e] hover:from-[#3d2308] hover:via-[#653b09] hover:to-[#164a2a] border-2 border-amber-400 hover:border-yellow-300 rounded-2xl sm:rounded-full py-1.5 px-3 sm:py-1.5 sm:px-3.5 transition-all duration-200 animate-recharge-glow group active:scale-[0.99] sm:active:scale-95 shrink-0"
        >
          {/* Destello diagonal animado */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-recharge-shimmer"
          />

          <div className="relative z-10 flex items-center gap-2 sm:gap-2.5">
            {/* Moneda 3D girando continuamente con halo dorado */}
            <div className="relative flex items-center justify-center shrink-0">
              <span
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-amber-400/40 blur-[4px] group-hover:bg-yellow-300/60 transition"
              />
              <div className="w-7 h-7 sm:w-8 sm:h-8 relative animate-coin-spin">
                <Image src="/coin.png" fill alt="Moneda" className="object-contain" />
              </div>
            </div>

            {/* Saldo de monedas */}
            <div className="flex items-baseline sm:flex-col sm:items-start gap-1.5 sm:gap-0 leading-none">
              <span className="text-sm font-black text-amber-100 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] tabular-nums">
                {player.coins.toLocaleString()}
              </span>
              <span className="text-[10px] sm:text-[8px] font-extrabold uppercase tracking-wider text-amber-300/90 sm:mt-0.5">
                Monedas
              </span>
            </div>
          </div>

          {/* Insignia CTA de Recargar */}
          <span className="relative z-10 flex items-center gap-1 bg-gradient-to-r from-emerald-400 via-green-400 to-lime-300 group-hover:from-emerald-300 group-hover:to-lime-200 text-slate-950 font-black text-[11px] sm:text-xs uppercase tracking-wide px-3 py-1 rounded-full shadow-[0_0_10px_rgba(52,211,153,0.7)] border border-emerald-100/80 group-hover:scale-105 transition-transform whitespace-nowrap">
            <span className="text-sm leading-none font-black">+</span>
            <span>Recargar</span>
          </span>
        </button>

        {/* 4. Controles de Acceso (Admin, Ranking y Menú 3 Puntos - Siempre visibles arriba a la derecha) */}
        <div className="order-3 sm:order-4 flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Botón directo de Administrador para Guardian (Círculo centrado en móvil, píldora completa en PC) */}
          {isGuardian && (
            <button
              onClick={handleOpenAdmin}
              title="Panel de Administrador (Guardian)"
              className="flex items-center justify-center gap-1 w-7 h-7 sm:w-auto sm:h-auto sm:py-1 sm:px-2.5 bg-gradient-to-r from-yellow-500/25 to-amber-500/25 hover:from-yellow-500/40 hover:to-amber-500/40 text-yellow-300 border border-yellow-400/60 rounded-full text-xs font-black transition shadow-sm active:scale-95 shrink-0"
            >
              <span className="leading-none flex items-center justify-center">🛡️</span>
              <span className="hidden sm:inline">Admin</span>
            </button>
          )}

          {/* Botón Ranking Top 10 (Visible en desktop/tablet) */}
          {onOpenLeaderboard && (
            <button
              onClick={onOpenLeaderboard}
              title="Top 10 Mejores Jugadores"
              className="hidden md:flex items-center gap-1.5 bg-yellow-500/20 hover:bg-yellow-500/30 text-yellow-300 border border-yellow-500/50 rounded-full py-1 px-2.5 text-xs font-bold transition shadow-sm"
            >
              <span>🏆</span>
              <span>Ranking</span>
            </button>
          )}

          {/* Botón de Menú de Tres Puntos (⋮) - SIEMPRE VISIBLE EN MÓVIL Y ESCRITORIO */}
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="relative flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-black/60 hover:bg-black/90 border border-amber-500/60 hover:border-amber-400 text-amber-300 active:scale-95 transition shadow shrink-0"
            title="Opciones y Menú del juego"
            aria-label="Menú de tres puntos"
          >
            <span className="text-base sm:text-lg font-black leading-none">⋮</span>
            {isGuardian && (
              <span
                className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-amber-400 rounded-full border border-black animate-pulse"
                title="Acceso Administrador"
              />
            )}
          </button>
        </div>
      </div>

      {/* Menú Desplegable / Dropdown con Fondo Clickeable */}
      {menuOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/20"
            onClick={() => setMenuOpen(false)}
          />
          <div className="absolute top-full right-2 sm:right-4 mt-1.5 w-60 bg-[#1a0f05] border-2 border-amber-500/70 rounded-2xl shadow-2xl p-2.5 z-50 flex flex-col gap-1 text-white animate-in fade-in slide-in-from-top-2 duration-200">
            <div className="p-2 border-b border-amber-500/20 mb-1 flex items-center justify-between">
              <div>
                <span className="text-[10px] text-amber-300/80 font-bold uppercase tracking-wider block">
                  Menú del Juego
                </span>
                <span className="text-xs font-bold text-amber-100 truncate block">
                  {player.name || "Jugador"}
                </span>
              </div>
              <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full border border-amber-500/40 bg-black/40 ${levelInfo.badgeTextColor}`}>
                {levelInfo.badge} Nv.{levelInfo.level}
              </span>
            </div>

            {/* Acceso Directo de Administrador - EXCLUSIVO PARA GUARDIAN */}
            {isGuardian && (
              <button
                onClick={handleOpenAdmin}
                className="w-full text-left px-3 py-2 text-xs rounded-xl bg-gradient-to-r from-amber-500/30 via-yellow-500/20 to-amber-500/30 hover:from-amber-500/45 hover:to-yellow-500/35 text-yellow-300 border border-yellow-400/80 flex items-center justify-between font-black transition shadow-md active:scale-95"
              >
                <div className="flex items-center gap-2">
                  <span className="text-sm">👑</span>
                  <span>Panel de Administrador</span>
                </div>
                <span className="text-[9px] bg-yellow-400 text-black px-1.5 py-0.5 rounded font-black uppercase">
                  Acceder
                </span>
              </button>
            )}

            <button
              onClick={() => {
                setMenuOpen(false);
                onOpenProfile();
              }}
              className="w-full text-left px-3 py-2 text-xs rounded-xl hover:bg-amber-500/20 text-amber-200 flex items-center gap-2 font-medium transition"
            >
              <span>👤</span>
              <span>Mi Perfil y Estadísticas</span>
            </button>

            <button
              onClick={() => {
                setMenuOpen(false);
                onOpenWallet();
              }}
              className="w-full text-left px-3 py-2 text-xs rounded-xl hover:bg-amber-500/20 text-amber-200 flex items-center gap-2 font-medium transition"
            >
              <span>🪙</span>
              <span>Monedero y Recargas</span>
            </button>

            {onOpenLeaderboard && (
              <button
                onClick={() => {
                  setMenuOpen(false);
                  onOpenLeaderboard();
                }}
                className="w-full text-left px-3 py-2 text-xs rounded-xl hover:bg-yellow-500/20 text-yellow-300 flex items-center gap-2 font-bold transition"
              >
                <span>🏆</span>
                <span>Ranking Top 10 Jugadores</span>
              </button>
            )}

            <button
              onClick={() => {
                setMenuOpen(false);
                onOpenTutorial();
              }}
              className="w-full text-left px-3 py-2 text-xs rounded-xl hover:bg-amber-500/20 text-amber-200 flex items-center gap-2 font-medium transition"
            >
              <span>🐐</span>
              <span>Tutorial de Reglas (La Cabrita)</span>
            </button>

            {onOpenFeedback && (
              <button
                onClick={() => {
                  setMenuOpen(false);
                  onOpenFeedback();
                }}
                className="w-full text-left px-3 py-2 text-xs rounded-xl bg-amber-500/15 hover:bg-amber-500/30 text-amber-300 flex items-center gap-2 font-bold transition border border-amber-500/30"
              >
                <span>⭐</span>
                <span>¿Qué tal el juego? / Tu Opinión</span>
              </button>
            )}

            <div className="border-t border-amber-500/20 my-1"></div>

            {!isApkEnvironment() && (
              <a
                href="/el-pericon.apk"
                download="el-pericon.apk"
                onClick={() => setMenuOpen(false)}
                className="w-full text-left px-3 py-2 text-xs rounded-xl bg-emerald-950/70 hover:bg-emerald-900/90 text-emerald-300 flex items-center justify-between font-bold transition border border-emerald-500/40 my-0.5"
              >
                <div className="flex items-center gap-2">
                  <span>🤖</span>
                  <span>Descargar App (.APK)</span>
                </div>
                <span className="text-[9px] bg-emerald-500 text-slate-950 font-black px-1.5 py-0.5 rounded-full">
                  3 MB
                </span>
              </a>
            )}

            <button
              onClick={() => {
                setMenuOpen(false);
                handleLogout();
              }}
              className="w-full text-left px-3 py-2 text-xs rounded-xl hover:bg-rose-950/60 text-rose-300 flex items-center gap-2 font-medium transition"
            >
              <span>🚪</span>
              <span>Cerrar Sesión</span>
            </button>
          </div>
        </>
      )}
    </header>
  );
}
