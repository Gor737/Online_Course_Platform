FROM node:22-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY src ./src

ENV NODE_ENV=production
USER node

# Այս ծառայությունը HTTP port չունի. այն միայն կարդում է Kafka-ից
CMD ["node", "src/index.js"]
