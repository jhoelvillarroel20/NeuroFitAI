FROM node:20-alpine
WORKDIR /app
COPY package.json ./
COPY scripts ./scripts
RUN npm install --no-audit --no-fund
COPY . .
ARG API_INTERNAL_URL=http://servicio:8000
ENV API_INTERNAL_URL=$API_INTERNAL_URL
RUN npm run build
EXPOSE 3000
CMD ["npm", "start"]
