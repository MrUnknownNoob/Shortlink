FROM node:20-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY package*.json ./
# npm ci = exact versions from package-lock.json (reproducible builds)
RUN npm ci --omit=dev && npm cache clean --force
COPY src ./src
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "fetch('http://localhost:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "src/server.js"]
