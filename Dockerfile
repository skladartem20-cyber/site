FROM node:20-alpine

# Рабочая директория внутри контейнера
WORKDIR /app

# Сначала зависимости (для кэширования слоёв)
COPY package*.json ./
RUN npm install --omit=dev

# Копируем исходники
COPY . .

ENV NODE_ENV=production
ENV PORT=3000
# Пароль админки можно переопределить переменной окружения при деплое
ENV ADMIN_PASSWORD=adminsp246810

EXPOSE 3000

# Тома для сохранения данных и загруженных файлов
VOLUME ["/app/data", "/app/uploads"]

CMD ["node", "server.js"]
