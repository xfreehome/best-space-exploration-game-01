
import { CANVAS_W, CANVAS_H } from './config.js';
import { createWorld, stepWorld } from './world.js';
import { computeCamera, renderGame } from './render.js';
import { createInput, readGameInput } from './input.js';
import { createAudio } from './audio.js';

window.addEventListener('DOMContentLoaded', async () => {
    const canvas = document.getElementById('game');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    // Parse URL parameters for seed and screenshot staging
    const params = new URLSearchParams(window.location.search);
    const seedParam = parseInt(params.get('seed'), 10);
    const seed = isNaN(seedParam) ? 1 : seedParam;
    const shotName = params.get('shot');

    const audio = createAudio();
    const input = createInput(canvas);
    input.attach();

    // Ensure audio context on user interaction
    const unlockAudio = () => {
        audio.ensure();
        window.removeEventListener('keydown', unlockAudio);
        window.removeEventListener('click', unlockAudio);
    };
    window.addEventListener('keydown', unlockAudio);
    window.addEventListener('click', unlockAudio);

    // Screenshot mode ?shot=...
    if (shotName) {
        try {
            const { stageShot } = await import('./shots.js');
            const state = stageShot(shotName, seed);
            window.__starlight = { state };

            let visualTime = 0;
            const shotLoop = (now) => {
                visualTime = now * 0.001;
                ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
                const camera = computeCamera(state);
                const view = {
                    thrusting: false,
                    time: visualTime,
                    camera,
                    bestTimeMs: null
                };
                renderGame(ctx, state, view);
                requestAnimationFrame(shotLoop);
            };
            requestAnimationFrame(shotLoop);
            return;
        } catch (e) {
            console.error('Failed to stage shot:', e);
        }
    }

    // Live Game Mode
    const state = createWorld(seed);
    window.__starlight = { state };

    let pendingStart = false;
    let visualTime = 0;
    let lastTime = performance.now();
    let wasMuted = audio.muted;

    // Canvas click handling for title screen or nav target
    canvas.addEventListener('click', () => {
        audio.ensure();
        if (state.screen === 'title') {
            pendingStart = true;
        }
    });

    // Auto-pause on window blur if playing
    window.addEventListener('blur', () => {
        if (state.screen === 'play') {
            state.paused = true;
        }
    });

    const bestStorageKey = 'starlight-survey-best-ms';
    let prevScreen = state.screen;

    const gameLoop = (now) => {
        const dtReal = (now - lastTime) * 0.001;
        lastTime = now;
        const dt = Math.min(Math.max(dtReal, 0), 0.05);
        visualTime += dt;

        // Read standard game input
        const camera = computeCamera(state);
        const gameInput = readGameInput(input, camera);

        // Inject pending start trigger if title screen clicked
        if (pendingStart) {
            gameInput.startPressed = true;
            pendingStart = false;
        }

        // Mute key toggle (KeyM)
        const isMutedNow = input.keys && input.keys.has('KeyM');
        if (isMutedNow && !wasMuted) {
            audio.toggleMuted();
            wasMuted = true;
        } else if (!isMutedNow) {
            wasMuted = false;
        }

        // Step simulation
        stepWorld(state, gameInput, dt);

        // Handle audio triggers from events
        if (state.events && state.events.length > 0) {
            for (const ev of state.events) {
                audio.playEvent(ev);
            }
        }

        // Check victory best time tracking
        let bestTimeMs = null;
        try {
            const stored = localStorage.getItem(bestStorageKey);
            if (stored !== null) bestTimeMs = parseInt(stored, 10);
        } catch (e) {
            // ignore storage errors
        }

        if (state.screen === 'victory' && prevScreen !== 'victory') {
            const currentRunTime = state.time * 1000;
            if (bestTimeMs === null || currentRunTime < bestTimeMs) {
                bestTimeMs = currentRunTime;
                try {
                    localStorage.setItem(bestStorageKey, bestTimeMs.toString());
                } catch (e) {
                    // ignore storage errors
                }
            }
        }
        prevScreen = state.screen;

        // Render pass
        ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
        const currentCamera = computeCamera(state);
        const thrusting = gameInput.up || gameInput.down || gameInput.left || gameInput.right || state.navTarget !== null;
        
        const view = {
            thrusting,
            time: visualTime,
            camera: currentCamera,
            bestTimeMs
        };

        renderGame(ctx, state, view);

        requestAnimationFrame(gameLoop);
    };

    requestAnimationFrame(gameLoop);
});
