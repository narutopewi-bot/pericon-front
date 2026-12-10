"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as fonts from "@/components/fonts";
import { Button } from "@/components/ui/button";
import { useAppDispatch, useAppSelector, RootState } from "@/store/store";
import { setGamePlayer, clearGamePlayer } from "@/store/slices/gameplayerSlice";
import LiveTicker from "@/components/live-ticker";

export default function Home() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const player = useAppSelector((state: RootState) => state.gameplayer);
  const [mounted, setMounted] = React.useState(false);
  const [promoParam, setPromoParam] = React.useState<string>("");
  const [partnerBadge, setPartnerBadge] = React.useState<{
    businessName: string;
    bonusCoinsReward: number;
  } | null>(null);

  React.useEffect(() => {
    setMounted(true);
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const p = params.get("promo") || params.get("codigo") || params.get("ref");
      const pending =
        sessionStorage.getItem("pericon_pending_ref_code") ||
        localStorage.getItem("pericon_pending_ref_code");
      const clean = (p || pending || "").trim().toUpperCase();

      if (clean) {
        setPromoParam(clean);
        sessionStorage.setItem("pericon_pending_ref_code", clean);
        localStorage.setItem("pericon_pending_ref_code", clean);

        const apiUrl = process.env.NEXT_PUBLIC_API_URL || "https://pericon-api-production.up.railway.app";
        fetch(`${apiUrl}/api/feed/affiliate-badge/${encodeURIComponent(clean)}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((info) => {
            if (info?.businessName) {
              setPartnerBadge({
                businessName: info.businessName,
                bonusCoinsReward: Number(info.bonusCoinsReward ?? 100),
              });
            }
          })
          .catch(() => {});
      }

      const stored = localStorage.getItem("pericon_user");
      if (stored) {
        try {
          const u = JSON.parse(stored);
          if (u && u.username) {
            dispatch(
              setGamePlayer({
                id: u.id?.toString() || "1",
                name: u.username,
                email: u.email || "",
                coins: u.coins ?? 1000,
                active: true,
              })
            );
          }
        } catch (e) {
          console.error(e);
        }
      }
    }
  }, [dispatch]);

  const isLoggedIn = mounted && !!player.name && player.name !== "nulo" && player.name !== "";

  const handleLogout = () => {
    dispatch(clearGamePlayer());
    if (typeof window !== "undefined") {
      localStorage.removeItem("pericon_user");
    }
  };

  return (
    <div className="relative w-full max-w-full min-h-screen flex flex-col overflow-x-hidden">
      <LiveTicker />
      <div className="absolute inset-0 bg-diablo mix-blend-soft-light opacity-20 pointer-events-none z-0"></div>

      <div className="flex-1 flex flex-col items-center justify-center py-4 px-3 relative z-10 w-full max-w-full overflow-x-hidden">
        <Image
          src="/goat.svg"
          width={230}
          height={230}
          alt="Mascota oficial de El Pericón - Chivo de Carora"
          className="w-[180px] h-[180px] sm:w-[200px] sm:h-[200px] xl:w-[280px] xl:h-[220px]"
          priority
        />
        <h1 className="sr-only">El Pericón - Juego de Cartas Venezolano Tradicional en Vivo</h1>
        <Image
          src="/brand.svg"
          alt="El Pericón - Juego de Naipes"
          width={130}
          height={130}
          className="w-[190px] sm:w-[220px] xl:w-[260px] h-auto"
          priority
        />

        <div className="pt-2 flex flex-col items-center gap-1 w-full max-w-[300px] sm:max-w-xs px-2 text-center select-none">
          <span className="text-[10px] sm:text-xs font-black tracking-widest text-amber-300 uppercase bg-black/60 border border-amber-500/40 px-3 py-0.5 rounded-full shadow backdrop-blur-sm">
            🌵 Carora • Estado Lara
          </span>
          <h2 className={`${fonts.angkor.className} text-white font-bowly text-[13px] sm:text-[16px] leading-[18px] sm:leading-[22px] w-full text-center drop-shadow-md`}>
            ¡El legendario juego de naipes de la tierra del chivo y el cocuy!
          </h2>
        </div>

        {/* User Session Info / Action Buttons con Alta Presencia */}
        <div className="mt-4 flex flex-col items-center gap-3 w-full max-w-[340px] bg-black/75 backdrop-blur-md border-2 border-amber-500/40 rounded-3xl p-4 sm:p-5 shadow-2xl shadow-black/80">
          {promoParam && (
            <div className="w-full p-2.5 bg-gradient-to-r from-amber-500/25 via-yellow-500/20 to-amber-500/25 border border-amber-400 rounded-2xl text-center shadow-lg">
              <p className="text-[10px] text-amber-300 font-black uppercase tracking-wider flex items-center justify-center gap-1 flex-wrap">
                <span>🎁</span>
                <span>{partnerBadge ? `INVITADO POR ${partnerBadge.businessName}` : `CUPÓN DE FLYER: ${promoParam}`}</span>
                {partnerBadge && (
                  <span className="bg-amber-400 text-neutral-950 font-black text-[9px] px-1.5 py-0.5 rounded uppercase">
                    {promoParam}
                  </span>
                )}
              </p>
              <p className="text-[11px] text-amber-100 font-bold mt-0.5">
                {partnerBadge
                  ? `¡Recibe ${300 + Math.max(0, partnerBadge.bonusCoinsReward)} monedas de regalo al crear tu cuenta!`
                  : "¡Recibe +100 monedas extra de regalo al entrar!"}
              </p>
            </div>
          )}
          {isLoggedIn ? (
            <>
              <div className="bg-[#18131e]/90 border border-amber-500/50 rounded-2xl px-4 py-2.5 text-center text-white w-full shadow-inner">
                <p className="text-[10px] sm:text-xs text-amber-300 font-bold uppercase tracking-wider flex items-center justify-center gap-1">
                  <span>🤠</span>
                  <span>Sesión iniciada</span>
                </p>
                <p className={`${fonts.bowlbyOneSC.className} text-xl text-white font-black tracking-wide mt-0.5`}>{player.name}</p>
                <p className="text-xs text-amber-300 font-extrabold mt-0.5">🪙 {player.coins.toLocaleString()} monedas</p>
              </div>

              <Button
                type="button"
                onClick={() => router.push(promoParam ? `/desk?promo=${encodeURIComponent(promoParam)}` : "/desk")}
                className={`${fonts.bowlbyOneSC.className} z-30 w-full bg-gradient-to-r from-amber-400 via-amber-500 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 py-3.5 text-slate-950 font-black shadow-xl shadow-amber-500/30 rounded-2xl text-base border-2 border-yellow-100 hover:scale-[1.02] active:scale-95 transition-all`}>
                <span className="flex items-center justify-center gap-2">
                  <span>JUGAR AHORA</span>
                  <span>➜</span>
                </span>
              </Button>

              <a
                href="/el-pericon.apk"
                download="el-pericon.apk"
                className="w-full flex items-center justify-between px-3.5 py-2 bg-emerald-950/70 hover:bg-emerald-900/80 border border-emerald-400/60 rounded-xl text-emerald-200 shadow hover:scale-[1.01] active:scale-95 transition-all group cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <span className="text-sm">🤖</span>
                  <span className="text-xs font-bold text-white">Instalar App Oficial Android (.APK)</span>
                </div>
                <span className="text-[10px] bg-emerald-500 text-slate-950 font-black px-2 py-0.5 rounded-full">
                  ⬇️ 3 MB
                </span>
              </a>

              <button
                onClick={handleLogout}
                className="text-xs text-amber-300/80 hover:text-white underline cursor-pointer transition">
                Cerrar sesión
              </button>

              {player.name?.toLowerCase() === "guardian" && (
                <button
                  onClick={() => {
                    if (typeof window !== "undefined") {
                      sessionStorage.removeItem("guardian_session_auth");
                      sessionStorage.removeItem("guardian_admin_token");
                    }
                    router.push("/admin");
                  }}
                  className="text-xs text-yellow-300 font-bold hover:text-yellow-200 cursor-pointer flex items-center justify-center gap-1.5 bg-yellow-500/15 hover:bg-yellow-500/25 px-3 py-1.5 rounded-full border border-yellow-500/40 transition active:scale-95 shadow-sm mt-1">
                  <span>👑</span>
                  <span>Panel de Administrador</span>
                </button>
              )}
            </>
          ) : (
            <>
              {/* Botón Manotazo de Prueba (Modo Demo de 1 mano sin registro) */}
              <Button
                type="button"
                onClick={() => router.push(promoParam ? `/demo?promo=${encodeURIComponent(promoParam)}&play=1` : "/demo")}
                className="z-30 w-full h-auto py-2.5 px-3 bg-gradient-to-r from-emerald-500 via-green-600 to-emerald-500 hover:from-emerald-400 hover:to-green-500 text-white font-black shadow-xl shadow-emerald-950/60 rounded-2xl border-2 border-emerald-300 hover:scale-[1.02] active:scale-95 transition-all flex flex-col items-center justify-center gap-1 whitespace-normal">
                <div className="flex items-center gap-1.5">
                  <span className="text-base">🃏</span>
                  <span className={`${fonts.bowlbyOneSC.className} text-xs sm:text-sm tracking-wide text-white drop-shadow`}>
                    PROBAR 1 MANO GRATIS
                  </span>
                </div>
                <span className="bg-black/60 text-emerald-200 text-[9px] font-sans font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                  ⚡ MODO DEMO • SIN REGISTRO
                </span>
              </Button>

              {/* Botón Principal Iniciar Sesión: Negro & Oro */}
              <Button
                type="button"
                onClick={() => router.push(promoParam ? `/iniciar-sesion?promo=${encodeURIComponent(promoParam)}` : "/iniciar-sesion")}
                className={`${fonts.bowlbyOneSC.className} z-30 w-full bg-black/90 hover:bg-black py-3 text-amber-400 hover:text-amber-300 font-black shadow-2xl shadow-black/90 rounded-2xl text-sm border-2 border-amber-400 tracking-wider hover:scale-[1.02] active:scale-95 transition-all`}>
                INICIAR SESIÓN
              </Button>

              {/* Botón Crear Cuenta Nueva: Negro & Plata */}
              <Button
                type="button"
                onClick={() => router.push(promoParam ? `/registro?promo=${encodeURIComponent(promoParam)}` : "/registro")}
                className="w-full bg-black/85 hover:bg-black border-2 border-slate-300 hover:border-white text-white py-2.5 rounded-2xl text-xs font-extrabold shadow-xl shadow-black/90 tracking-wide hover:scale-[1.02] active:scale-95 transition-all">
                Crear Cuenta Nueva
              </Button>

              {/* Botón Descargar App Oficial para Android */}
              <a
                href="/el-pericon.apk"
                download="el-pericon.apk"
                className="w-full flex items-center justify-between px-3.5 py-2.5 bg-gradient-to-r from-emerald-950/80 via-emerald-900/60 to-emerald-950/80 hover:from-emerald-900/90 hover:to-emerald-800/80 border-2 border-emerald-400/70 hover:border-emerald-300 rounded-2xl text-emerald-200 shadow-xl shadow-emerald-950/50 hover:scale-[1.02] active:scale-95 transition-all group cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-base shadow shrink-0 group-hover:scale-110 transition">
                    🤖
                  </div>
                  <div className="text-left">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-black text-white tracking-wide">
                        Descargar App Oficial
                      </span>
                      <span className="bg-emerald-500 text-slate-950 text-[8.5px] font-black px-1.5 py-0.2 rounded-full uppercase">
                        APK 3.0 MB
                      </span>
                    </div>
                    <p className="text-[10px] text-emerald-300/80 font-medium leading-tight">
                      Android • Notificaciones y sonido nativo
                    </p>
                  </div>
                </div>
                <span className="text-sm text-emerald-400 group-hover:translate-y-0.5 transition font-black">
                  ⬇️
                </span>
              </a>


            </>
          )}
        </div>

        <div className="w-full max-w-xs mt-6 flex flex-col items-center">
          <p className={`${fonts.angkor.className} text-white text-center text-[16px] sm:text-[18px]`}>
            Redes sociales
          </p>

          <div className="flex justify-center items-center gap-4 sm:gap-6 mt-3">
            <a
              href="https://www.instagram.com/pericon.lat"
              target="_blank"
              rel="noopener noreferrer"
              className="cursor-pointer z-10 flex flex-col items-center group transition-transform hover:scale-110 active:scale-95"
              title="Síguenos en Instagram @pericon.lat (Gana 300 monedas)">
              <Image width={36} height={36} src="/instagram.svg" alt="Instagram @pericon.lat" className="drop-shadow-[0_2px_10px_rgba(225,48,108,0.5)] cursor-pointer" />
              <span className="text-[10px] text-amber-300 font-bold mt-1 group-hover:text-yellow-200">@pericon.lat</span>
            </a>

            <button
              type="button"
              onClick={() => alert("¡Facebook estará disponible muy pronto! Por ahora síguenos en Instagram oficial: @pericon.lat")}
              className="cursor-pointer z-10 flex flex-col items-center opacity-80 hover:opacity-100 transition-transform hover:scale-110 active:scale-95"
              title="Facebook oficial (Próximamente)">
              <Image width={36} height={36} src="/facebook.svg" alt="Facebook" className="cursor-pointer" />
              <span className="text-[9px] text-white/50 font-semibold mt-1">Pronto</span>
            </button>

            <button
              type="button"
              onClick={() => alert("¡Comunidad de Telegram próximamente! Por ahora síguenos en Instagram oficial: @pericon.lat")}
              className="cursor-pointer z-10 flex flex-col items-center opacity-80 hover:opacity-100 transition-transform hover:scale-110 active:scale-95"
              title="Telegram oficial (Próximamente)">
              <Image width={36} height={36} src="/telegram.svg" alt="Telegram" className="cursor-pointer" />
              <span className="text-[9px] text-white/50 font-semibold mt-1">Pronto</span>
            </button>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-[11px] text-amber-300/70 font-semibold text-center">
            <Link href="/tutorial-preview" className="hover:text-amber-200 underline transition-colors">
              ¿Cómo jugar El Pericón?
            </Link>
            <span>•</span>
            <Link href="/terminos" className="hover:text-amber-200 underline transition-colors">
              Términos y Condiciones
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
