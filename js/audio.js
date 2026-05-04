/* =============================================
   AUDIO.JS — Audio Controller Module
   =============================================
   Web Audio API orqali tovushlarni boshqaradi.
   Brauzer autoplay siyosatini hisobga oladi —
   AudioContext faqat START tugmasi bosilganda
   yaratiladi / resume qilinadi.
   ============================================= */

const AudioController = (function () {
    'use strict';

    /** @type {AudioContext|null} */
    let ctx = null;

    /** @type {GainNode|null} */
    let masterGain = null;

    /** Barcha yuklangan ovozlar { key: AudioBuffer } */
    const buffers = {};

    /** Ovoz balandligi (0..1) */
    let volume = 0.5;

    /** Hozir ovoz o'chirilganmi */
    let muted = false;

    // ------------------------------------------
    // INITIALIZATION
    // Brauzer autoplay siyosati tufayli AudioContext
    // faqat foydalanuvchi bilan interaksiya paytida
    // yaratilishi kerak (masalan, START tugmasi)
    // ------------------------------------------

    /**
     * AudioContext yaratish yoki mavjudini resume qilish.
     * Bu funksiya START tugmasi bosilganda chaqiriladi.
     * @returns {AudioContext}
     */
    function init() {
        if (!ctx) {
            ctx = new (window.AudioContext || window.webkitAudioContext)();
            masterGain = ctx.createGain();
            masterGain.gain.value = volume;
            masterGain.connect(ctx.destination);

            // AssetManager ga ham ulash
            AssetManager.setAudioContext(ctx);

            console.log('[AudioController] AudioContext yaratildi, state:', ctx.state);
        }

        // Agar suspended bo'lsa, resume qilish
        if (ctx.state === 'suspended') {
            ctx.resume().then(() => {
                console.log('[AudioController] AudioContext resumed');
            });
        }

        // Protsedural ovozlarni generatsiya qilish
        _generateAllSounds();

        return ctx;
    }

    // ------------------------------------------
    // PROCEDURAL SOUND GENERATION
    // Tashqi audio faylla kerak emas — ovozlar
    // Web Audio API orqali yaratiladi
    // ------------------------------------------

    /**
     * Barcha o'yin ovozlarini protsedural ravishda yaratadi.
     */
    function _generateAllSounds() {
        if (!ctx) return;

        // O'q ovozi — qisqa, yuqori chastotali "pew"
        _generateShootSound();

        // Portlash ovozi — past chastotali "boom"
        _generateExplosionSound();

        // Harakat ovozi — dvigatel guvillashi
        _generateMoveSound();

        // O'q devorga tegishi — "tink"
        _generateHitWallSound();

        // Bonus olish
        _generatePowerUpSound();

        // Game over
        _generateGameOverSound();

        // Stage clear
        _generateStageClearSound();

        console.log('[AudioController] Protsedural ovozlar yaratildi');
    }

    /** O'q uzish ovozi */
    function _generateShootSound() {
        const duration = 0.15;
        const sr = ctx.sampleRate;
        const buffer = ctx.createBuffer(1, sr * duration, sr);
        const data = buffer.getChannelData(0);

        for (let i = 0; i < data.length; i++) {
            const t = i / sr;
            // Chastota pastga tushuvchi sinus to'lqin
            const freq = 800 - (t / duration) * 500;
            data[i] = Math.sin(2 * Math.PI * freq * t) * (1 - t / duration) * 0.4;
        }
        buffers['shoot'] = buffer;
    }

    /** Portlash ovozi */
    function _generateExplosionSound() {
        const duration = 0.5;
        const sr = ctx.sampleRate;
        const buffer = ctx.createBuffer(1, sr * duration, sr);
        const data = buffer.getChannelData(0);

        for (let i = 0; i < data.length; i++) {
            const t = i / sr;
            const envelope = Math.exp(-t * 6);
            // Noise + past chastotali sinus
            const noise = (Math.random() * 2 - 1) * 0.6;
            const bass = Math.sin(2 * Math.PI * 60 * t) * 0.8;
            data[i] = (noise + bass) * envelope * 0.5;
        }
        buffers['explosion'] = buffer;
    }

    /** Harakat (dvigatel) ovozi */
    function _generateMoveSound() {
        const duration = 0.2;
        const sr = ctx.sampleRate;
        const buffer = ctx.createBuffer(1, sr * duration, sr);
        const data = buffer.getChannelData(0);

        for (let i = 0; i < data.length; i++) {
            const t = i / sr;
            // Past chastotali titroq
            data[i] = Math.sin(2 * Math.PI * 40 * t) * 0.15 +
                       Math.sin(2 * Math.PI * 80 * t) * 0.08;
        }
        buffers['move'] = buffer;
    }

    /** Devorga tegish ovozi */
    function _generateHitWallSound() {
        const duration = 0.1;
        const sr = ctx.sampleRate;
        const buffer = ctx.createBuffer(1, sr * duration, sr);
        const data = buffer.getChannelData(0);

        for (let i = 0; i < data.length; i++) {
            const t = i / sr;
            data[i] = Math.sin(2 * Math.PI * 400 * t) * Math.exp(-t * 30) * 0.3;
        }
        buffers['hit_wall'] = buffer;
    }

    /** Power-up olish ovozi */
    function _generatePowerUpSound() {
        const duration = 0.4;
        const sr = ctx.sampleRate;
        const buffer = ctx.createBuffer(1, sr * duration, sr);
        const data = buffer.getChannelData(0);

        for (let i = 0; i < data.length; i++) {
            const t = i / sr;
            // Chastota ko'tarilib boruvchi arpedjio
            const freq = 400 + (t / duration) * 800;
            data[i] = Math.sin(2 * Math.PI * freq * t) * (1 - t / duration * 0.5) * 0.3;
        }
        buffers['powerup'] = buffer;
    }

    /** Game over ovozi */
    function _generateGameOverSound() {
        const duration = 1.0;
        const sr = ctx.sampleRate;
        const buffer = ctx.createBuffer(1, sr * duration, sr);
        const data = buffer.getChannelData(0);

        for (let i = 0; i < data.length; i++) {
            const t = i / sr;
            const freq = 300 - (t / duration) * 200;
            data[i] = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 2) * 0.4;
        }
        buffers['gameover'] = buffer;
    }

    /** Stage clear ovozi */
    function _generateStageClearSound() {
        const duration = 0.8;
        const sr = ctx.sampleRate;
        const buffer = ctx.createBuffer(1, sr * duration, sr);
        const data = buffer.getChannelData(0);

        for (let i = 0; i < data.length; i++) {
            const t = i / sr;
            // Yuqoriga ko'tariluvchi ikkita harmonik
            const f1 = 500 + (t / duration) * 500;
            const f2 = 750 + (t / duration) * 500;
            data[i] = (Math.sin(2 * Math.PI * f1 * t) + Math.sin(2 * Math.PI * f2 * t) * 0.5) *
                       (1 - t / duration) * 0.25;
        }
        buffers['stage_clear'] = buffer;
    }

    // ------------------------------------------
    // PLAYBACK
    // ------------------------------------------

    /**
     * Ovoz ijro etish.
     * @param {string} key — buffers kalit nomi
     * @param {number} [vol=1] — nisbiy balandlik (0..1)
     */
    function play(key, vol = 1) {
        if (!ctx || muted || !buffers[key]) return;

        const source = ctx.createBufferSource();
        source.buffer = buffers[key];

        const gainNode = ctx.createGain();
        gainNode.gain.value = vol;
        source.connect(gainNode);
        gainNode.connect(masterGain);

        source.start(0);
    }

    /**
     * Master ovoz balandligini o'rnatish.
     * @param {number} v — 0..1
     */
    function setVolume(v) {
        volume = Math.max(0, Math.min(1, v));
        if (masterGain) {
            masterGain.gain.value = muted ? 0 : volume;
        }
    }

    /** Ovozni o'chirish / yoqish */
    function toggleMute() {
        muted = !muted;
        if (masterGain) {
            masterGain.gain.value = muted ? 0 : volume;
        }
        return muted;
    }

    /** AudioContext ni to'xtatish */
    function suspend() {
        if (ctx && ctx.state === 'running') {
            ctx.suspend();
        }
    }

    /** AudioContext ni davom ettirish */
    function resume() {
        if (ctx && ctx.state === 'suspended') {
            ctx.resume();
        }
    }

    // ------------------------------------------
    // PUBLIC API
    // ------------------------------------------
    return {
        init,
        play,
        setVolume,
        toggleMute,
        suspend,
        resume,
    };
})();
