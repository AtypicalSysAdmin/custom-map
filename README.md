# GeoDrawer 🗺️

A modern, fast, and secure interactive map drawing, routing, and pin-marking web application built with **React**, **TypeScript**, **Leaflet**, and **Vite**.

GeoDrawer enables users to draw custom travel paths, drop custom markers with notes, measure route distances in real-time, search global locations, and export/import route libraries—all with complete client-side privacy.

---

## ✨ Features

- **Custom Path Drawing**: Click to draw multi-segment routes with real-time Haversine distance calculation in both kilometers and miles.
- **Location Pins & Notes**: Drop custom-colored pins anywhere on the map with custom labels and detailed notes.
- **Live Location Search**: Autocomplete geocoding powered by OpenStreetMap Nominatim with debounced requests and automatic request cancellation.
- **Style Controls**: Customize stroke color (with hex presets and custom color picker) and line thickness (2px–12px).
- **100% Client-Side Privacy**: All route data and markers are stored strictly in the user's browser `localStorage`. No accounts, no backend tracking, no third-party telemetry.
- **Import & Export**: Backup your routes to JSON files and import them anytime.
- **Print Friendly**: Built-in print styling optimized for printing maps and route sheets.

---

## 🔒 Security Hardening

GeoDrawer is engineered with security best practices for public deployment:

- **XSS Defense**: Strict sanitization and validation on all user inputs, colors, and coordinates before rendering inside Leaflet `DivIcon` DOM structures.
- **Schema & Prototype Pollution Protection**: JSON imports and `localStorage` inputs undergo strict schema validation, rejecting malicious keys (`__proto__`, `constructor`) and corrupted coordinate arrays.
- **Zero Runtime CDN Dependencies**: All Leaflet marker icons and shadow assets are bundled directly into the application distribution rather than fetched from external CDNs.
- **Strict Content Security Policy (CSP)**: The production server enforces CSP rules restricting connections strictly to OpenStreetMap tile servers (`*.tile.openstreetmap.org`), Nominatim geocoding (`nominatim.openstreetmap.org`), and Google Fonts.
- **Production HTTP Security Headers**:
  - `Content-Security-Policy`
  - `X-Frame-Options: DENY`
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
  - `Cross-Origin-Opener-Policy: same-origin`
- **Unprivileged Container**: Runs on `nginxinc/nginx-unprivileged:alpine` as non-root user `nginx` (UID 101) on port `8080`, ideal for Google Cloud Run, AWS ECS, Azure Container Apps, and Kubernetes.
- **Health Check Endpoint**: Built-in `/healthz` endpoint for container orchestrators and load balancers.

---

## 🚀 Quick Start

### Prerequisites
- Node.js 20+
- npm 10+

### Local Development

1. **Clone the repository:**
   ```bash
   git clone https://github.com/your-username/custom-map.git
   cd custom-map
   ```

2. **Install dependencies:**
   ```bash
   npm ci
   ```

3. **Run local dev server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:5173](http://localhost:5173) in your browser.

4. **Run security unit tests:**
   ```bash
   npm test
   ```

5. **Run linter:**
   ```bash
   npm run lint
   ```

6. **Build for production:**
   ```bash
   npm run build
   ```

---

## 🐳 Running with Docker

GeoDrawer includes a multi-stage `Dockerfile` and `docker-compose.yml`.

### Using Docker Compose
```bash
docker compose up --build -d
```
Access the application at [http://localhost:8080](http://localhost:8080).

To verify the container health:
```bash
curl http://localhost:8080/healthz
```

### Using Docker CLI
```bash
# Build the image
docker build -t geodrawer:latest .

# Run the container (listening on port 8080)
docker run -d -p 8080:8080 --name geodrawer geodrawer:latest
```

---

## 🌐 Deploying to Container Platforms

The container is designed to run in any container runtime:

- **Google Cloud Run**: Port `8080`, unprivileged user supported out of the box.
- **AWS App Runner / ECS**: Expose port `8080`, health check path `/healthz`.
- **Kubernetes**: Configure liveness/readiness probes to `/healthz` on port `8080`.
- **Render / Railway / Fly.io**: Automatically detects `Dockerfile` and exposes port `8080`.

---

## 📄 License

This project is open source and available under the [MIT License](LICENSE).

---

## 🗺️ Attribution

Map tiles & geocoding data provided by [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.
