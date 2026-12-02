// import the fetch function from API module
import { fetchTaskData } from './apiService.js';
// import the CSV exporter function
import { exportToCSV } from './exporter.js';
// import the visual perturbation engine
import { applyNoise } from './noiseEngine.js';

// data from screen 
const screenBriefing = document.getElementById('screen-briefing');
const screenArena = document.getElementById('screen-arena');
const screenResearcher = document.getElementById('screen-researcher');

// data from buttons and UI
const btnStart = document.getElementById('btn-start');
const btnExport = document.getElementById('btn-export');
const optionsContainer = document.getElementById('options-container');
const confidenceContainer = document.getElementById('confidence-container');
const confidenceSlider = document.getElementById('confidence-slider');
const confidenceValue = document.getElementById('confidence-value');
const btnConfirm = document.getElementById('btn-confirm');

// data to keep track of survival, scores, and AI telemetry
const gameState = {
    currentRound: 0,
    correctAnswers: 0,
    lives: 3,
    noiseLevel: 1, 
    reactionTimesMs: [],
    hesitations: [],
    confidenceList: [],
    imageUrls: [],
    groundTruths: [],
    userAnswers: [],
    noiseLevelsApplied: []
};

// timer configuration
let timerInterval;
let roundStartTime;
let currentRoundHesitations = 0;
const TIME_LIMIT = 15.0; 

// temporary variables for the two-step evaluation
let currentTaskData = null;
let currentReactionTime = 0;
let currentHesitation = 0;
let selectedAnswer = null;

// slider visual update
confidenceSlider.addEventListener('input', (e) => {
    confidenceValue.innerText = e.target.value + '%';
});

// helper to render the lives
function renderLives() {
    const livesDisplay = document.getElementById('lives-display');
    let hearts = '';
    for(let i = 0; i < gameState.lives; i++) {
        hearts += '♥'; 
    }
    livesDisplay.innerText = hearts;
}

// helper to load image asynchronously before drawing on canvas
function loadImage(url) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = "Anonymous";
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("image load failed"));
        img.src = url;
    });
}

// function to switch between screens dynamically 
function switchScreen(screenToHide, screenToShow) {
    screenToHide.classList.remove('active');
    screenToShow.classList.add('active');
}

// function to start the countdown
function startTimer() {
    let timeLeft = TIME_LIMIT;
    const timerDisplay = document.getElementById('timer-display');
    timerDisplay.innerText = timeLeft.toFixed(1) + 's';

    timerInterval = setInterval(() => {
        timeLeft -= 0.1;
        
        if (timeLeft <= 0) {
            timeLeft = 0;
            stopTimer();
            timerDisplay.innerText = "0.0s";
            
            // save timeout telemetry
            gameState.reactionTimesMs.push(TIME_LIMIT * 1000);
            gameState.hesitations.push(currentRoundHesitations);
            gameState.confidenceList.push("Timeout"); 
            
            // save AI data for the missed image
            gameState.imageUrls.push(currentTaskData.imageUrl);
            gameState.groundTruths.push(currentTaskData.correctAnswer);
            gameState.userAnswers.push("Timeout");
            gameState.noiseLevelsApplied.push(gameState.noiseLevel);
            
            // lose a life on timeout
            gameState.lives--;
            renderLives();

            if (gameState.lives <= 0) {
                endSession();
            } else {
                startApiLevel();
            }
        } else {
            timerDisplay.innerText = timeLeft.toFixed(1) + 's';
        }
    }, 100); 
}

// function to stop the countdown
function stopTimer() {
    clearInterval(timerInterval);
}

// function to start tracking behavioral data
function startTelemetry() {
    roundStartTime = performance.now(); 
    currentRoundHesitations = 0;
}

// after the user clicks I Agree & Start
btnStart.addEventListener('click', () => {
    // reset state for a new endless game
    gameState.currentRound = 0;
    gameState.correctAnswers = 0;
    gameState.lives = 3;
    gameState.noiseLevel = 1;
    gameState.reactionTimesMs = [];
    gameState.hesitations = [];
    gameState.confidenceList = [];
    
    gameState.imageUrls = [];
    gameState.groundTruths = [];
    gameState.userAnswers = [];
    gameState.noiseLevelsApplied = [];
    
    renderLives();
    switchScreen(screenBriefing, screenArena);
    startApiLevel();
});

// after the user clicks download at the end
btnExport.addEventListener('click', () => {
    exportToCSV(gameState);
    
    setTimeout(() => {
        switchScreen(screenResearcher, screenBriefing);
    }, 500);
});

// --- CENTRALIZED LOGIC TO PROCESS ANSWERS ---
function processAnswerSubmission(answer, confidenceVal) {
    // push all collected behavioral telemetry
    gameState.reactionTimesMs.push(currentReactionTime);
    gameState.hesitations.push(currentHesitation);
    gameState.confidenceList.push(confidenceVal);

    // push all AI tracking data
    gameState.imageUrls.push(currentTaskData.imageUrl);
    gameState.groundTruths.push(currentTaskData.correctAnswer);
    gameState.userAnswers.push(answer);
    gameState.noiseLevelsApplied.push(gameState.noiseLevel);

    // evaluate the user answer and manage dynamic difficulty
    if (answer === currentTaskData.correctAnswer) {
        gameState.correctAnswers++;
        if (gameState.correctAnswers % 2 === 0 && gameState.noiseLevel < 5) {
            gameState.noiseLevel++;
        }
    } else {
        gameState.lives--;
        renderLives();
    }

    if (gameState.lives <= 0) {
        endSession();
    } else {
        startApiLevel(); 
    }
}

// confirm button logic
btnConfirm.addEventListener('click', () => {
    processAnswerSubmission(selectedAnswer, parseInt(confidenceSlider.value));
});

// core game loop
async function startApiLevel() {
    stopTimer();

    confidenceContainer.classList.add('hidden');
    optionsContainer.classList.remove('hidden');

    gameState.currentRound++;
    
    document.getElementById('level-display').textContent = 'Round ' + gameState.currentRound;
    document.getElementById('timer-display').textContent = TIME_LIMIT.toFixed(1) + 's';

    const questionText = document.getElementById('task-question');
    const mediaWrapper = document.getElementById('media-wrapper');
    
    questionText.innerText = "Downloading target from API...";
    mediaWrapper.innerHTML = `<p style="color: var(--text-muted); font-weight: bold;">Loading image...</p>`;
    optionsContainer.innerHTML = ''; 

    currentTaskData = await fetchTaskData();

    if (!currentTaskData) {
        questionText.innerText = "Error: Could not load task.";
        mediaWrapper.innerHTML = `<p style="color: var(--danger-color);">Network error.</p>`;
        return;
    }

    let imageObj;
    try {
        imageObj = await loadImage(currentTaskData.imageUrl);
    } catch (error) {
        console.warn("CORS block or image error, fetching a new one...");
        gameState.currentRound--;
        startApiLevel();
        return;
    }

    questionText.innerText = "Simulazione: Is this a Dog or a Fox?";
    
    mediaWrapper.innerHTML = `
        <canvas id="task-canvas" style="width: 100%; height: 100%; border-radius: 16px;"></canvas>
    `;
    const canvas = document.getElementById('task-canvas');
    
    applyNoise(imageObj, canvas, gameState.noiseLevel);
    
    optionsContainer.innerHTML = `
        <button class="option-btn" data-answer="${currentTaskData.correctAnswer}">${currentTaskData.correctAnswer}</button>
        <button class="option-btn" data-answer="${currentTaskData.wrongAnswer}">${currentTaskData.wrongAnswer}</button>
    `;

    if (Math.random() > 0.5) {
        optionsContainer.appendChild(optionsContainer.firstElementChild);
    }

    startTimer();
    startTelemetry();

    const bottoni = document.querySelectorAll('.option-btn');
    bottoni.forEach(btn => {
        
        btn.addEventListener('mouseenter', () => {
            currentRoundHesitations++;
        });

        btn.addEventListener('click', (event) => {
            stopTimer();

            currentReactionTime = performance.now() - roundStartTime;
            currentHesitation = Math.max(0, currentRoundHesitations - 1);
            selectedAnswer = event.target.getAttribute('data-answer');

            const shouldAskConfidence = (gameState.currentRound >= 5) && (Math.random() <= 0.33);

            if (shouldAskConfidence) {
                optionsContainer.classList.add('hidden');
                confidenceContainer.classList.remove('hidden');
                
                confidenceSlider.value = 50;
                confidenceValue.innerText = '50%';
            } else {
                processAnswerSubmission(selectedAnswer, "N/A");
            }
        });
    });
}

function endSession() {
    switchScreen(screenArena, screenResearcher);
    
    const actualRounds = gameState.currentRound;
    let accuracy = 0;
    if (actualRounds > 0) {
        accuracy = (gameState.correctAnswers / actualRounds) * 100;
    }
    
    const totalReactionTime = gameState.reactionTimesMs.reduce((acc, curr) => acc + curr, 0);
    let avgReactionTime = 0;
    if (actualRounds > 0) {
        avgReactionTime = totalReactionTime / actualRounds;
    }
    
    const totalHesitations = gameState.hesitations.reduce((acc, curr) => acc + curr, 0);
    
    document.getElementById('stat-accuracy').innerText = accuracy.toFixed(1) + '%';
    document.getElementById('stat-reaction').innerText = Math.round(avgReactionTime) + ' ms';
    document.getElementById('stat-hesitation').innerText = totalHesitations;
}