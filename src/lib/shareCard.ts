import type { Messages } from "./i18n";
import { dishTitle, formatPrice, isPer100g, mensaName, priceFor, sideDishes, type Meal, type PriceRole } from "./menu";
import { wrapLines, type ShareKind } from "./share";
import { SITE_NAME } from "./site";

/**
 * The picture that travels with a share: the dishes on the site's blue, like a postcard from the page.
 * Portrait, so it fills a chat bubble or a story. Drawn on a canvas in the browser; nothing is uploaded.
 */

const WIDTH = 1080;
const HEIGHT = 1350;
const MARGIN = 80;
const PHOTO_TIMEOUT_MS = 4000;
const DISPLAY = '"Funnel Display Variable", "Funnel Sans Variable", system-ui, sans-serif';
const SANS = '"Funnel Sans Variable", system-ui, sans-serif';
const NAVY = "rgb(24 38 62)";
const MUTED = "rgb(96 108 128)";
const TINT = "rgb(232 237 245)";
/** Grid of the pixel ground, as on the page. */
const CELL = 26;
const SQUARE = 6;

export interface ShareCardInput {
  meals: readonly Meal[];
  kind: ShareKind;
  dateLabel: string;
  role: PriceRole;
  /** shown at the bottom, e.g. "mensamatch.vercel.app" */
  host: string;
  t: Messages;
}

/** Loads a photo for drawing. ETH serves its photos with open CORS, so the canvas stays exportable. */
function loadPhoto(url: string | undefined): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const image = new Image();
    const timer = window.setTimeout(() => resolve(null), PHOTO_TIMEOUT_MS);
    image.crossOrigin = "anonymous";
    image.onload = () => {
      window.clearTimeout(timer);
      resolve(image);
    };
    image.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    image.src = url;
  });
}

function roundedRect(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
}

/** The blue ground with its glow, and the pixel grid gathering at the edges. */
function drawGround(context: CanvasRenderingContext2D) {
  const fall = context.createLinearGradient(0, 0, 0, HEIGHT);
  fall.addColorStop(0, "rgb(54 84 124)");
  fall.addColorStop(1, NAVY);
  context.fillStyle = fall;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  const glow = context.createRadialGradient(WIDTH / 2, -80, 0, WIDTH / 2, -80, 720);
  glow.addColorStop(0, "rgb(120 156 196 / 0.7)");
  glow.addColorStop(1, "rgb(120 156 196 / 0)");
  context.fillStyle = glow;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  for (let x = CELL / 2; x < WIDTH; x += CELL) {
    const fromEdge = Math.min(x, WIDTH - x);
    const side = Math.max(0, 1 - fromEdge / 150);
    if (side <= 0) continue;
    for (let y = CELL / 2; y < HEIGHT; y += CELL) {
      const wave = 0.5 + 0.5 * Math.sin(x * 0.03 + y * 0.012) * Math.sin(y * 0.017);
      const alpha = side * (0.1 + (wave > 0.72 ? (wave - 0.72) * 1.2 : 0));
      context.fillStyle = `rgb(196 214 250 / ${alpha.toFixed(3)})`;
      context.fillRect(x - SQUARE / 2, y - SQUARE / 2, SQUARE, SQUARE);
    }
  }
}

/** The mark and the name, top left. */
function drawBrand(context: CanvasRenderingContext2D, siteName: string) {
  const size = 60;
  context.fillStyle = "white";
  roundedRect(context, MARGIN, MARGIN, size, size, 12);
  context.fill();
  context.fillStyle = NAVY;
  context.beginPath();
  context.arc(MARGIN + size * 0.41, MARGIN + size / 2, size * 0.234, 0, Math.PI * 2);
  context.fill();
  roundedRect(context, MARGIN + size * 0.72, MARGIN + size * 0.27, size * 0.094, size * 0.47, 3);
  context.fill();
  context.fillStyle = "white";
  context.font = `600 46px ${DISPLAY}`;
  context.textBaseline = "middle";
  context.fillText(siteName, MARGIN + size + 22, MARGIN + size / 2 + 2);
}

/** The option's number in a navy circle on the photo's corner, matching "1." in the message, so friends can vote. */
function drawNumber(context: CanvasRenderingContext2D, number: number, x: number, y: number) {
  const radius = 30;
  context.fillStyle = NAVY;
  context.beginPath();
  context.arc(x + radius, y + radius, radius, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "white";
  context.font = `600 34px ${DISPLAY}`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(String(number), x + radius, y + radius + 2);
  context.textAlign = "left";
  context.textBaseline = "alphabetic";
}

/** Draws a photo filling the box, cropped from its centre. Without one, a quiet tinted box. */
function drawPhoto(context: CanvasRenderingContext2D, photo: HTMLImageElement | null, x: number, y: number, width: number, height: number, radius: number) {
  context.save();
  roundedRect(context, x, y, width, height, radius);
  context.clip();
  context.fillStyle = TINT;
  context.fillRect(x, y, width, height);
  if (photo) {
    const scale = Math.max(width / photo.naturalWidth, height / photo.naturalHeight);
    const cropWidth = width / scale;
    const cropHeight = height / scale;
    context.drawImage(photo, (photo.naturalWidth - cropWidth) / 2, (photo.naturalHeight - cropHeight) / 2, cropWidth, cropHeight, x, y, width, height);
  }
  context.restore();
}

function priceText(meal: Meal, role: PriceRole, t: Messages): string {
  const price = formatPrice(priceFor(meal, role));
  if (!price) return "";
  return isPer100g(meal) ? `CHF ${price} ${t.pricePer100g}` : `CHF ${price}`;
}

/** One dish on a white card: photo on the left, name, mensa and price on the right. */
function drawDish(context: CanvasRenderingContext2D, meal: Meal, photo: HTMLImageElement | null, top: number, height: number, input: ShareCardInput, number: number) {
  const { role, t } = input;
  const width = WIDTH - MARGIN * 2;
  const pad = 28;
  context.fillStyle = "white";
  roundedRect(context, MARGIN, top, width, height, 40);
  context.fill();

  const photoSize = height - pad * 2;
  drawPhoto(context, photo, MARGIN + pad, top + pad, photoSize, photoSize, 40 - pad / 2);
  drawNumber(context, number, MARGIN + pad + 14, top + pad + 14);

  const textLeft = MARGIN + pad * 2 + photoSize;
  const textWidth = MARGIN + width - pad - textLeft;
  const nameSize = height > 280 ? 48 : 42;
  context.textBaseline = "alphabetic";
  context.font = `600 ${nameSize}px ${DISPLAY}`;
  context.fillStyle = NAVY;
  const nameLines = wrapLines(dishTitle(meal.name), textWidth, (text) => context.measureText(text).width, 2);
  let y = top + pad + nameSize;
  for (const line of nameLines) {
    context.fillText(line, textLeft, y);
    y += nameSize * 1.12;
  }

  context.font = `400 30px ${SANS}`;
  context.fillStyle = MUTED;
  const place = wrapLines(`${mensaName(meal.location, t.dinner)}, ${meal.campus}`, textWidth, (text) => context.measureText(text).width, 1)[0] ?? "";
  context.fillText(place, textLeft, y + 8);

  const price = priceText(meal, role, t);
  if (price) {
    context.font = `600 36px ${SANS}`;
    context.fillStyle = NAVY;
    context.fillText(price, textLeft, top + height - pad - 4);
  }
}

/** One dish alone: a large photo across the card, the name, sides, mensa and price under it. */
function drawLargeDish(context: CanvasRenderingContext2D, meal: Meal, photo: HTMLImageElement | null, top: number, height: number, input: ShareCardInput) {
  const { role, t } = input;
  const width = WIDTH - MARGIN * 2;
  const pad = 32;
  const inner = width - pad * 2;
  const measure = (text: string) => context.measureText(text).width;
  context.fillStyle = "white";
  roundedRect(context, MARGIN, top, width, height, 44);
  context.fill();
  const photoHeight = height - 300;
  drawPhoto(context, photo, MARGIN + pad, top + pad, inner, photoHeight, 44 - pad / 2);

  const left = MARGIN + pad;
  let y = top + pad + photoHeight + 74;
  context.textBaseline = "alphabetic";
  context.font = `600 56px ${DISPLAY}`;
  context.fillStyle = NAVY;
  context.fillText(wrapLines(dishTitle(meal.name), inner, measure, 1)[0] ?? "", left, y);

  const sides = sideDishes(meal.description);
  context.font = `400 32px ${SANS}`;
  context.fillStyle = MUTED;
  if (sides) {
    y += 52;
    context.fillText(wrapLines(sides, inner, measure, 1)[0] ?? "", left, y);
  }
  y += 48;
  context.fillText(wrapLines(`${mensaName(meal.location, t.dinner)}, ${meal.campus}`, inner, measure, 1)[0] ?? "", left, y);

  const price = priceText(meal, role, t);
  if (price) {
    context.font = `600 40px ${SANS}`;
    context.fillStyle = NAVY;
    context.fillText(price, left, top + height - pad - 6);
  }
}

/** Builds the share picture as a PNG file, or null when the browser cannot draw it. */
export async function buildShareCard(input: ShareCardInput): Promise<File | null> {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d");
  if (!context || typeof context.roundRect !== "function") return null;

  const meals = input.meals.slice(0, 3);
  const [photos] = await Promise.all([
    Promise.all(meals.map((meal) => loadPhoto(meal.image_url))),
    document.fonts?.load(`600 46px ${DISPLAY}`).catch(() => undefined),
    document.fonts?.load(`400 30px ${SANS}`).catch(() => undefined),
  ]);

  drawGround(context);
  drawBrand(context, SITE_NAME);

  context.fillStyle = "white";
  context.textBaseline = "alphabetic";
  context.font = `500 92px ${DISPLAY}`;
  context.fillText(input.kind === "dish" ? input.t.shareCardDish : input.t.shareCardPicks, MARGIN, 300);
  context.font = `400 40px ${SANS}`;
  context.fillStyle = "rgb(255 255 255 / 0.72)";
  context.fillText(input.dateLabel, MARGIN, 364);

  const listTop = 430;
  const listBottom = HEIGHT - 170;
  const gap = 28;
  const height = Math.min(340, (listBottom - listTop - gap * (meals.length - 1)) / Math.max(1, meals.length));
  if (meals.length === 1) drawLargeDish(context, meals[0], photos[0] ?? null, listTop, listBottom - listTop, input);
  else meals.forEach((meal, index) => drawDish(context, meal, photos[index] ?? null, listTop + index * (height + gap), height, input, index + 1));

  context.font = `400 34px ${SANS}`;
  context.fillStyle = "rgb(255 255 255 / 0.8)";
  context.fillText(input.t.shareCardFooter(input.host), MARGIN, HEIGHT - MARGIN);

  const blob = await new Promise<Blob | null>((resolve) => {
    try {
      canvas.toBlob(resolve, "image/png");
    } catch {
      // A photo without CORS taints the canvas; sharing then goes without the picture.
      resolve(null);
    }
  });
  return blob ? new File([blob], "mensamatch.png", { type: "image/png" }) : null;
}
