const { createCanvas, loadImage } = require('canvas');
const twemoji = require('twemoji');

// Bildgröße für die ursprüngliche Quote-Funktion
const WIDTH = 640;
const HEIGHT = 360;

// Avatar- und Textbereich
const AVATAR_WIDTH = 330;
const TEXT_X = 285;
const TEXT_WIDTH = 340;
const TEXT_CENTER = TEXT_X + TEXT_WIDTH / 2;

// Textlayout
const MAX_FONT_SIZE = 42;
const MIN_FONT_SIZE = 16;
const MAX_TEXT_HEIGHT = 270;
const LINE_HEIGHT_FACTOR = 1.25;

// Emoji-Cache
const emojiCache = new Map();

/**
 * Lädt ein Emoji als PNG und speichert es im Cache.
 */
async function loadEmoji(src) {
  if (emojiCache.has(src)) {
    return emojiCache.get(src);
  }

  const promise = loadImage(src);
  emojiCache.set(src, promise);

  try {
    return await promise;
  } catch (error) {
    emojiCache.delete(src);
    console.error('Emoji konnte nicht geladen werden:', src, error);
    throw error;
  }
}

/**
 * Wandelt HTML-Entities zurück in normale Zeichen.
 */
function decodeHtml(text) {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

/**
 * Extrahiert Text und farbige Emoji-Bilder.
 */
async function parseSegments(text) {
  const input = String(text);
  const segments = [];

  const customEmojiRegex = /<(a?):([a-zA-Z0-9_]+):(\d+)>/g;

  async function addText(value) {
    if (!value) return;

    const html = twemoji.parse(value, {
      folder: '72x72',
      ext: '.png',
    });

    const imageRegex = /<img\b[^>]*>/gi;
    let lastIndex = 0;
    let match;

    while ((match = imageRegex.exec(html)) !== null) {
      const before = html.slice(lastIndex, match.index);

      if (before) {
        segments.push({
          type: 'text',
          value: decodeHtml(before),
        });
      }

      const tag = match[0];
      const srcMatch = tag.match(/\bsrc="([^"]+)"/i);
      const altMatch = tag.match(/\balt="([^"]*)"/i);

      if (srcMatch) {
        const alt = altMatch ? decodeHtml(altMatch[1]) : '';

        try {
          const image = await loadEmoji(srcMatch[1]);

          segments.push({
            type: 'emoji',
            value: alt,
            image,
          });
        } catch {
          segments.push({
            type: 'text',
            value: alt,
          });
        }
      }

      lastIndex = imageRegex.lastIndex;
    }

    const remaining = html.slice(lastIndex);

    if (remaining) {
      segments.push({
        type: 'text',
        value: decodeHtml(remaining),
      });
    }
  }

  let lastIndex = 0;
  let match;

  while ((match = customEmojiRegex.exec(input)) !== null) {
    await addText(input.slice(lastIndex, match.index));

    const animated = match[1] === 'a';
    const emojiId = match[3];
    const extension = animated ? 'gif' : 'png';

    const url = `https://cdn.discordapp.com/emojis/${emojiId}.${extension}`;

    try {
      const image = await loadEmoji(url);

      segments.push({
        type: 'emoji',
        value: match[2],
        image,
      });
    } catch (error) {
      console.error('Discord-Emote konnte nicht geladen werden:', url);

      segments.push({
        type: 'text',
        value: match[0],
      });
    }

    lastIndex = customEmojiRegex.lastIndex;
  }

  await addText(input.slice(lastIndex));

  return segments;
}

/**
 * Erstellt einzelne Text- und Emoji-Tokens.
 */
function createTokens(segments, ctx, fontSize) {
  const tokens = [];

  for (const segment of segments) {
    if (segment.type === 'emoji') {
      tokens.push({
        type: 'emoji',
        image: segment.image,
        width: fontSize,
        height: fontSize,
      });

      continue;
    }

    const chunks = segment.value.split(/(\r\n|\r|\n)/);

    for (const chunk of chunks) {
      if (/^(\r\n|\r|\n)$/.test(chunk)) {
        tokens.push({ type: 'break' });
        continue;
      }

      const parts = chunk.match(/\s+|[^\s]+/gu) || [];

      for (const part of parts) {
        tokens.push({
          type: 'text',
          value: part,
          width: ctx.measureText(part).width,
        });
      }
    }
  }

  return tokens;
}

/**
 * Teilt zu lange Wörter auf.
 */
function splitLongToken(token, ctx, maxWidth) {
  if (token.type !== 'text' || token.width <= maxWidth) {
    return [token];
  }

  const result = [];
  const characters = Array.from(token.value);

  let current = '';

  for (const character of characters) {
    const candidate = current + character;

    if (current && ctx.measureText(candidate).width > maxWidth) {
      result.push({
        type: 'text',
        value: current,
        width: ctx.measureText(current).width,
      });

      current = character;
    } else {
      current = candidate;
    }
  }

  if (current) {
    result.push({
      type: 'text',
      value: current,
      width: ctx.measureText(current).width,
    });
  }

  return result;
}

/**
 * Bricht den Text automatisch um.
 */
function wrapSegments(segments, ctx, fontSize, maxWidth) {
  const originalTokens = createTokens(segments, ctx, fontSize);

  const tokens = originalTokens.flatMap((token) =>
    splitLongToken(token, ctx, maxWidth),
  );

  const lines = [];
  let currentLine = [];
  let currentWidth = 0;
  let lastWasBreak = false;

  function pushLine() {
    lines.push(currentLine);
    currentLine = [];
    currentWidth = 0;
  }

  for (const token of tokens) {
    if (token.type === 'break') {
      pushLine();
      lastWasBreak = true;
      continue;
    }

    lastWasBreak = false;

    const isWhitespace = token.type === 'text' && /^\s+$/u.test(token.value);

    if (isWhitespace && currentLine.length === 0) {
      continue;
    }

    if (currentWidth + token.width > maxWidth && currentLine.length > 0) {
      pushLine();

      if (isWhitespace) {
        continue;
      }
    }

    currentLine.push(token);
    currentWidth += token.width;
  }

  if (currentLine.length > 0 || lastWasBreak) {
    pushLine();
  }

  return lines;
}

/**
 * Berechnet die passende Schriftgröße.
 */

function calculateFontSize(ctx, quoteSegments, authorSegments, hasAuthor) {
  let fontSize = MAX_FONT_SIZE;
  const smallestFontSize = 0.000001;

  while (fontSize >= smallestFontSize) {
    ctx.font = `bold ${fontSize}px Arial`;

    const lines = wrapSegments(quoteSegments, ctx, fontSize, TEXT_WIDTH);

    const lineHeight = fontSize * LINE_HEIGHT_FACTOR;
    const quoteHeight = lines.length * lineHeight;

    // Autor skaliert proportional zur Schriftgröße des Zitats.
    const authorFontSize = hasAuthor
      ? Math.max(smallestFontSize, fontSize * 0.55)
      : 0;

    let authorLines = [];
    let authorLineHeight = 0;
    let authorHeight = 0;
    let authorGap = 0;

    if (hasAuthor) {
      ctx.font = `italic ${authorFontSize}px Arial`;

      authorLines = wrapSegments(
        authorSegments,
        ctx,
        authorFontSize,
        TEXT_WIDTH,
      );

      authorLineHeight = authorFontSize * 1.2;
      authorHeight = authorLines.length * authorLineHeight;
      authorGap = fontSize * 0.3;
    }

    const totalHeight = quoteHeight + authorGap + authorHeight;

    // Passt der gesamte Text, wird diese Größe verwendet.
    if (totalHeight <= MAX_TEXT_HEIGHT) {
      return {
        fontSize,
        lines,
        lineHeight,
        totalHeight,
        authorFontSize,
        authorLines,
        authorLineHeight,
        authorGap,
      };
    }

    // Schrift um 10 % verkleinern.
    fontSize *= 0.9;
  }

  // Extremfall mit praktisch unvorstellbar langen Texten.
  fontSize = smallestFontSize;

  ctx.font = `bold ${fontSize}px Arial`;

  const lines = wrapSegments(quoteSegments, ctx, fontSize, TEXT_WIDTH);

  const lineHeight = fontSize * LINE_HEIGHT_FACTOR;
  const authorFontSize = hasAuthor ? fontSize * 0.55 : 0;

  let authorLines = [];
  let authorLineHeight = 0;
  let authorGap = 0;

  if (hasAuthor) {
    ctx.font = `italic ${authorFontSize}px Arial`;

    authorLines = wrapSegments(authorSegments, ctx, authorFontSize, TEXT_WIDTH);

    authorLineHeight = authorFontSize * 1.2;
    authorGap = fontSize * 0.3;
  }

  return {
    fontSize,
    lines,
    lineHeight,
    totalHeight:
      lines.length * lineHeight +
      authorGap +
      authorLines.length * authorLineHeight,
    authorFontSize,
    authorLines,
    authorLineHeight,
    authorGap,
  };
}

/**
 * Zeichnet eine Zeile mit Text und farbigen Emojis.
 */
function drawLine(ctx, line, centerX, y, fontSize) {
  const totalWidth = line.reduce((sum, token) => sum + token.width, 0);

  let x = centerX - totalWidth / 2;

  for (const token of line) {
    if (token.type === 'emoji') {
      const size = fontSize;

      ctx.drawImage(token.image, x, y - size * 0.8, size, size);
    } else {
      ctx.fillText(token.value, x, y);
    }

    x += token.width;
  }
}

/**
 * Erstellt das ursprüngliche Quote-Bild mit Avatar.
 */
async function createQuote({ quoteNumber, avatarURL, quote, author = '' }) {
  if (!quoteNumber || !avatarURL || !quote) {
    throw new Error(
      'quoteNumber, avatarURL und quote müssen angegeben werden.',
    );
  }

  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');

  // Hintergrund
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Avatar laden
  const avatar = await loadImage(avatarURL);

  // Avatar links zeichnen
  ctx.save();

  ctx.beginPath();
  ctx.rect(0, 0, AVATAR_WIDTH, HEIGHT);
  ctx.clip();

  const scale = Math.max(AVATAR_WIDTH / avatar.width, HEIGHT / avatar.height);

  const avatarWidth = avatar.width * scale;
  const avatarHeight = avatar.height * scale;

  const avatarX = (AVATAR_WIDTH - avatarWidth) / 2;
  const avatarY = (HEIGHT - avatarHeight) / 2;

  ctx.drawImage(avatar, avatarX, avatarY, avatarWidth, avatarHeight);

  ctx.restore();

  // Weicher Übergang zum schwarzen Bereich
  const gradient = ctx.createLinearGradient(130, 0, AVATAR_WIDTH, 0);

  gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
  gradient.addColorStop(0.25, 'rgba(0, 0, 0, 0.12)');
  gradient.addColorStop(0.5, 'rgba(0, 0, 0, 0.5)');
  gradient.addColorStop(0.75, 'rgba(0, 0, 0, 0.85)');
  gradient.addColorStop(1, 'rgba(0, 0, 0, 1)');

  ctx.fillStyle = gradient;
  ctx.fillRect(130, 0, AVATAR_WIDTH - 130, HEIGHT);

  // Rechter Bereich schwarz
  ctx.fillStyle = '#000000';
  ctx.fillRect(AVATAR_WIDTH, 0, WIDTH - AVATAR_WIDTH, HEIGHT);

  // Quote und Autor parsen
  const quoteSegments = await parseSegments(quote);
  const authorSegments = author ? await parseSegments(author) : [];

  // Schriftgröße berechnen
  const layout = calculateFontSize(ctx, quoteSegments, author);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `bold ${layout.fontSize}px Arial`;

  // Quote vertikal zentrieren
  const authorHeight = author ? 38 : 0;

  const totalHeight = layout.lines.length * layout.lineHeight + authorHeight;

  let y = (HEIGHT - totalHeight) / 2 + layout.fontSize;

  // Quote zeichnen
  for (const line of layout.lines) {
    drawLine(ctx, line, TEXT_CENTER, y, layout.fontSize);
    y += layout.lineHeight;
  }

  // Autor zeichnen
  if (author) {
    y += 12;

    const authorFontSize = 17;

    ctx.font = `italic ${authorFontSize}px Arial`;
    ctx.fillStyle = '#999999';

    const authorLines = wrapSegments(
      authorSegments,
      ctx,
      authorFontSize,
      TEXT_WIDTH,
    );

    for (const line of authorLines) {
      drawLine(ctx, line, TEXT_CENTER, y, authorFontSize);
      y += authorFontSize * 1.2;
    }
  }

  // Quote-Nummer unten rechts
  ctx.font = '14px Arial';
  ctx.fillStyle = '#777777';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';

  ctx.fillText(`Quote #${quoteNumber}`, WIDTH - 15, HEIGHT - 14);

  return canvas.toBuffer('image/png');
}

/**
 * Erstellt ein Quote-Bild aus einem übergebenen Bild.
 *
 * Das Originalbild bleibt vollständig sichtbar und behält seine Auflösung.
 * Optional wird oberhalb des Bildes ein schwarzer Textblock ergänzt.
 * Der untere Footer bleibt unverändert am unteren Bildrand.
 *
 * @param {Object} options
 * @param {number|string} options.quoteNumber
 * @param {string} options.imageURL
 * @param {string} options.username
 * @param {string} [options.text=''] Optionaler Text oberhalb des Bildes
 * @returns {Promise<Buffer>}
 */
async function createQuoteFromImage({
  quoteNumber,
  imageURL,
  username,
  text = '',
}) {
  if (
    quoteNumber === undefined ||
    quoteNumber === null ||
    !imageURL ||
    !username
  ) {
    throw new Error(
      'quoteNumber, imageURL und username müssen angegeben werden.',
    );
  }

  // Originalbild laden und dessen Abmessungen übernehmen.
  const background = await loadImage(imageURL);
  const imageWidth = background.width;
  const imageHeight = background.height;
  const shortSide = Math.min(imageWidth, imageHeight);

  // Optionalen Text vorbereiten.
  const topText =
    text === undefined || text === null ? '' : String(text).trim();

  const hasTopText = topText.length > 0;

  let topFontSize = 0;
  let topLines = [];
  let topLineHeight = 0;
  let topPaddingY = 0;
  let topBlockHeight = 0;
  let topFadeHeight = 0;

  if (hasTopText) {
    // Separater Canvas zur Textmessung.
    const measureCanvas = createCanvas(imageWidth, 1);
    const measureCtx = measureCanvas.getContext('2d');

    const topSegments = await parseSegments(topText);

    const topMaxWidth = imageWidth * 0.9;

    const topBaseFontSize = Math.max(
      12,
      Math.min(72, Math.round(shortSide * 0.042)),
    );

    const topMinFontSize = Math.max(9, Math.round(shortSide * 0.018));

    // Innenabstand der oberen Leiste.
    topPaddingY = Math.max(6, Math.round(shortSide * 0.025));

    topFontSize = topBaseFontSize;

    // Schriftgröße und Zeilenanzahl berechnen.
    while (true) {
      measureCtx.font = `bold ${topFontSize}px Arial`;

      topLineHeight = topFontSize * 1.2;

      topLines = wrapSegments(
        topSegments,
        measureCtx,
        topFontSize,
        topMaxWidth,
      );

      const candidateHeight = topPaddingY * 2 + topLines.length * topLineHeight;

      // Bei viel Text die Schrift schrittweise verkleinern.
      if (
        candidateHeight <= imageHeight * 0.35 ||
        topFontSize <= topMinFontSize
      ) {
        break;
      }

      topFontSize -= 1;
    }

    // Höhe des schwarzen Blocks passend zum Text.
    topBlockHeight = Math.ceil(
      topPaddingY * 2 + topLines.length * topLineHeight,
    );

    // Kleiner Fade, der in das Bild hineinragt.
    topFadeHeight = Math.max(4, Math.round(shortSide * 0.035));
  }

  // Der schwarze Textblock wird oberhalb des Bildes angefügt.
  // Das Bild selbst behält exakt seine ursprüngliche Größe.
  const imageOffsetY = topBlockHeight;

  const canvas = createCanvas(imageWidth, imageHeight + topBlockHeight);

  const ctx = canvas.getContext('2d');

  // Oberen Bereich vollständig schwarz zeichnen.
  if (hasTopText) {
    ctx.fillStyle = '#000000';

    ctx.fillRect(0, 0, imageWidth, topBlockHeight);
  }

  // Originalbild vollständig und unverändert darunter zeichnen.
  ctx.drawImage(background, 0, imageOffsetY, imageWidth, imageHeight);

  // ==========================================
  // TEXTBLOCK OBERHALB DES BILDES
  // ==========================================

  if (hasTopText) {
    ctx.font = `bold ${topFontSize}px Arial`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    // Text vertikal im schwarzen Block positionieren.
    let topTextY = topPaddingY + topFontSize;

    for (const line of topLines) {
      drawLine(ctx, line, imageWidth / 2, topTextY, topFontSize);

      topTextY += topLineHeight;
    }

    // Dezenter Fade von der Unterkante des Blocks ins Bild.
    const topGradient = ctx.createLinearGradient(
      0,
      imageOffsetY,
      0,
      imageOffsetY + topFadeHeight,
    );

    topGradient.addColorStop(0, 'rgba(0, 0, 0, 0.82)');

    topGradient.addColorStop(1, 'rgba(0, 0, 0, 0)');

    ctx.fillStyle = topGradient;

    ctx.fillRect(0, imageOffsetY, imageWidth, topFadeHeight);
  }

  // ==========================================
  // UNTERER FOOTER
  // Optik und Größenverhältnisse bleiben gleich.
  // ==========================================

  const footerHeight = Math.round(imageHeight * 0.18);
  const fadeHeight = Math.round(imageHeight * 0.1);

  const paddingX = Math.max(8, Math.round(imageWidth * 0.028));

  // Schriftgröße abhängig von der Bildauflösung.
  const baseFontSize = Math.max(
    12,
    Math.min(72, Math.round(shortSide * 0.042)),
  );

  const textY =
    imageOffsetY +
    imageHeight -
    Math.max(Math.round(baseFontSize * 0.35), Math.round(footerHeight * 0.3));

  // Schwarzer Footer mit weichem Fade nach oben.
  const gradient = ctx.createLinearGradient(
    0,
    imageOffsetY + imageHeight - footerHeight - fadeHeight,
    0,
    imageOffsetY + imageHeight,
  );

  gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
  gradient.addColorStop(0.35, 'rgba(0, 0, 0, 0.42)');
  gradient.addColorStop(0.72, 'rgba(0, 0, 0, 0.82)');
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0.94)');

  ctx.fillStyle = gradient;

  ctx.fillRect(
    0,
    imageOffsetY + imageHeight - footerHeight - fadeHeight,
    imageWidth,
    footerHeight + fadeHeight,
  );

  // Dünne schwarze Kante an der Unterseite des Bildes.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.95)';

  ctx.fillRect(0, imageOffsetY + imageHeight - 2, imageWidth, 2);

  // Username links und Quote-Counter rechts.
  const usernameText = String(username);
  const counterText = `Quote #${quoteNumber}`;

  const usernameMaxWidth = imageWidth * 0.58;
  const counterMaxWidth = imageWidth * 0.3;

  // Lange Texte werden bei Bedarf separat verkleinert.
  function fitFontSize(value, maxWidth) {
    let size = baseFontSize;

    ctx.font = `${size}px Arial`;

    while (size > 10 && ctx.measureText(value).width > maxWidth) {
      size -= 1;
      ctx.font = `${size}px Arial`;
    }

    return size;
  }

  ctx.textBaseline = 'alphabetic';

  // Username unten links.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';

  ctx.font = `${fitFontSize(usernameText, usernameMaxWidth)}px Arial`;

  ctx.fillText(usernameText, paddingX, textY);

  // Quote-Nummer unten rechts.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#D0D0D0';

  ctx.font = `${fitFontSize(counterText, counterMaxWidth)}px Arial`;

  ctx.fillText(counterText, imageWidth - paddingX, textY);

  return canvas.toBuffer('image/png');
}

module.exports = {
  createQuote,
  createQuoteFromImage,
};
