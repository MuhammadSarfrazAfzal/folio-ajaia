FROM node:24-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY server.js supabase.js identity.js assets.json ./
COPY public ./public
EXPOSE 3100
CMD ["npm","start"]
