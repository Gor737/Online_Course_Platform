# 1. Base image՝ Node.js 22, Alpine Linux-ի վրա (փոքր չափ)
FROM node:22-alpine

# 2. Աշխատանքային թղթապանակ կոնտեյների ներսում
WORKDIR /app

# 3. Նախ միայն package*.json → dependency-ների շերտը (layer) cache է լինում,
#    և կոդը փոխելիս npm install-ը նորից չի կատարվում
COPY package*.json ./
RUN npm ci --omit=dev

# 4. Հետո մնացած կոդը
COPY src ./src

ENV NODE_ENV=production
EXPOSE 3000

# 5. Անվտանգության համար աշխատում ենք ոչ root օգտատիրոջով
USER node

CMD ["node", "src/server.js"]
