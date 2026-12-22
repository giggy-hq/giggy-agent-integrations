FROM node:22-alpine

ENV NODE_ENV=production
ENV PORT=8787
ENV HOST=0.0.0.0

WORKDIR /app

COPY package.json ./
COPY packages ./packages
COPY deploy/start-integration.mjs ./deploy/start-integration.mjs
COPY deploy/livekit-sip-provision.mjs ./deploy/livekit-sip-provision.mjs

RUN npm install --ignore-scripts --no-audit --no-fund

EXPOSE 8787

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "const port = process.env.PORT || 8787; fetch('http://127.0.0.1:' + port + '/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1));"

USER node

CMD ["node", "deploy/start-integration.mjs"]
