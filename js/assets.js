/* =============================================
   ASSETS.JS — Asset Loader & Placeholder System
   =============================================
   Tasvirlar va tovushlarni yuklash.
   Agar resurs yuklanmasa, "placeholder" (rangli
   geometrik shakllar) avtomatik ishlatiladi.
   ============================================= */

const AssetManager = (function () {
    'use strict';

    // ------------------------------------------
    // Yuklangan resurslarni saqlash xaritalari
    // ------------------------------------------
    const images = {};   // { kalit: HTMLImageElement | HTMLCanvasElement }
    const sounds = {};   // { kalit: AudioBuffer }
    let audioCtx = null; // Web Audio API konteksti (audio.js dan olinadi)

    // ------------------------------------------
    // PLACEHOLDER GENERATOR
    // Rasm yuklanmasa, Canvas orqali rangli
    // kvadrat/shakl chizib qaytaradi
    // ------------------------------------------
    const PLACEHOLDER_COLORS = {
        // Tanklar
        'tank_player_up':    '#2ecc71',
        'tank_player_down':  '#2ecc71',
        'tank_player_left':  '#2ecc71',
        'tank_player_right': '#2ecc71',
        'tank_enemy_up':     '#e74c3c',
        'tank_enemy_down':   '#e74c3c',
        'tank_enemy_left':   '#e74c3c',
        'tank_enemy_right':  '#e74c3c',
        // Xarita elementlari
        'tile_brick':        '#b5651d',
        'tile_steel':        '#95a5a6',
        'tile_water':        '#3498db',
        'tile_trees':        '#27ae60',
        'tile_ice':          '#aed6f1',
        'tile_empty':        '#000000',
        // Boshqa
        'bullet':            '#f0c040',
        'explosion':         '#e67e22',
        'base':              '#f0c040',
        'powerup_star':      '#f1c40f',
        'powerup_shield':    '#3498db',
    };

    /**
     * Berilgan o'lcham va rangda placeholder canvas yaratadi.
     * Tank uchun oddiy tank shakli, bullet uchun kichik doira,
     * tile uchun to'ldirilgan kvadrat chiziladi.
     */
    function createPlaceholder(key, size) {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const color = PLACEHOLDER_COLORS[key] || '#888';

        if (key.startsWith('tank_')) {
            // Tank — soddalashtirilgan tank shakli
            _drawPlaceholderTank(ctx, size, color, key);
        } else if (key === 'bullet') {
            // O'q — kichik doira
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(size / 2, size / 2, size / 4, 0, Math.PI * 2);
            ctx.fill();
        } else if (key === 'explosion') {
            // Portlash — yulduz shakli
            _drawExplosion(ctx, size, color);
        } else if (key === 'base') {
            // Baza (Eagle) — oltin uy shakli
            _drawBase(ctx, size, color);
        } else {
            // Oddiy tile — to'ldirilgan kvadrat + chegara
            ctx.fillStyle = color;
            ctx.fillRect(0, 0, size, size);
            ctx.strokeStyle = 'rgba(255,255,255,0.1)';
            ctx.lineWidth = 1;
            ctx.strokeRect(0, 0, size, size);

            // Brick uchun grid chiziqlar
            if (key === 'tile_brick') {
                ctx.strokeStyle = 'rgba(0,0,0,0.3)';
                ctx.lineWidth = 1;
                for (let i = 0; i < size; i += size / 4) {
                    ctx.beginPath();
                    ctx.moveTo(0, i);
                    ctx.lineTo(size, i);
                    ctx.stroke();
                }
                for (let i = 0; i < size; i += size / 2) {
                    ctx.beginPath();
                    ctx.moveTo(i, 0);
                    ctx.lineTo(i, size);
                    ctx.stroke();
                }
            }
            // Steel uchun diagonallar
            if (key === 'tile_steel') {
                ctx.strokeStyle = 'rgba(255,255,255,0.15)';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(size, size);
                ctx.moveTo(size, 0);
                ctx.lineTo(0, size);
                ctx.stroke();
            }
            // Water uchun to'lqin chiziqlari
            if (key === 'tile_water') {
                ctx.strokeStyle = 'rgba(255,255,255,0.2)';
                ctx.lineWidth = 2;
                for (let y = size * 0.3; y < size; y += size * 0.3) {
                    ctx.beginPath();
                    ctx.moveTo(0, y);
                    ctx.bezierCurveTo(size * 0.3, y - 4, size * 0.6, y + 4, size, y);
                    ctx.stroke();
                }
            }
            // Trees uchun yashil barglari
            if (key === 'tile_trees') {
                ctx.fillStyle = 'rgba(0,80,0,0.6)';
                for (let i = 0; i < 5; i++) {
                    const cx = (Math.sin(i * 2.5) * 0.3 + 0.5) * size;
                    const cy = (Math.cos(i * 1.7) * 0.3 + 0.5) * size;
                    ctx.beginPath();
                    ctx.arc(cx, cy, size * 0.22, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }

        return canvas;
    }

    /** Tank placeholder chizish — yo'nalishga qarab turret aylantiriladi */
    function _drawPlaceholderTank(ctx, s, color, key) {
        ctx.save();
        ctx.translate(s / 2, s / 2);

        // Yo'nalishga qarab aylantirish
        const dir = key.split('_').pop();
        const rotations = { up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 };
        ctx.rotate(rotations[dir] || 0);

        const half = s / 2;

        // Tank tanasi
        ctx.fillStyle = color;
        ctx.fillRect(-half * 0.7, -half * 0.6, half * 1.4, half * 1.2);

        // Gusenitsalar (chapda va o'ngda)
        ctx.fillStyle = shadeColor(color, -30);
        ctx.fillRect(-half * 0.85, -half * 0.7, half * 0.2, half * 1.4);
        ctx.fillRect(half * 0.65, -half * 0.7, half * 0.2, half * 1.4);

        // Turret (stvolli)
        ctx.fillStyle = shadeColor(color, 20);
        ctx.fillRect(-half * 0.12, -half * 0.9, half * 0.24, half * 0.6);

        // Bashnya (dome)
        ctx.beginPath();
        ctx.arc(0, 0, half * 0.3, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    /** Portlash (yulduz) placeholder */
    function _drawExplosion(ctx, s, color) {
        ctx.save();
        ctx.translate(s / 2, s / 2);
        ctx.fillStyle = color;
        const spikes = 8;
        const outerR = s * 0.45;
        const innerR = s * 0.2;
        ctx.beginPath();
        for (let i = 0; i < spikes * 2; i++) {
            const r = i % 2 === 0 ? outerR : innerR;
            const angle = (Math.PI / spikes) * i - Math.PI / 2;
            ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    /** Baza (Eagle) placeholder */
    function _drawBase(ctx, s, color) {
        ctx.fillStyle = color;
        // Uy shakli
        ctx.beginPath();
        ctx.moveTo(s * 0.5, s * 0.1);
        ctx.lineTo(s * 0.9, s * 0.5);
        ctx.lineTo(s * 0.9, s * 0.9);
        ctx.lineTo(s * 0.1, s * 0.9);
        ctx.lineTo(s * 0.1, s * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#8a6000';
        ctx.lineWidth = 2;
        ctx.stroke();
    }

    /** Rangni ochroq/to'qroq qilish uchun yordamchi */
    function shadeColor(hex, percent) {
        const num = parseInt(hex.replace('#', ''), 16);
        const r = Math.min(255, Math.max(0, (num >> 16) + percent));
        const g = Math.min(255, Math.max(0, ((num >> 8) & 0x00FF) + percent));
        const b = Math.min(255, Math.max(0, (num & 0x0000FF) + percent));
        return `rgb(${r},${g},${b})`;
    }

    // ------------------------------------------
    // PUBLIC API
    // ------------------------------------------

    /**
     * Rasm yuklash. Yuklanmasa, placeholder qaytariladi.
     * @param {string} key — noyob kalit nomi
     * @param {string} src — rasm URL/path
     * @param {number} [size=40] — placeholder o'lchami
     * @returns {Promise<HTMLImageElement|HTMLCanvasElement>}
     */
    function loadImage(key, src, size = 40) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
                images[key] = img;
                resolve(img);
            };
            img.onerror = () => {
                console.warn(`[AssetManager] Rasm yuklanmadi: "${key}" → placeholder ishlatilmoqda`);
                images[key] = createPlaceholder(key, size);
                resolve(images[key]);
            };
            img.src = src;
        });
    }

    /**
     * Barcha kerakli rasmlarni bir vaqtda yuklash.
     * Hozircha placeholder tizim ishlaydi — rasmlar keyinroq qo'shiladi.
     * @param {number} cellSize — katak o'lchami
     */
    function loadAllPlaceholders(cellSize) {
        Object.keys(PLACEHOLDER_COLORS).forEach((key) => {
            if (!images[key]) {
                images[key] = createPlaceholder(key, cellSize);
            }
        });
        console.log('[AssetManager] Barcha placeholderlar yaratildi.');
    }

    /**
     * Yuklangan rasmni olish. Agar mavjud bo'lmasa, on-the-fly placeholder.
     * @param {string} key
     * @param {number} [size=40]
     * @returns {HTMLImageElement|HTMLCanvasElement}
     */
    function getImage(key, size = 40) {
        if (!images[key]) {
            images[key] = createPlaceholder(key, size);
        }
        return images[key];
    }

    /**
     * Web Audio API kontekstini saqlash (audio.js dan chaqiriladi)
     */
    function setAudioContext(ctx) {
        audioCtx = ctx;
    }

    function getAudioContext() {
        return audioCtx;
    }

    return {
        loadImage,
        loadAllPlaceholders,
        getImage,
        setAudioContext,
        getAudioContext,
        createPlaceholder,
    };
})();
