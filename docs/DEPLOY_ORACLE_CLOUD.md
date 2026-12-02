# Despliegue en Oracle Cloud (VM AMD Micro — 1 GB RAM)

Guía paso a paso para desplegar **Centinela 360** (PostgreSQL/PostGIS + Apache Kafka + Spring WebFlux + React/Nginx) en una máquina virtual Ubuntu (`VM.Standard.E2.1.Micro`, x86_64, 1 GB RAM) usando Docker Compose.

---

## 1. Abrir el puerto 80 en Oracle Cloud (VCN)

1. En la consola de Oracle Cloud, ve a **Compute → Instances → tu instancia**.
2. Haz clic en la **Subnet** de la instancia → **Default Security List** (o la Security List asignada).
3. En **Ingress Rules**, haz clic en **Add Ingress Rules**:
   - **Source CIDR:** `0.0.0.0/0`
   - **IP Protocol:** `TCP`
   - **Destination Port Range:** `80`
   - *(Opcional para pruebas directas)*: agrega también el puerto `443` si luego configuras SSL.

---

## 2. Configurar Swap y Firewall en la VM Ubuntu

Conéctate por SSH a tu VM y ejecuta estos comandos una sola vez:

```bash
# 1. Crear archivo SWAP de 3 GB (indispensable para 1 GB RAM)
sudo fallocate -l 3G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab

# Verificar que la swap esté activa
free -h

# 2. Abrir puerto 80 en el firewall interno de Ubuntu (iptables / netfilter)
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
sudo netfilter-persistent save || sudo apt-get install -y iptables-persistent && sudo netfilter-persistent save
```

---

## 3. Instalar Docker y Docker Compose v2

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl gnupg git

sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg

echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | \
  sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

sudo usermod -aG docker $USER
newgrp docker
```

---

## 4. Clonar el repositorio y levantar en modo producción (1 GB RAM)

```bash
git clone https://github.com/RagnarTB/Centinela-360.git
cd Centinela-360

# Construir imágenes secuencialmente para no saturar la RAM durante la compilación
docker compose -f docker-compose.prod.yml build backend
docker compose -f docker-compose.prod.yml build frontend

# Levantar toda la pila en segundo plano
docker compose -f docker-compose.prod.yml up -d
```

Verificar el estado de los 4 contenedores:

```bash
docker compose -f docker-compose.prod.yml ps
```

---

## 5. Cargar datos iniciales (o reiniciar a 0 antes de exponer)

Una vez que `centinela-postgres` y `centinela-backend` estén `Up` (el backend crea las tablas con Flyway al iniciar):

```bash
chmod +x scripts/reset_demo.sh
./scripts/reset_demo.sh
```

Verifica que la API responde a través de Nginx:

```bash
curl http://localhost/actuator/health
```

---

## 6. URLs por rol para la presentación (4 dispositivos)

Reemplaza `<IP_PUBLICA>` por la IP pública de tu VM en Oracle Cloud:

| Integrante | Rol | URL directa |
| :--- | :--- | :--- |
| **Santiago Otero** | Ciudadano / Reportes & SOS | `http://<IP_PUBLICA>/?vista=ciudadano` |
| **Fabian Arroyo** | Central CECOM (Operador) | `http://<IP_PUBLICA>/?vista=central` |
| **Oscar Pacherrez** | Consola Patrullero | `http://<IP_PUBLICA>/?vista=patrulla` |
| **Leonardo Tello** | Gestión, KPIs e IA (DBSCAN / A*) | `http://<IP_PUBLICA>/?vista=gestion` |

---

## Comandos útiles de mantenimiento

```bash
# Ver logs del backend si algo falla
docker logs -f centinela-backend

# Ver consumo de RAM/Swap en tiempo real
docker stats --no-stream

# Reiniciar la base de datos a 0 antes de la sustentación
./scripts/reset_demo.sh
```
