const pageType = document.body.dataset.page;

function setActivePage(pageName) {
    document.body.dataset.page = pageName;
}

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
        localStorage.setItem('selectedDomain', selectedDomain);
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
    let currentQuestion = null;
    let questionIndex = 0;
    let totalQuestions = 0;
    let sessionStarted = false;
    let isSubmitting = false;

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

    function updateTranscript(displayValue = '') {
        transcriptArea.textContent = displayValue || transcriptText;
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
            setStatus('Speech recognition is not supported in this browser. Use Chrome with microphone access.', 'error');
            speakButton.disabled = true;
            return;
        }

        recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.lang = 'en-US';

        recognition.onstart = () => {
            setStatus('Listening... Speak clearly into your microphone.', 'listening');
            isRecording = true;
            speakButton.textContent = 'Stop Speaking';
            speakButton.classList.add('listening');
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
            console.log("Speech recognition ended");
            if (isRecording) {
                console.log("Stopping recording, transcript length:", transcriptText.length);
                stopRecording();
                if (transcriptText.trim().length > 5) {
                    console.log("Transcript has enough content, auto-submitting");
                    submitAnswer();
                } else {
                    console.log("Transcript too short, asking for retry");
                    setStatus('No speech detected. Press Start Speaking to try again.', 'error');
                }
            }
        };
    }

    async function startRecording() {
        if (!recognition || isSubmitting) {
            return;
        }
        resetTranscript();
        recognition.start();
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
            setStatus('Unable to access camera. Allow camera and microphone permissions.', 'error');
        }
    }

    async function startInterview() {
        try {
            const payload = { candidate_name: candidateName, domain: selectedDomain };
            console.log("Starting interview with:", payload);
            const response = await fetch('/start_interview', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            console.log("Response status:", response.status);
            const result = await response.json();
            console.log("Response data:", result);
            if (!result.success) {
                throw new Error(result.error || 'Failed to start interview session.');
            }
            sessionStarted = true;
            questionIndex = 0;
            totalQuestions = result.total_questions;
            console.log("Interview started. Total questions:", totalQuestions);
            await loadNextQuestion();
        } catch (error) {
            console.error("Interview start error:", error);
            setStatus('Unable to start the interview. Error: ' + error.message, 'error');
        }
    }

    async function loadNextQuestion() {
        if (!sessionStarted || isSubmitting) {
            console.warn("Cannot load question: sessionStarted=" + sessionStarted + ", isSubmitting=" + isSubmitting);
            return;
        }
        try {
            console.log("Loading next question...");
            const response = await fetch('/next_question');
            const data = await response.json();
            console.log("Question response:", data);
            if (!data.success) {
                throw new Error(data.error || 'Unable to fetch next question.');
            }
            if (data.interview_complete) {
                console.log("Interview complete, showing results");
                await showResults();
                return;
            }
            currentQuestion = data;
            questionText.textContent = data.question;
            roundBadge.textContent = data.round_name;
            roundDescription.textContent = data.round_description;
            questionNumber.textContent = `Question ${data.question_number}`;
            totalQuestionsDisplay.textContent = `${data.total_questions} total`;
            setTimer(data.time_limit || 30);
            resetTranscript();
            setStatus('Press Start Speaking when you are ready.', 'default');
            startTimer(data.time_limit || 30);
            console.log("Question loaded successfully");
        } catch (error) {
            console.error('Next question error:', error);
            setStatus('Could not load the next question. Check console.', 'error');
        }
    }

    async function submitAnswer() {
        if (isSubmitting || !currentQuestion) {
            console.warn("Cannot submit: isSubmitting=" + isSubmitting + ", hasQuestion=" + !!currentQuestion);
            return;
        }
        isSubmitting = true;
        stopTimer();
        stopRecording();
        const spokenText = transcriptText.trim();
        const timeTaken = 30 - timeRemaining;
        console.log("Submitting answer:", { spokenText, timeTaken });
        setStatus('Submitting your answer...', 'processing');

        try {
            const response = await fetch('/submit_answer', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    answer: spokenText,
                    time_taken: timeTaken
                })
            });
            const data = await response.json();
            console.log("Submit response:", data);
            if (!data.success) {
                throw new Error(data.error || 'Submission failed.');
            }
            console.log("Answer score:", data.score);
            if (data.interview_complete) {
                console.log("All questions answered, showing results");
                await showResults();
                return;
            }
            setStatus('Answer submitted! Score: ' + Math.round(data.score) + '. Loading next question...', 'processing');
            setTimeout(() => {
                isSubmitting = false;
                loadNextQuestion();
            }, 1500);
        } catch (error) {
            console.error('Submit answer error:', error);
            setStatus('Unable to submit answer. Error: ' + error.message, 'error');
            isSubmitting = false;
            startTimer(timeRemaining || 10);
        }
    }

    async function showResults() {
        try {
            console.log("Fetching final results...");
            const response = await fetch('/results');
            const data = await response.json();
            console.log("Results data:", data);
            if (!data.success) {
                throw new Error(data.error || 'Unable to load results.');
            }
            console.log("Showing results. Total score:", data.total_score);
            interviewSection.classList.add('hidden');
            resultsSection.classList.remove('hidden');
            resultsScore.textContent = Math.round(data.total_score);
            resultsRating.textContent = data.feedback.rating || 'Excellent';
            const feedbackList = [
                ...data.feedback.strengths,
                ...data.feedback.suggestions,
                data.feedback.domain_specific_tips
            ].filter(Boolean);
            resultsFeedback.innerHTML = feedbackList.map(item => `<li>${item}</li>`).join('');
            setStatus('Interview complete! Final score: ' + Math.round(data.total_score), 'success');
        } catch (error) {
            console.error('Results error:', error);
            setStatus('Failed to load results. Error: ' + error.message, 'error');
        }
    }

    restartButton.addEventListener('click', () => {
        localStorage.removeItem('candidateName');
        localStorage.removeItem('selectedDomain');
        window.location.href = '/';
    });

    speakButton.addEventListener('click', toggleRecording);
    submitButton.addEventListener('click', () => {
        if (!submitButton.disabled) {
            submitAnswer();
        }
    });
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
