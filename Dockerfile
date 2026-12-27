# PDFturtle: site + API with every engine (LibreOffice, Ghostscript, Chromium, Noto fonts for Office files).
FROM node:22-bookworm-slim

# upgrade: base-image security fixes too. Rebuild with --pull --no-cache now and then to pick up new ones.
RUN apt-get update && apt-get upgrade -y && apt-get install -y --no-install-recommends \
      libreoffice-writer libreoffice-calc libreoffice-impress ghostscript chromium \
      fonts-noto-core fonts-noto-cjk fonts-noto-ui-core ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Stop here if the installed Ghostscript cannot make PDF/A; the old version then keeps running.
RUN node pdfa.mjs
# Support address on the Contact page: baked into the bundle and read by the server's prerender.
ARG VITE_CONTACT_EMAIL=
ENV VITE_CONTACT_EMAIL=$VITE_CONTACT_EMAIL
RUN npx vite build && npm prune --omit=dev && mkdir -p /app/data && chown -R node:node /app/data

ENV NODE_ENV=production \
    PORT=8080 \
    CHROME=/usr/bin/chromium \
    PDFTURTLE_CHROME_FLAGS=--no-sandbox \
    PDFTURTLE_DB=/app/data/pdfturtle.db
USER node
EXPOSE 8080
VOLUME ["/app/data"]
CMD ["node", "--disable-warning=ExperimentalWarning", "server.mjs"]
