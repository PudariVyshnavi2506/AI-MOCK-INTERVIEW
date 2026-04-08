const pageType = document.body.dataset.page;

function initIndexPage() {
    const domainCards = document.querySelectorAll('.domain-card');
    const candidateNameInput = document.getElementById('candidateName');
    const startButton = document.getElementById('startInterview');
    let selectedDomain = localStorage.getItem('selectedDomain') || null;

    function updateSelection() {
        domainCards.forEach(card => {
            card.classList.toggle('selected', card.dataset.domain === selectedDomain);
        });
        startButton.disabled = !selectedDomain || candidateNameInput.value.trim().length === 0;
    }

    domainCards.forEach(card => {
        card.addEventListener('click', () => {
            selectedDomain = card.dataset.domain;
            localStorage.setItem('selectedDomain', selectedDomain);
            updateSelection();
        });
    });

    candidateNameInput.addEventListener('input', updateSelection);

    startButton.addEventListener('click', () => {
        const candidateName = candidateNameInput.value.trim();
        if (!candidateName || !selectedDomain) {
            return;
        }
        localStorage.setItem('candidateName', candidateName);
        window.location.href = '/interview';
    });

    updateSelection();
}

function initInterviewPage() {
    const candidateNameDisplay = document.getElementById('candidateNameDisplay');
    const domainDisplay = document.getElementById('domainDisplay');
    const questionText = document.getElementById('questionText');
    const roundBadge = document.getElementById('roundBadge');
    const roundDescription = document.getElementById('roundDescription');
    const timerDisplay = document.getElementById('timerValue');
    const questionNumber = document.getElementById('questionNumber');
    const totalQuestionsDisplay = document.getElementById('totalQuestions');
    const speakButton = document.getElementById('speakButton');
    const submitButton = document.getElementById('submitButton');
    const statusMessage = document.getElementById('statusMessage');
    const transcriptArea = document.getElementById('transcriptArea');
    const webcamVideo = document.getElementById('webcamVideo');
    const resultsSection = document.getElementById('resultsSection');
    const interviewSection = document.getElementById('interviewSection');
    const resultsScore = document.getElementById('resultsScore');
    const resultsRating = document.getElementById('resultsRating');
    const resultsDecisionTitle = document.getElementById('resultsDecisionTitle');
    const resultsDecisionReason = document.getElementById('resultsDecisionReason');
    const resultsFeedback = document.getElementById('resultsFeedback');
    const restartButton = document.getElementById('restartButton');

    const domainNameMap = {
        python: 'Python Developer',
        java: 'Java Developer',
        web: 'Web Development',
        datastructures: 'Data Structures'
    };

    let recognition = null;
    let isRecording = false;
    let transcriptText = '';
    let currentTimer = null;
    let timeRemaining = 30;
    let sessionStarted = false;
    let isSubmitting = false;
    let currentQuestion = null;

    const candidateName = localStorage.getItem('candidateName');
    const selectedDomain = localStorage.getItem('selectedDomain');

    if (!candidateName || !selectedDomain) {
        window.location.href = '/';
        return;
    }

    candidateNameDisplay.textContent = candidateName;
    domainDisplay.textContent = domainNameMap[selectedDomain] || selectedDomain;

    function setStatus(message, statusClass = '') {
        statusMessage.textContent = message;
        statusMessage.className = 'status-message';
        if (statusClass) {
            statusMessage.classList.add(statusClass);
        }
    }

    function resetTranscript() {
        transcriptText = '';
        transcriptArea.textContent = '';
        submitButton.disabled = true;
    }

    function updateTranscript(value = '') {
        transcriptArea.textContent = value || transcriptText;
        submitButton.disabled = transcriptText.trim().length === 0;
    }

    function setTimer(value) {
        timeRemaining = value;
        timerDisplay.textContent = timeRemaining;
        if (timeRemaining <= 10) {
            timerDisplay.parentElement.classList.add('timer-warning');
        } else {
            timerDisplay.parentElement.classList.remove('timer-warning');
        }
    }

    function stopTimer() {
        if (currentTimer) {
            clearInterval(currentTimer);
            currentTimer = null;
        }
    }

    function startTimer(duration) {
        stopTimer();
        setTimer(duration);
        currentTimer = setInterval(() => {
            timeRemaining -= 1;
            setTimer(timeRemaining);
            if (timeRemaining <= 0) {
                stopTimer();
                if (isRecording) {
                    stopRecording();
                }
                submitAnswer();
            }
        }, 1000);
    }

    function configureSpeechRecognition() {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            setStatus('Speech recognition is not supported in this browser. Use Chrome.', 'error');
            speakButton.disabled = true;
            submitButton.disabled = true;
            return;
        }

        recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.lang = 'en-US';

        recognition.onstart = () => {
            isRecording = true;
            speakButton.textContent = 'Stop Speaking';
            speakButton.classList.add('listening');
            setStatus('Listening... speak your answer clearly.', 'listening');
        };

        recognition.onresult = (event) => {
            let interimTranscript = '';
            for (let i = event.resultIndex; i < event.results.length; i += 1) {
                const transcript = event.results[i][0].transcript;
                if (event.results[i].isFinal) {
                    transcriptText += transcript + ' ';
                } else {
                    interimTranscript += transcript;
                }
            }
            updateTranscript(transcriptText + interimTranscript);
        };

        recognition.onerror = (event) => {
            console.error('Speech error:', event.error);
            setStatus('Microphone error: ' + event.error, 'error');
            stopRecording();
        };

        recognition.onend = () => {
            if (isRecording) {
                stopRecording();
                if (transcriptText.trim().length > 2) {
                    submitAnswer();
                } else {
                    setStatus('No speech detected. Try again.', 'error');
                }
            }
        };
    }

    function startRecording() {
        if (!recognition || isSubmitting) {
            return;
        }
        resetTranscript();
        try {
            recognition.start();
        } catch (error) {
            console.error('Speech start error:', error);
            setStatus('Could not start microphone. Please refresh and allow access.', 'error');
        }
    }

    function stopRecording() {
        if (!recognition || !isRecording) {
            return;
        }
        recognition.stop();
        isRecording = false;
        speakButton.textContent = 'Start Speaking';
        speakButton.classList.remove('listening');
    }

    function toggleRecording() {
        if (isRecording) {
            stopRecording();
        } else {
            startRecording();
        }
    }

    async function loadWebcam() {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
            webcamVideo.srcObject = stream;
            webcamVideo.play();
        } catch (error) {
            console.error('Webcam error:', error);
            setStatus('Camera access denied. Allow webcam and microphone.', 'error');
        }
    }

    async function startInterview() {
        try {
            const response = await fetch('/start_interview', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ candidate_name: candidateName, domain: selectedDomain })
            });
            const data = await response.json();
            if (!data.success) {
                throw new Error(data.error || 'Unable to start interview.');
            }
            sessionStarted = true;
            resetTranscript();
            loadNextQuestion();
        } catch (error) {
            console.error('Start interview error:', error);
            setStatus('Unable to start interview: ' + error.message, 'error');
        }
    }

    async function loadNextQuestion() {
        if (!sessionStarted || isSubmitting) {
            return;
        }
        try {
            const response = await fetch('/next_question');
            const data = await response.json();
            if (!data.success) {
                throw new Error(data.error || 'Unable to load question.');
            }
            if (data.interview_complete) {
                showResults();
                return;
            }
            currentQuestion = data;
            questionText.textContent = data.question;
            roundBadge.textContent = data.round_name;
            roundDescription.textContent = data.round_description;
            questionNumber.textContent = `Question ${data.question_number}`;
            totalQuestionsDisplay.textContent = `${data.total_questions} total`;
            resetTranscript();
            setTimer(data.time_limit || 30);
            setStatus('Press Start Speaking when you are ready.', 'default');
            startTimer(data.time_limit || 30);
        } catch (error) {
            console.error('Load question error:', error);
            setStatus('Could not load question: ' + error.message, 'error');
        }
    }

    async function submitAnswer() {
        if (isSubmitting || !currentQuestion) {
            return;
        }
        isSubmitting = true;
        stopTimer();
        stopRecording();

        const payload = {
            answer: transcriptText.trim(),
            time_taken: 30 - timeRemaining
        };
        setStatus('Submitting your answer...', 'processing');

        try {
            const response = await fetch('/submit_answer', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await response.json();
            if (!data.success) {
                throw new Error(data.error || 'Submit failed.');
            }
            if (data.interview_complete) {
                showResults();
                return;
            }
            setStatus(`Answer submitted. Score: ${data.score}. Loading next question...`, 'processing');
            setTimeout(() => {
                isSubmitting = false;
                loadNextQuestion();
            }, 1200);
        } catch (error) {
            console.error('Submit error:', error);
            setStatus('Submit failed: ' + error.message, 'error');
            isSubmitting = false;
            startTimer(timeRemaining || 10);
        }
    }

    async function showResults() {
        try {
            const response = await fetch('/results');
            const data = await response.json();
            if (!data.success) {
                throw new Error(data.error || 'Unable to load results.');
            }
            interviewSection.classList.add('hidden');
            resultsSection.classList.remove('hidden');
            resultsScore.textContent = Math.round(data.total_score);
            resultsRating.textContent = data.rating || data.feedback.rating;
            resultsDecisionTitle.textContent = data.decision_status || 'Decision';
            resultsDecisionReason.textContent = data.decision_reason || 'No decision reason provided.';
            const feedbackItems = [
                ...data.feedback.strengths,
                ...data.feedback.suggestions,
                data.feedback.domain_specific_tips
            ].filter(Boolean);
            resultsFeedback.innerHTML = feedbackItems.map(item => `<li>${item}</li>`).join('');
            setStatus('Interview complete! ' + (data.decision_status ? data.decision_status + ' based on your score.' : ''), 'success');
        } catch (error) {
            console.error('Results error:', error);
            setStatus('Error loading results: ' + error.message, 'error');
        }
    }

    restartButton.addEventListener('click', () => {
        localStorage.removeItem('candidateName');
        localStorage.removeItem('selectedDomain');
        window.location.href = '/';
    });

    speakButton.addEventListener('click', toggleRecording);
    submitButton.addEventListener('click', submitAnswer);

    configureSpeechRecognition();
    loadWebcam();
    startInterview();
}

window.addEventListener('DOMContentLoaded', () => {
    if (pageType === 'index') {
        initIndexPage();
    }
    if (pageType === 'interview') {
        initInterviewPage();
    }
});
