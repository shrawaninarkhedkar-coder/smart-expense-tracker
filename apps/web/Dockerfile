FROM node:22-alpine
WORKDIR /app

ARG VITE_API=http://localhost:3001
ENV VITE_API=$VITE_API

COPY package*.json ./
RUN npm install

COPY . .
RUN npm run build

EXPOSE 5173
CMD ["npm", "run", "preview", "--", "--host", "--port", "5173"]
