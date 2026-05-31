# VotaDemo 🏛️⚖️
### Plataforma de Votación Democrática Virtual

---

## Archivos
```
voting-app/
├── index.html   ← Estructura principal
├── styles.css   ← Diseño completo
├── app.js       ← Lógica de la app
└── README.md    ← Esta guía
```

---

## Cómo usar

### 1. Panel de Administrador
1. Ve a **Panel Admin** en la navegación superior
2. Configura el **tiempo de votación** (minutos y segundos)
3. Agrega **candidatos**: sube su foto, nombre, partido y propuesta
4. Haz clic en **"Iniciar Jornada Electoral"**

### 2. Votantes
1. Ve a la sección **Votar**
2. Selecciona tu candidato en el tarjetón
3. Confirma tu voto (solo se puede votar una vez por dispositivo)

### 3. Resultados
- Al terminar el tiempo, se inicia automáticamente la **pantalla de resultados dramática**:
  - Animación de conteo de votos
  - Revelación de candidatos de menor a mayor (estilo Kahoot/podio)
  - Spotlight del ganador con fuegos artificiales

---

## Despliegue en Servidor

### Opción A — GitHub Pages (gratis)
1. Crea un repositorio en [github.com](https://github.com)
2. Sube los 3 archivos (`index.html`, `styles.css`, `app.js`)
3. Ve a **Settings → Pages → Branch: main** → Save
4. Tu URL: `https://tuusuario.github.io/nombre-repo`

### Opción B — Netlify (gratis, drag & drop)
1. Entra a [netlify.com](https://netlify.com) y crea cuenta
2. Arrastra la carpeta `voting-app` al panel de Netlify
3. ¡Listo! Obtienes una URL pública al instante

### Opción C — Vercel (gratis)
```bash
npm install -g vercel
cd voting-app
vercel
```

### Opción D — Servidor propio (Nginx/Apache)
Copia los 3 archivos a la carpeta raíz del servidor web:
```
/var/www/html/voting-app/
```
Accede en: `http://tu-servidor/voting-app/`

---

## Notas Técnicas
- **Sin backend**: toda la lógica corre en el navegador
- **localStorage**: persiste el estado entre recargas de página
- **Sin dependencias externas** (excepto Google Fonts)
- Funciona en Chrome, Firefox, Safari, Edge
- Responsivo para móvil y escritorio

---

## Para múltiples dispositivos votando simultáneamente
Actualmente la app guarda datos en `localStorage` del navegador (local).
Para votaciones con múltiples dispositivos en red, se recomienda integrar un backend ligero:
- **Firebase Realtime Database** (gratuito, sin servidor)
- **Supabase** (PostgreSQL gratuito)
- Ejemplo de integración disponible bajo solicitud

---

*"La soberanía reside esencialmente en el pueblo." — Principio Democrático Universal*
