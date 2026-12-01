import QRCode from "qrcode";
import { buildVerificationUrl } from "./services/provenance.ts";
import { t, formatCurrency, formatNumber, getLocalizedProductField } from "./i18n/index.ts";
import { translateCategoryName, translateStateName } from "./i18n/catalog-labels.ts";

/**
 * Artisan Canvas & Studio Enhancement Tools
 * Pure Vanilla JavaScript HTML5 Canvas utilities:
 * - AI Studio Background Enhancement & Cutout
 * - Authentic Artisan Seal & Watermark
 * - Market-Ready Printable Stall Card with dynamic QR code
 */

/**
 * Apply studio lighting, background replacement, and authenticity watermark
 */
export function applyStudioEnhancement(imageSrc, style = "studio_white", callback) {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");

    // Standard high-res e-commerce aspect
    const maxDimension = 1000;
    let width = img.width;
    let height = img.height;
    if (width > maxDimension || height > maxDimension) {
      if (width > height) {
        height = Math.round((height * maxDimension) / width);
        width = maxDimension;
      } else {
        width = Math.round((width * maxDimension) / height);
        height = maxDimension;
      }
    }

    canvas.width = width;
    canvas.height = height;

    if (style === "transparent") {
      // Cutout effect: simple chroma/luminance alpha mask
      ctx.drawImage(img, 0, 0, width, height);
      const imgData = ctx.getImageData(0, 0, width, height);
      const data = imgData.data;

      // Sample corner color to detect backdrop
      const r0 = data[0], g0 = data[1], b0 = data[2];
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const diff = Math.sqrt((r - r0) ** 2 + (g - g0) ** 2 + (b - b0) ** 2);
        // If pixel is very close to corner backdrop color, feather alpha
        if (diff < 40) {
          data[i + 3] = 0;
        } else if (diff < 70) {
          data[i + 3] = Math.round(((diff - 40) / 30) * 255);
        }
      }
      ctx.putImageData(imgData, 0, 0);
    } else {
      // Draw background gradient
      if (style === "studio_white") {
        const grad = ctx.createRadialGradient(width / 2, height / 2, width * 0.15, width / 2, height / 2, width * 0.7);
        grad.addColorStop(0, "#ffffff");
        grad.addColorStop(0.7, "#f8fafc");
        grad.addColorStop(1, "#e2e8f0");
        ctx.fillStyle = grad;
      } else if (style === "warm_terracotta") {
        const grad = ctx.createRadialGradient(width / 2, height / 2, width * 0.1, width / 2, height / 2, width * 0.75);
        grad.addColorStop(0, "#fff7ed");
        grad.addColorStop(0.6, "#fed7aa");
        grad.addColorStop(1, "#c2410c");
        ctx.fillStyle = grad;
      } else if (style === "silk_velvet") {
        const grad = ctx.createRadialGradient(width / 2, height / 2, width * 0.15, width / 2, height / 2, width * 0.8);
        grad.addColorStop(0, "#f8fafc");
        grad.addColorStop(0.6, "#e0e7ff");
        grad.addColorStop(1, "#312e81");
        ctx.fillStyle = grad;
      } else if (style === "raw_canvas") {
        const grad = ctx.createRadialGradient(width / 2, height / 2, width * 0.2, width / 2, height / 2, width * 0.75);
        grad.addColorStop(0, "#fefce8");
        grad.addColorStop(0.7, "#fef08a");
        grad.addColorStop(1, "#ca8a04");
        ctx.fillStyle = grad;
      }
      ctx.fillRect(0, 0, width, height);

      // Draw subtle ground contact shadow
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(width / 2, height * 0.9, width * 0.35, height * 0.05, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(0, 0, 0, 0.12)";
      ctx.filter = "blur(12px)";
      ctx.fill();
      ctx.restore();

      // Draw product image with slight contrast enhancement
      ctx.save();
      ctx.filter = "contrast(1.05) saturate(1.08) brightness(1.02)";
      ctx.drawImage(img, 0, 0, width, height);
      ctx.restore();
    }

    // Add Authentic Artisan Badge Watermark at top-right
    const badgeW = Math.min(width * 0.45, 240);
    const badgeH = 34;
    const badgeX = width - badgeW - 16;
    const badgeY = 16;

    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 17) : ctx.rect(badgeX, badgeY, badgeW, badgeH);
    ctx.fill();

    // Gold decorative border
    ctx.strokeStyle = "#eab308";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Text on badge
    ctx.fillStyle = "#fef08a";
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("✦ 100% AUTHENTIC ARTISAN", badgeX + badgeW / 2, badgeY + badgeH / 2);
    ctx.restore();

    callback(canvas.toDataURL("image/jpeg", 0.92));
  };
  img.src = imageSrc;
}

/**
 * Generate a Market-Ready Printable Stall Card (800x1100 px)
 * Ideal for village fairs, exhibition stalls, and WhatsApp sharing
 */
export function generateMarketStallCard(product, artisan, callback) {
  const canvas = document.createElement("canvas");
  canvas.width = 800;
  canvas.height = 1120;
  const ctx = canvas.getContext("2d");

  // 1. Premium Background: Warm Cream with Terracotta Border
  ctx.fillStyle = "#fafaf9";
  ctx.fillRect(0, 0, 800, 1120);

  // Decorative border
  ctx.strokeStyle = "#c2410c";
  ctx.lineWidth = 8;
  ctx.strokeRect(16, 16, 768, 1088);

  ctx.strokeStyle = "#eab308";
  ctx.lineWidth = 2;
  ctx.strokeRect(26, 26, 748, 1068);

  // 2. Header: Artisan Heritage Seal
  ctx.fillStyle = "#7c2d12";
  ctx.font = "bold 26px serif";
  ctx.textAlign = "center";
  ctx.fillText("कारीगर • ARTISAN HERITAGE", 400, 68);

  ctx.fillStyle = "#57534e";
  ctx.font = "14px sans-serif";
  ctx.fillText("AI-Powered Bridge from Artisan to Market • Direct Handcraft", 400, 94);

  // 3. Load and draw Product Image
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    // Image Box (400 to 480px tall)
    const imgX = 50;
    const imgY = 120;
    const imgW = 700;
    const imgH = 460;

    ctx.save();
    // Clip with rounded corners
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(imgX, imgY, imgW, imgH, 16) : ctx.rect(imgX, imgY, imgW, imgH);
    ctx.clip();
    ctx.drawImage(img, imgX, imgY, imgW, imgH);
    ctx.restore();

    // Border around image
    ctx.strokeStyle = "#fed7aa";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(imgX, imgY, imgW, imgH, 16) : ctx.rect(imgX, imgY, imgW, imgH);
    ctx.stroke();

    // 4. GI Tag / Origin Badge
    const localizedOrigin = translateStateName(product.originState || "India");
    const badgeText = product.hasGiTag
      ? `✓ ${t("giCertified")} • ${localizedOrigin}`
      : `${t("handmadeBadge")} • ${localizedOrigin}`;
    ctx.fillStyle = "#ea580c";
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(imgX + 20, imgY + 20, 240, 34, 8) : ctx.rect(imgX + 20, imgY + 20, 240, 34);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 13px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(badgeText, imgX + 140, imgY + 42);

    // 5. Product Title
    ctx.fillStyle = "#1c1917";
    ctx.font = "bold 24px sans-serif";
    ctx.textAlign = "left";
    const localizedTitle = getLocalizedProductField(product, "title", "titleRegional");
    wrapText(ctx, localizedTitle, 50, 625, 700, 30);

    // 6. Craft Category & Materials
    ctx.fillStyle = "#78716c";
    ctx.font = "16px sans-serif";
    const mats = Array.isArray(product.materials) ? product.materials.join(" • ") : product.materials;
    ctx.fillText(`${translateCategoryName(product.category)} | ${t("canvasMaterialsPrefix", { materials: mats || "-" })}`, 50, 695);

    // 7. Divider Line
    ctx.strokeStyle = "#e7e5e4";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(50, 720);
    ctx.lineTo(750, 720);
    ctx.stroke();

    // 8. Fair Price Box (Left)
    ctx.fillStyle = "#fff7ed";
    ctx.strokeStyle = "#f97316";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(50, 745, 330, 115, 12) : ctx.rect(50, 745, 330, 115);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#9a3412";
    ctx.font = "14px sans-serif";
    ctx.fillText(t("canvasFairDirectPrice"), 70, 775);

    ctx.fillStyle = "#c2410c";
    ctx.font = "bold 36px sans-serif";
    ctx.fillText(formatCurrency(Number(product.finalPrice)), 70, 818);

    ctx.fillStyle = "#15803d";
    ctx.font = "bold 13px sans-serif";
    ctx.fillText(t("canvasNoMiddlemen"), 70, 844);

    // 9. Artisan Profile Box (Right)
    ctx.fillStyle = "#f8fafc";
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(400, 745, 350, 115, 12) : ctx.rect(400, 745, 350, 115);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#64748b";
    ctx.font = "13px sans-serif";
    ctx.fillText(t("canvasMasterArtisan"), 420, 772);

    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 18px sans-serif";
    ctx.fillText(artisan.fullName || t("verifyDefaultMaker"), 420, 800);

    ctx.fillStyle = "#475569";
    ctx.font = "14px sans-serif";
    ctx.fillText(`${artisan.districtVillage || artisan.state} • ${t("canvasYrsExp", { years: formatNumber(artisan.yearsExperience || 10) })}`, 420, 826);
    ctx.fillText(t("canvasUpiPrefix", { upi: artisan.upiId || t("canvasAvailableOnOrder") }), 420, 848);

    // 10. Real Scannable QR Code & Direct Market Linkage Footer
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(50, 880, 700, 190, 16) : ctx.rect(50, 880, 700, 190);
    ctx.fill();

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 20px sans-serif";
    ctx.fillText(t("canvasScanQrTitle"), 250, 935);

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "15px sans-serif";
    ctx.fillText(t("canvasQrBullet1"), 250, 968);
    ctx.fillText(t("canvasQrBullet2"), 250, 996);
    ctx.fillText(t("canvasContactPrefix", { contact: artisan.phone || t("canvasAvailableVia") }), 250, 1024);

    const verifyUrl = product.provenanceUrl || buildVerificationUrl(product.id || "craft-item", product.provenanceSig || "");
    drawRealQRCode(ctx, 80, 905, 140, verifyUrl).then(() => {
      callback(canvas.toDataURL("image/png"));
    });
  };

  img.src = product.enhancedImageUrl || product.imageUrl;
}

/**
 * Text wrapping helper for Canvas
 */
function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = (text || "").split(" ");
  let line = "";
  let currentY = y;

  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + " ";
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && n > 0) {
      ctx.fillText(line, x, currentY);
      line = words[n] + " ";
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line, x, currentY);
}

/**
 * Generates a genuine scannable QR code on canvas using the bundled `qrcode` package.
 */
async function drawRealQRCode(ctx, x, y, size, targetText) {
  ctx.save();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x, y, size, size);
  try {
    const qrCanvas = document.createElement("canvas");
    await QRCode.toCanvas(qrCanvas, String(targetText || "https://madhavagrawal264.github.io/Istart_Artisan/"), {
      width: size,
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#292929", light: "#ffffff" },
    });
    ctx.drawImage(qrCanvas, x, y, size, size);
  } catch {
    ctx.fillStyle = "#292929";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText("QR Ready", x + 36, y + size / 2);
  }
  ctx.restore();
}
