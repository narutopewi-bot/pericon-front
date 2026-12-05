import QRCode from "qrcode";

export async function generateQrDataUrl(url: string, width = 360): Promise<string> {
  return QRCode.toDataURL(url, {
    width,
    margin: 2,
    errorCorrectionLevel: "H",
    color: {
      dark: "#111827",
      light: "#ffffff",
    },
  });
}

export async function downloadQrOnlyPng(url: string, code: string): Promise<void> {
  const dataUrl = await generateQrDataUrl(url, 2000);
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = `QR_${code}_pericon_HD.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export interface TableCardOptions {
  businessName: string;
  code: string;
  bonusCoinsReward: number;
  registerUrl: string;
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRotatedAsset(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  targetWidth: number,
  centerX: number,
  centerY: number,
  angleDeg: number,
  shadowAlpha = 0.45
): void {
  if (!img || !img.width || !img.height) return;
  const targetHeight = (img.height / img.width) * targetWidth;
  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.rotate((angleDeg * Math.PI) / 180);
  ctx.shadowColor = `rgba(0, 0, 0, ${shadowAlpha})`;
  ctx.shadowBlur = 16;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 8;
  ctx.drawImage(img, -targetWidth / 2, -targetHeight / 2, targetWidth, targetHeight);
  ctx.restore();
}

function drawFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  weight: number | string,
  maxFontSize: number,
  family = "sans-serif"
): void {
  let fontSize = maxFontSize;
  while (fontSize > 14) {
    ctx.font = `${weight} ${fontSize}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    fontSize -= 1;
  }
  ctx.fillText(text, x, y, maxWidth);
}

function triggerCanvasPngDownload(canvas: HTMLCanvasElement, filename: string): Promise<void> {
  return new Promise((resolve) => {
    if (typeof canvas.toBlob === "function") {
      canvas.toBlob(
        (blob) => {
          if (blob) {
            const blobUrl = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = blobUrl;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(blobUrl), 4000);
            resolve();
            return;
          }
          const pngUrl = canvas.toDataURL("image/png");
          const a = document.createElement("a");
          a.href = pngUrl;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          resolve();
        },
        "image/png",
        1.0
      );
      return;
    }

    const pngUrl = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = pngUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    resolve();
  });
}

/**
 * Generates an Ultra-HD printable PNG table card (3200x4400 px, 300 DPI print-ready)
 * with official Pericón goat logo, emerald casino styling, fanned Spanish cards, 3D gold coins and QR code.
 */
export async function downloadRestaurantTableCardPng(opts: TableCardOptions): Promise<void> {
  if (typeof window === "undefined") return;

  const LOGICAL_W = 800;
  const LOGICAL_H = 1100;
  const PRINT_SCALE = 4; // 3200 x 4400 px Ultra HD (listo para impresión en gran formato / 300 DPI)

  const canvas = document.createElement("canvas");
  canvas.width = LOGICAL_W * PRINT_SCALE;
  canvas.height = LOGICAL_H * PRINT_SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.scale(PRINT_SCALE, PRINT_SCALE);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  // 1. Preload official branding assets in parallel (graceful fallback if unavailable)
  const [goatLogoImg, cardSwords, cardCups, cardGoldAce, cardGoldKnight, coinsStack, coinSingle] =
    await Promise.all([
      loadImageSafe("/goat_extracted.png"),
      loadImageSafe("/cards/1_swords.png"),
      loadImageSafe("/cards/10_cups.png"),
      loadImageSafe("/cards/1_gold.png"),
      loadImageSafe("/cards/11_gold.png"),
      loadImageSafe("/mcoins.png"),
      loadImageSafe("/coins.png"),
    ]);

  // 2. Emerald casino vertical + radial glow background
  const baseGrad = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
  baseGrad.addColorStop(0, "#043f30");
  baseGrad.addColorStop(0.45, "#065f46");
  baseGrad.addColorStop(1, "#022c22");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  const cx = LOGICAL_W / 2;
  const cy = LOGICAL_H * 0.46;
  const radGlow = ctx.createRadialGradient(cx, cy, 30, cx, cy, 520);
  radGlow.addColorStop(0, "rgba(16, 185, 129, 0.35)");
  radGlow.addColorStop(0.55, "rgba(6, 95, 70, 0.12)");
  radGlow.addColorStop(1, "rgba(2, 44, 34, 0)");
  ctx.fillStyle = radGlow;
  ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  // 3. Subtle golden sunburst rays behind QR
  ctx.save();
  ctx.fillStyle = "rgba(250, 204, 21, 0.055)";
  for (let i = 0; i < 18; i++) {
    const a1 = (i * 20 * Math.PI) / 180;
    const a2 = ((i * 20 + 8) * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + 700 * Math.cos(a1), cy + 700 * Math.sin(a1));
    ctx.lineTo(cx + 700 * Math.cos(a2), cy + 700 * Math.sin(a2));
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 4. Double metallic gold frame
  ctx.strokeStyle = "#f59e0b";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(20, 20, LOGICAL_W - 40, LOGICAL_H - 40, 34);
  ctx.stroke();

  ctx.strokeStyle = "rgba(253, 224, 71, 0.6)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(36, 36, LOGICAL_W - 72, LOGICAL_H - 72, 26);
  ctx.stroke();

  // 5. Top Hero: Official Pericón goat emblem with gold halo + PERICÓN + "¡JUEGA Y GANA DINERO REAL!"
  ctx.save();
  ctx.fillStyle = "rgba(250, 204, 21, 0.22)";
  ctx.strokeStyle = "rgba(251, 191, 36, 0.7)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(139, 133, 85, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  if (goatLogoImg) {
    const goatW = 176;
    const goatH = goatLogoImg.width ? (goatLogoImg.height / goatLogoImg.width) * goatW : 176;
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
    ctx.shadowBlur = 14;
    ctx.drawImage(goatLogoImg, 52, 46, goatW, goatH);
    ctx.restore();
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fde047";
  drawFittedText(ctx, "PERICÓN", 487, 100, 460, 900, 64);

  ctx.fillStyle = "rgba(22, 163, 74, 0.92)";
  ctx.beginPath();
  ctx.roundRect(244, 138, 486, 44, 22);
  ctx.fill();
  ctx.strokeStyle = "#86efac";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  drawFittedText(ctx, "¡JUEGA Y GANA DINERO REAL!", 487, 161, 446, 900, 24);

  // 6. Business pill
  ctx.fillStyle = "rgba(6, 40, 30, 0.88)";
  ctx.beginPath();
  ctx.roundRect(85, 222, 630, 64, 20);
  ctx.fill();
  ctx.strokeStyle = "#fbbf24";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  const bizTitle = `MESA VIP • ${opts.businessName.slice(0, 32).toUpperCase()}`;
  drawFittedText(ctx, bizTitle, cx, 255, 580, 800, 26);

  // 7. Fanned Pericón cards peeking behind QR box (100% outside QR scan area)
  drawRotatedAsset(ctx, cardSwords, 175, 145, 510, -17, 0.38);
  drawRotatedAsset(ctx, cardCups, 175, 175, 555, -8, 0.45);
  drawRotatedAsset(ctx, cardGoldAce, 175, 655, 510, 17, 0.38);
  drawRotatedAsset(ctx, cardGoldKnight, 175, 625, 555, 8, 0.45);

  // 8. Crisp white QR container
  const qrBoxSize = 410;
  const qrBoxX = (LOGICAL_W - qrBoxSize) / 2;
  const qrBoxY = 326;

  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.65)";
  ctx.shadowBlur = 24;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 28);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = "#fbbf24";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.roundRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 28);
  ctx.stroke();

  const qrCanvas = document.createElement("canvas");
  await QRCode.toCanvas(qrCanvas, opts.registerUrl, {
    width: 362 * PRINT_SCALE,
    margin: 1,
    errorCorrectionLevel: "H",
    color: {
      dark: "#111827",
      light: "#ffffff",
    },
  });
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qrCanvas, qrBoxX + 24, qrBoxY + 24, 362, 362);
  ctx.restore();

  // 9. Official 3D Gold Coins at corners
  drawRotatedAsset(ctx, coinSingle, 64, 112, 346, 22, 0.45);
  drawRotatedAsset(ctx, coinSingle, 68, 688, 342, -20, 0.45);
  drawRotatedAsset(ctx, coinSingle, 104, 122, 725, 14, 0.5);
  drawRotatedAsset(ctx, coinsStack || coinSingle, 118, 682, 720, -12, 0.5);

  // 10. Call to action & Gold Bonus Banner
  ctx.textAlign = "center";
  ctx.fillStyle = "#fef08a";
  drawFittedText(ctx, "ESCANEA EL QR • PRUEBA UNA MANO Y GANA", cx, 792, 650, 900, 28);

  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.4)";
  ctx.shadowBlur = 12;
  ctx.fillStyle = "#f59e0b";
  ctx.beginPath();
  ctx.roundRect(75, 832, 650, 90, 24);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = "#fef9c3";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(75, 832, 650, 90, 24);
  ctx.stroke();

  ctx.fillStyle = "#1c0f07";
  const totalWelcomeCoins = 300 + Math.max(0, opts.bonusCoinsReward || 0);
  const bonusLabel = `RECIBE ${totalWelcomeCoins} MONEDAS DE REGALO`;
  drawFittedText(ctx, bonusLabel, cx, 878, 600, 900, 32);

  // 11. Sub-CTA & Footer code pill
  ctx.fillStyle = "#6ee7b7";
  drawFittedText(ctx, "100% EN VIVO EN TU TELÉFONO • RETIROS AL INSTANTE", cx, 962, 650, 800, 21);

  ctx.fillStyle = "rgba(4, 34, 26, 0.88)";
  ctx.beginPath();
  ctx.roundRect(150, 996, 500, 46, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(52, 211, 153, 0.6)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#f1f5f9";
  drawFittedText(ctx, `CÓDIGO: ${opts.code}  •  pericon.lat`, cx, 1020, 460, 700, 21, "monospace");

  await triggerCanvasPngDownload(canvas, `Tarjeta_Mesa_${opts.code}_ElPericon_HD.png`);
}
