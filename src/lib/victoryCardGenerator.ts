// Generador nativo en Canvas de tarjeta vertical PNG (1080x1350) para compartir Victoria y Derrota.
// Replica fielmente el diseño oficial de El Pericón (cartas reales, marcador, saldo/premio y link).
// Cero dependencias externas, 100% compatible con Web Share API (móvil) y descarga directa (PC).

export interface VictoryCardParams {
  winnerName: string;
  loserName: string;
  winnerStones: number;
  loserStones: number;
  netEarnings: number;
  stakeCoins?: number;
  totalPot?: number;
  newBalance?: number;
  isDefeat?: boolean;
  isRunnerUp?: boolean;
  isSemiFinalLoss?: boolean;
  isChampion?: boolean;
  isSemiFinalWin?: boolean;
  isFriendlyRoom?: boolean;
  is2v2?: boolean;
  tournamentName?: string;
  inviteUrl?: string;
}

const loadImage = (src: string): Promise<HTMLImageElement | null> =>
  new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(null);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

const roundRectPath = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
};

export async function generateVictoryCardFile(params: VictoryCardParams): Promise<File | null> {
  if (typeof document === "undefined") return null;

  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const {
    winnerName,
    loserName,
    winnerStones,
    loserStones,
    netEarnings,
    stakeCoins = 0,
    totalPot = 0,
    newBalance,
    isDefeat = false,
    isRunnerUp = false,
    isSemiFinalLoss = false,
    isChampion = false,
    isSemiFinalWin = false,
    isFriendlyRoom = false,
    is2v2 = false,
    tournamentName,
    inviteUrl = "https://pericon.lat",
  } = params;

  const displayWinner = winnerName && winnerName !== "nulo" ? winnerName : "Rival";
  const displayLoser = loserName && loserName !== "nulo" ? loserName : "Tú";
  const resolvedPot = totalPot > 0 ? totalPot : stakeCoins > 0 ? stakeCoins * (is2v2 ? 4 : 2) : 0;

  // 1. Fondo degradado exacto (rojo/carmesí para Derrota, dorado/esmeralda para Victoria)
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  if (isDefeat) {
    bg.addColorStop(0, "#2a0e0a");
    bg.addColorStop(0.5, "#1a0806");
    bg.addColorStop(1, "#0c0403");
  } else if (isChampion) {
    bg.addColorStop(0, "#30230a");
    bg.addColorStop(0.5, "#1a1306");
    bg.addColorStop(1, "#080602");
  } else {
    bg.addColorStop(0, "#1b2e21");
    bg.addColorStop(0.5, "#0e1a12");
    bg.addColorStop(1, "#070d09");
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Resplandor radial superior
  const glow = ctx.createRadialGradient(W / 2, 210, 30, W / 2, 210, 420);
  glow.addColorStop(
    0,
    isDefeat
      ? "rgba(225, 29, 72, 0.28)"
      : isChampion
      ? "rgba(250, 204, 21, 0.36)"
      : "rgba(245, 158, 11, 0.25)"
  );
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, 720);

  // Marco exterior redondeado
  ctx.strokeStyle = isDefeat ? "rgba(239, 68, 68, 0.8)" : isChampion ? "#facc15" : "rgba(245, 158, 11, 0.8)";
  ctx.lineWidth = 7;
  roundRectPath(ctx, 42, 34, W - 84, H - 68, 48);
  ctx.stroke();

  // 2. Ícono superior + Título + Subtítulo
  const iconBoxGrad = ctx.createLinearGradient(W / 2 - 58, 86, W / 2 + 58, 202);
  if (isDefeat) {
    iconBoxGrad.addColorStop(0, "#e11d48");
    iconBoxGrad.addColorStop(1, "#9f1239");
  } else {
    iconBoxGrad.addColorStop(0, "#facc15");
    iconBoxGrad.addColorStop(1, "#d97706");
  }
  ctx.fillStyle = iconBoxGrad;
  roundRectPath(ctx, W / 2 - 58, 86, 116, 116, 30);
  ctx.fill();
  ctx.strokeStyle = isDefeat ? "#fda4af" : "#fef08a";
  ctx.lineWidth = 4;
  roundRectPath(ctx, W / 2 - 58, 86, 116, 116, 30);
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = isDefeat ? "#ffffff" : "#1c1304";
  ctx.font = "900 58px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(isDefeat ? (isRunnerUp ? "🥈" : "💔") : isChampion ? "👑" : "🏆", W / 2, 163);

  const mainTitle = isDefeat
    ? isRunnerUp
      ? "¡SUBCAMPEÓN DEL TORNEO!"
      : isSemiFinalLoss
      ? "ELIMINADO EN SEMIFINALES"
      : "PARTIDA FINALIZADA"
    : isChampion
    ? "¡CAMPEÓN DEL TORNEO!"
    : isSemiFinalWin
    ? "¡FINALISTA DEL TORNEO!"
    : "¡VICTORIA ÉPICA!";

  ctx.fillStyle = isDefeat ? "#fda4af" : isChampion ? "#fde047" : "#fcd34d";
  ctx.font = "900 54px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(mainTitle, W / 2, 266);

  const subTitle = isDefeat
    ? isRunnerUp
      ? `@${displayWinner} ganó la Gran Final de ${tournamentName || "el Torneo"}`
      : `💔 @${displayWinner} se llevó la victoria esta vez`
    : isChampion
    ? `👑 Venciste a @${displayLoser} en la Gran Final`
    : `🏆 Venciste a @${displayLoser} en la mesa de El Pericón`;

  ctx.fillStyle = isDefeat ? "#fca5a5" : "#fef3c7";
  ctx.font = "700 28px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(subTitle, W / 2, 314);

  // 3. Abanico de Cartas Reales del Juego (4 de Basto, El Perico 11♣, 5 de Oro)
  const [cLeft, cMid, cRight] = await Promise.all([
    loadImage("/cards/4_clubs.png"),
    loadImage("/cards/11_clubs.png"),
    loadImage("/cards/5_gold.png"),
  ]);

  const drawCard = (img: HTMLImageElement | null, cx: number, cy: number, cw: number, angleDeg: number, highlight = false) => {
    if (!img) return;
    const ch = cw * (img.height / img.width);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((angleDeg * Math.PI) / 180);
    ctx.shadowColor = highlight ? "rgba(244,63,94,0.55)" : "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
    ctx.fillStyle = highlight ? "#fb7185" : "rgba(255,255,255,0.85)";
    roundRectPath(ctx, -cw / 2 - 5, -ch / 2 - 5, cw + 10, ch + 10, 18);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.drawImage(img, -cw / 2, -ch / 2, cw, ch);
    if (highlight) {
      ctx.fillStyle = "#dc2626";
      roundRectPath(ctx, cw / 2 - 36, -ch / 2 + 6, 30, 30, 8);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 20px system-ui, sans-serif";
      ctx.fillText("★", cw / 2 - 21, -ch / 2 + 28);
    }
    ctx.restore();
  };

  drawCard(cLeft, W / 2 - 148, 492, 148, -12);
  drawCard(cRight, W / 2 + 148, 492, 148, 12);
  drawCard(cMid, W / 2, 474, 174, 0, true);

  // Etiquetas oficiales bajo el abanico
  ctx.font = "900 21px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillStyle = "#94a3b8";
  ctx.fillText("4 DE BASTO", W / 2 - 215, 648);
  ctx.fillStyle = "#fda4af";
  ctx.fillText("EL PERICO (11♣)", W / 2, 648);
  ctx.fillStyle = "#94a3b8";
  ctx.fillText("5 DE ORO", W / 2 + 215, 648);

  // 4. Panel RESULTADO DEL DUELO (1 VS 1) / (2 VS 2)
  ctx.fillStyle = "rgba(0, 0, 0, 0.56)";
  ctx.strokeStyle = isDefeat ? "rgba(239, 68, 68, 0.35)" : "rgba(245, 158, 11, 0.38)";
  ctx.lineWidth = 3;
  roundRectPath(ctx, 88, 684, W - 176, 266, 28);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#e2e8f0";
  ctx.font = "900 22px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(`⚔️  RESULTADO DEL DUELO (${is2v2 ? "2 VS 2" : "1 VS 1"})`, W / 2, 728);

  // Tarjeta izquierda: GANADOR
  ctx.fillStyle = "rgba(6, 78, 59, 0.35)";
  ctx.strokeStyle = "rgba(52, 211, 153, 0.65)";
  ctx.lineWidth = 3;
  roundRectPath(ctx, 116, 750, 360, 174, 22);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#fde047";
  ctx.font = "900 32px system-ui, sans-serif";
  ctx.fillText("👑", 296, 792);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 30px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(displayWinner.slice(0, 16), 296, 830);
  ctx.fillStyle = "#10b981";
  roundRectPath(ctx, 206, 844, 180, 34, 10);
  ctx.fill();
  ctx.fillStyle = "#052e16";
  ctx.font = "900 18px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText("¡VICTORIA!", 296, 867);
  ctx.fillStyle = "#fde047";
  ctx.font = "800 24px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(`${winnerStones} Piedras`, 296, 908);

  // Centro VS
  ctx.fillStyle = isDefeat ? "#fb7185" : "#fbbf24";
  ctx.font = "900 34px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText("VS", W / 2, 850);

  // Tarjeta derecha: DERROTADO
  ctx.fillStyle = "rgba(127, 29, 29, 0.3)";
  ctx.strokeStyle = "rgba(244, 63, 94, 0.55)";
  ctx.lineWidth = 3;
  roundRectPath(ctx, W - 476, 750, 360, 174, 22);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#e2e8f0";
  ctx.font = "900 30px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(displayLoser.slice(0, 16), W - 296, 822);
  ctx.fillStyle = "#9f1239";
  roundRectPath(ctx, W - 386, 840, 180, 34, 10);
  ctx.fill();
  ctx.fillStyle = "#ffe4e6";
  ctx.font = "900 18px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText("DERROTADO", W - 296, 863);
  ctx.fillStyle = "#cbd5e1";
  ctx.font = "800 24px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(`${loserStones} Piedras`, W - 296, 908);

  // 5. Panel financiero idéntico al modal
  ctx.fillStyle = "rgba(0, 0, 0, 0.54)";
  ctx.strokeStyle = isDefeat ? "rgba(239, 68, 68, 0.3)" : "rgba(52, 211, 153, 0.35)";
  ctx.lineWidth = 3;
  roundRectPath(ctx, 88, 978, W - 176, 174, 26);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.font = "700 26px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillStyle = "#e2e8f0";
  if (isDefeat) {
    ctx.fillText(isFriendlyRoom ? "Sala privada:" : "Monedas descontadas:", 124, 1028);
    ctx.textAlign = "right";
    ctx.fillStyle = "#fb7185";
    ctx.font = "900 28px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText(isFriendlyRoom ? "Amistosa" : `-${Number(stakeCoins || 0).toLocaleString("es-VE")} monedas`, W - 124, 1028);

    ctx.textAlign = "left";
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "700 26px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText("Pozo total disputado:", 124, 1068);
    ctx.textAlign = "right";
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 26px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText(`${Number(resolvedPot).toLocaleString("es-VE")} monedas`, W - 124, 1068);

    ctx.textAlign = "left";
    ctx.fillStyle = "#fde68a";
    ctx.font = "900 28px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText(typeof newBalance === "number" ? "Tu saldo actual:" : "¡Pide tu revancha hoy!", 124, 1120);
    ctx.textAlign = "right";
    ctx.fillStyle = "#fde047";
    ctx.font = "900 32px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText(
      typeof newBalance === "number" ? `${Number(newBalance).toLocaleString("es-VE")} Monedas` : "PERICON.LAT",
      W - 124,
      1120
    );
  } else {
    ctx.fillText("Pozo total disputado:", 124, 1028);
    ctx.textAlign = "right";
    ctx.fillStyle = "#fde68a";
    ctx.font = "900 28px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText(`${Number(resolvedPot).toLocaleString("es-VE")} monedas`, W - 124, 1028);

    ctx.textAlign = "left";
    ctx.fillStyle = "#a7f3d0";
    ctx.font = "900 30px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText(isSemiFinalWin ? "Premio en la Final:" : "Premio neto acreditado:", 124, 1098);
    ctx.textAlign = "right";
    ctx.fillStyle = "#4ade80";
    ctx.font = "900 36px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText(`+${Number(netEarnings || 0).toLocaleString("es-VE")} Monedas`, W - 124, 1098);
  }

  // 6. Pie de invitación con link
  ctx.textAlign = "center";
  ctx.fillStyle = isDefeat ? "#fda4af" : "#fbbf24";
  ctx.font = "900 28px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(
    isDefeat ? "⚔️  ¡ACEPTA LA REVANCHA EN PERICON.LAT!" : "🔥  ¿TE ATREVES A DESAFIARME? ENTRA A",
    W / 2,
    1214
  );
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 42px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(inviteUrl.replace(/^https?:\/\//, "").toUpperCase(), W / 2, 1272);

  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) return resolve(null);
        resolve(
          new File([blob], `${isDefeat ? "derrota" : "victoria"}_pericon_${Date.now()}.png`, {
            type: "image/png",
          })
        );
      },
      "image/png",
      0.95
    );
  });
}
