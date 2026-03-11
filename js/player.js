/**
 * player.js - Audio Player Module
 * Handles audio streaming, playback controls, and UI updates
 */

const Player = (() => {
    // Audio element for streaming
    const audio = new Audio();
    audio.crossOrigin = 'anonymous';
    audio.preload = 'none';

    // Player state
    let currentStation = null;
    let isPlaying = false;
    let audioContext = null;
    let analyser = null;
    let sourceNode = null;

    /**
     * Initialize player with DOM references
     */
    function init() {
        // Set initial volume from localStorage or default 80%
        const savedVolume = localStorage.getItem('radio_volume');
        audio.volume = savedVolume ? parseFloat(savedVolume) : 0.8;

        // Audio event listeners
        audio.addEventListener('playing', onPlaying);
        audio.addEventListener('pause', onPaused);
        audio.addEventListener('error', onError);
        audio.addEventListener('waiting', onBuffering);
        audio.addEventListener('canplay', onCanPlay);
    }

    /**
     * Play a radio station
     * @param {object} station - Station object from API
     */
    async function play(station) {
        if (!station || !station.url_resolved) {
            console.error('Invalid station or missing URL');
            return;
        }

        // Stop current playback
        stop();

        currentStation = station;
        isPlaying = true;

        // Update UI before loading
        updatePlayerUI(station);
        showPlayerBar();
        setPlayerState('buffering');

        try {
            audio.src = station.url_resolved;
            await audio.play();
            // Register click with API for stats
            RadioAPI.clickStation(station.stationuuid);
        } catch (error) {
            console.error('Playback error:', error);
            setPlayerState('error');
            showToast(I18n.t('errorPlaying'), 'error');
        }
    }

    /**
     * Stop playback
     */
    function stop() {
        audio.pause();
        audio.src = '';
        isPlaying = false;
        setPlayerState('stopped');
    }

    /**
     * Toggle play/pause
     */
    function toggle() {
        if (isPlaying) {
            stop();
        } else if (currentStation) {
            play(currentStation);
        }
    }

    /**
     * Set volume level
     * @param {number} level - Volume from 0 to 1
     */
    function setVolume(level) {
        audio.volume = Math.max(0, Math.min(1, level));
        localStorage.setItem('radio_volume', audio.volume);
        updateVolumeUI();
    }

    /**
     * Get current volume
     * @returns {number} Current volume (0-1)
     */
    function getVolume() {
        return audio.volume;
    }

    /**
     * Get the audio element (needed for recorder)
     * @returns {HTMLAudioElement}
     */
    function getAudioElement() {
        return audio;
    }

    /**
     * Get current station
     * @returns {object|null}
     */
    function getCurrentStation() {
        return currentStation;
    }

    /**
     * Check if currently playing
     * @returns {boolean}
     */
    function getIsPlaying() {
        return isPlaying;
    }

    // ---- Audio Context for visualization ----

    /**
     * Initialize Web Audio API context for visualizations
     */
    function initAudioContext() {
        if (audioContext) return;
        try {
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
            sourceNode = audioContext.createMediaElementSource(audio);
            analyser = audioContext.createAnalyser();
            analyser.fftSize = 256;
            sourceNode.connect(analyser);
            analyser.connect(audioContext.destination);
        } catch (e) {
            console.warn('AudioContext not available:', e);
        }
    }

    /**
     * Get frequency data for visualization
     * @returns {Uint8Array|null}
     */
    function getFrequencyData() {
        if (!analyser) return null;
        const data = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(data);
        return data;
    }

    // ---- Event Handlers ----

    function onPlaying() {
        isPlaying = true;
        setPlayerState('playing');
    }

    function onPaused() {
        if (!audio.src) {
            setPlayerState('stopped');
        }
    }

    function onError(e) {
        console.error('Audio error:', e);
        isPlaying = false;
        setPlayerState('error');
    }

    function onBuffering() {
        setPlayerState('buffering');
    }

    function onCanPlay() {
        if (isPlaying) {
            setPlayerState('playing');
        }
    }

    // ---- UI Update Functions ----

    /**
     * Update the player bar UI with station info
     */
    function updatePlayerUI(station) {
        const nameEl = document.getElementById('player-station-name');
        const infoEl = document.getElementById('player-station-info');
        const imgEl = document.getElementById('player-station-img');

        if (nameEl) nameEl.textContent = station.name || 'Unknown Station';
        if (infoEl) {
            const parts = [];
            if (station.country) parts.push(station.country);
            if (station.tags) parts.push(station.tags.split(',')[0]);
            if (station.bitrate) parts.push(station.bitrate + ' ' + I18n.t('kbps'));
            infoEl.textContent = parts.join(' • ');
        }
        if (imgEl) {
            if (station.favicon && station.favicon.trim()) {
                imgEl.src = station.favicon;
                imgEl.onerror = () => {
                    imgEl.src = '';
                    imgEl.style.display = 'none';
                    imgEl.parentElement.querySelector('.player-icon-fallback').style.display = 'flex';
                };
                imgEl.style.display = 'block';
                const fallback = imgEl.parentElement.querySelector('.player-icon-fallback');
                if (fallback) fallback.style.display = 'none';
            } else {
                imgEl.style.display = 'none';
                const fallback = imgEl.parentElement.querySelector('.player-icon-fallback');
                if (fallback) fallback.style.display = 'flex';
            }
        }

        // Highlight active station card
        document.querySelectorAll('.station-card').forEach(card => {
            card.classList.remove('active');
            if (card.dataset.stationId === station.stationuuid) {
                card.classList.add('active');
            }
        });
    }

    /**
     * Show the player bar
     */
    function showPlayerBar() {
        const bar = document.getElementById('player-bar');
        if (bar) {
            bar.classList.add('visible');
        }
    }

    /**
     * Set visual player state
     * @param {string} state - 'playing', 'stopped', 'buffering', 'error'
     */
    function setPlayerState(state) {
        const playBtn = document.getElementById('btn-play');
        const stopBtn = document.getElementById('btn-stop');
        const eqBars = document.getElementById('eq-bars');
        const statusDot = document.getElementById('player-status-dot');

        if (playBtn) {
            if (state === 'playing') {
                playBtn.innerHTML = '<i class="fas fa-pause"></i>';
                playBtn.title = I18n.t('stop');
            } else {
                playBtn.innerHTML = '<i class="fas fa-play"></i>';
                playBtn.title = I18n.t('play');
            }
        }

        if (eqBars) {
            eqBars.classList.toggle('active', state === 'playing');
        }

        if (statusDot) {
            statusDot.className = 'status-dot ' + state;
        }

        // Update buffering indicator
        const bufferEl = document.getElementById('player-buffering');
        if (bufferEl) {
            bufferEl.style.display = state === 'buffering' ? 'block' : 'none';
        }
    }

    /**
     * Update volume slider UI
     */
    function updateVolumeUI() {
        const slider = document.getElementById('volume-slider');
        if (slider) {
            slider.value = audio.volume * 100;
        }
        const icon = document.getElementById('volume-icon');
        if (icon) {
            if (audio.volume === 0) {
                icon.className = 'fas fa-volume-mute';
            } else if (audio.volume < 0.5) {
                icon.className = 'fas fa-volume-down';
            } else {
                icon.className = 'fas fa-volume-up';
            }
        }
    }

    /**
     * Show a toast notification
     */
    function showToast(msg, type = 'info') {
        // Delegate to app.js toast system
        if (typeof App !== 'undefined' && App.showToast) {
            App.showToast(msg, type);
        }
    }

    // Public API
    return {
        init,
        play,
        stop,
        toggle,
        setVolume,
        getVolume,
        getAudioElement,
        getCurrentStation,
        getIsPlaying,
        initAudioContext,
        getFrequencyData,
        updateVolumeUI,
        showPlayerBar
    };
})();
