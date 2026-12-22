FROM node:22-slim
WORKDIR /app

COPY package.json ./
COPY shared ./shared
COPY client/package.json ./client/
COPY server/package.json ./server/

RUN npm install --prefix client && npm install --prefix server

COPY client ./client
COPY server ./server

RUN npm run build

# Hugging Face Spaces uses port 7860 by default; Render/Koyeb pass PORT env var
ENV PORT=7860
EXPOSE 7860

CMD ["npm", "start"]
