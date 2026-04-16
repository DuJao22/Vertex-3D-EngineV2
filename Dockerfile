# Estágio 1: Build do Frontend (React)
FROM node:20-slim AS frontend-builder
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

# Estágio 2: Backend e Runtime (Python + Blender)
FROM python:3.11-slim
WORKDIR /app

# Instalar Blender e dependências do sistema
RUN apt-get update && apt-get install -y \
    blender \
    libxrender1 \
    libxi6 \
    libgl1-mesa-glx \
    && rm -rf /var/lib/apt/lists/*

# Copiar dependências do Python
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copiar o build do frontend do Estágio 1
COPY --from=frontend-builder /app/dist ./dist

# Copiar o restante do código do backend
COPY . .

# Expor a porta (Render usa a variável de ambiente PORT, padrão 10000)
EXPOSE 10000

# Comando para rodar com Gunicorn
CMD ["gunicorn", "--bind", "0.0.0.0:10000", "app:app"]
