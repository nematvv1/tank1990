# 🎮 Tank 1990 — Battle City

Classic NES Battle City o'yinining HTML5 + Electron remake versiyasi.

## O'ynash

### 🌐 Web versiya (GitHub Pages)
[**tank-1990 ni o'ynash →**](https://SIZNING_USERNAME.github.io/tank-1990)

### 🖥️ Desktop versiya (Windows / Mac / Linux)
[**Releases sahifasidan yuklab oling →**](../../releases)

---

## Boshqaruv

| Tugma | Harakat |
|-------|---------|
| `↑ ↓ ← →` | Harakat |
| `SPACE` | O'q uzish |
| `P` | Pauza |

---

## Ishga tushirish (ishlab chiquvchilar uchun)

### Talablar
- [Node.js](https://nodejs.org) 18+

### O'rnatish
```bash
git clone https://github.com/SIZNING_USERNAME/tank-1990.git
cd tank-1990
npm install
```

### Desktop (Electron) ishga tushirish
```bash
npm start
```

### Web versiya
`index.html` faylini brauzerda oching — boshqa hech narsa kerak emas.

### Build (tarqatish uchun)
```bash
# Windows (.exe)
npm run build:win

# macOS (.dmg)
npm run build:mac

# Linux (.AppImage)
npm run build:linux
```

Build fayllari `dist/` papkasida paydo bo'ladi.

---

## Texnologiyalar

- **HTML5 Canvas** — grafika
- **Web Audio API** — protsedural ovozlar (tashqi fayl kerak emas)
- **Vanilla JavaScript** — hech qanday framework yo'q
- **Electron** — desktop app

---

## Loyiha tuzilmasi

```
tank-1990/
├── index.html        # Asosiy sahifa
├── style.css         # Stil
├── electron.js       # Electron kirish nuqtasi
├── package.json      # npm konfiguratsiya
├── js/
│   ├── assets.js     # Asset boshqaruvchi
│   ├── audio.js      # Ovoz kontrolleri
│   ├── bullet.js     # O'qlar logikasi
│   ├── game.js       # O'yin holati
│   ├── map.js        # Xarita va grid
│   ├── tank.js       # Tank logikasi
│   └── main.js       # Game loop
└── assets/           # Ikonalar (ixtiyoriy)
```

---

## Litsenziya

MIT © 2026
