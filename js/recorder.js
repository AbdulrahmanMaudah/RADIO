/**
 * recorder.js - Audio Recording Module
 * Records the currently playing radio stream and saves as a downloadable file
 */

const Recorder = (() => {
    let mediaRecorder = null;
    let recordedChunks = [];
    let isRecording = false;
    let recordingTimer = null;
    let recordingSeconds = 0;
    let audioDestination = null;
    let audioContext = null;
    let sourceNode = null;

    /**
     * Start recording the current audio stream
     */
    function startRecording() {
        if (isRecording) return;

        const audio = Player.getAudioElement();
        if (!audio || !audio.src) {
            if (typeof App !== 'undefined' && App.showToast) {
                App.showToast(I18n.t('selectStation'), 'warning');
            }
            return;
        }

        try {
            // Create audio context for capturing
            if (!audioContext) {
                audioContext = new (window.AudioContext || window.webkitAudioContext)();
            }

            // Resume context if suspended
            if (audioContext.state === 'suspended') {
                audioContext.resume();
            }

            // Create a new source from the audio element
            // We need to capture the audio output
            audioDestination = audioContext.createMediaStreamDestination();

            // Try to create source - may fail if already connected
            try {
                sourceNode = audioContext.createMediaElementSource(audio);
            } catch (e) {
                // Source already created, use existing connection
                // This happens when AudioContext is shared with player
            }

            if (sourceNode) {
                sourceNode.connect(audioDestination);
                sourceNode.connect(audioContext.destination); // Keep audio playing
            }

            // Determine supported MIME type
            const mimeType = getRecordingMimeType();

            // Create MediaRecorder
            mediaRecorder = new MediaRecorder(audioDestination.stream, {
                mimeType: mimeType
            });

            recordedChunks = [];

            mediaRecorder.ondataavailable = (e) => {
                if (e.data.size > 0) {
                    recordedChunks.push(e.data);
                }
            };

            mediaRecorder.onstop = () => {
                saveRecording();
            };

            // Start recording
            mediaRecorder.start(1000); // Collect data every second
            isRecording = true;
            recordingSeconds = 0;

            // Start timer display
            startTimer();
            updateRecordingUI(true);

        } catch (error) {
            console.error('Recording error:', error);
            // Fallback: try to record using captureStream
            try {
                startFallbackRecording();
            } catch (e2) {
                console.error('Fallback recording also failed:', e2);
                if (typeof App !== 'undefined' && App.showToast) {
                    App.showToast('Recording not supported in this browser', 'error');
                }
            }
        }
    }

    /**
     * Fallback recording method using audio element's captureStream
     */
    function startFallbackRecording() {
        const audio = Player.getAudioElement();

        // Try captureStream (works in Chrome/Edge)
        let stream;
        if (audio.captureStream) {
            stream = audio.captureStream();
        } else if (audio.mozCaptureStream) {
            stream = audio.mozCaptureStream();
        } else {
            throw new Error('captureStream not available');
        }

        const mimeType = getRecordingMimeType();
        mediaRecorder = new MediaRecorder(stream, { mimeType });
        recordedChunks = [];

        mediaRecorder.ondataavailable = (e) => {
            if (e.data.size > 0) {
                recordedChunks.push(e.data);
            }
        };

        mediaRecorder.onstop = () => {
            saveRecording();
        };

        mediaRecorder.start(1000);
        isRecording = true;
        recordingSeconds = 0;

        startTimer();
        updateRecordingUI(true);
    }

    /**
     * Stop recording
     */
    function stopRecording() {
        if (!isRecording || !mediaRecorder) return;

        try {
            mediaRecorder.stop();
        } catch (e) {
            console.error('Error stopping recorder:', e);
        }

        isRecording = false;
        stopTimer();
        updateRecordingUI(false);
    }

    /**
     * Save the recorded audio as a downloadable file
     */
    function saveRecording() {
        if (recordedChunks.length === 0) return;

        const mimeType = getRecordingMimeType();
        const ext = mimeType.includes('webm') ? 'webm' : mimeType.includes('ogg') ? 'ogg' : 'mp4';
        const blob = new Blob(recordedChunks, { type: mimeType });
        const url = URL.createObjectURL(blob);

        // Create download link
        const station = Player.getCurrentStation();
        const stationName = station ? station.name.replace(/[^a-zA-Z0-9\u0600-\u06FF ]/g, '_') : 'recording';
        const timestamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
        const filename = `${stationName}_${timestamp}.${ext}`;

        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);

        // Cleanup
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        recordedChunks = [];

        if (typeof App !== 'undefined' && App.showToast) {
            App.showToast(I18n.t('recordingSaved'), 'success');
        }
    }

    /**
     * Get the best supported recording MIME type
     * @returns {string} MIME type
     */
    function getRecordingMimeType() {
        const types = [
            'audio/webm;codecs=opus',
            'audio/webm',
            'audio/ogg;codecs=opus',
            'audio/ogg',
            'audio/mp4'
        ];

        for (const type of types) {
            if (MediaRecorder.isTypeSupported(type)) {
                return type;
            }
        }
        return 'audio/webm'; // Fallback
    }

    /**
     * Start the recording timer
     */
    function startTimer() {
        recordingTimer = setInterval(() => {
            recordingSeconds++;
            updateTimerDisplay();
        }, 1000);
    }

    /**
     * Stop the recording timer
     */
    function stopTimer() {
        if (recordingTimer) {
            clearInterval(recordingTimer);
            recordingTimer = null;
        }
        recordingSeconds = 0;
    }

    /**
     * Update the timer display
     */
    function updateTimerDisplay() {
        const timerEl = document.getElementById('rec-timer');
        if (timerEl) {
            const mins = Math.floor(recordingSeconds / 60).toString().padStart(2, '0');
            const secs = (recordingSeconds % 60).toString().padStart(2, '0');
            timerEl.textContent = `${mins}:${secs}`;
        }
    }

    /**
     * Update recording UI state
     * @param {boolean} recording - Whether recording is active
     */
    function updateRecordingUI(active) {
        const recBtn = document.getElementById('btn-record');
        const recIndicator = document.getElementById('rec-indicator');
        const timerEl = document.getElementById('rec-timer');

        if (recBtn) {
            if (active) {
                recBtn.classList.add('recording');
                recBtn.innerHTML = '<i class="fas fa-stop"></i>';
                recBtn.title = I18n.t('stopRecording');
            } else {
                recBtn.classList.remove('recording');
                recBtn.innerHTML = '<i class="fas fa-circle"></i>';
                recBtn.title = I18n.t('record');
            }
        }

        if (recIndicator) {
            recIndicator.style.display = active ? 'flex' : 'none';
        }

        if (timerEl) {
            timerEl.textContent = active ? '00:00' : '';
        }
    }

    /**
     * Toggle recording state
     */
    function toggleRecording() {
        if (isRecording) {
            stopRecording();
        } else {
            startRecording();
        }
    }

    /**
     * Check if currently recording
     * @returns {boolean}
     */
    function getIsRecording() {
        return isRecording;
    }

    // Public API
    return {
        startRecording,
        stopRecording,
        toggleRecording,
        getIsRecording
    };
})();
