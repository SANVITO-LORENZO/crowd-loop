/**
 * app.js 
 * 
 * This is the central brain of the application. It connects all the other 
 * modules together. 
 * It manages the game loop, tracks the player's score and lives, measures 
 * behavioral data, and updates the screen based on the user's actions.
 */

import { fetchTaskData } from './apiService.js';
import { exportToCSV } from './exporter.js';
import { applyNoise } from './noiseEngine.js';
import { getCrowdBasedPrediction, updateCrowdData } from './crowdModel.js';

// HTML elements for the three main screens
const screenBriefing = document.getElementById('screen-briefing');
const screenArena = document.getElementById('screen-arena');
const screenResearcher = document.getElementById('screen-researcher');

// UI Buttons and interactive elements
const btnStart = document.getElementById('btn-start');
const btnExport = document.getElementById('btn-export');
const optionsContainer = document.getElementById('options-container');
const confidenceContainer = document.getElementById('confidence-container');
const confidenceSlider = document.getElementById('confidence-slider');
const confidenceValue = document.getElementById('confidence-value');
const btnConfirm = document.getElementById('btn-confirm');
const aiAssistantContainer = document.getElementById('ai-assistant-container');
const aiSuggestionText = document.getElementById('ai-suggestion-text');

// Central memory for the current session this will be reset every time a new game starts
const gameState = {
    currentRound: 0,
    correctAnswers: 0,
    lives: 3,
    noiseLevel: 1, 
    // Behavioral telemetry
    reactionTimesMs: [],
    hesitations: [],
    confidenceList: [],
    // Game history for CSV export
    imageUrls: [],
    groundTruths: [],
    userAnswers: [],
    noiseLevelsApplied: [],
    aiSuggestions: [],
    aiFakeConfidences: []
};

// Timer and telemetry tracking variables
let timerInterval;
let roundStartTime;
let currentRoundHesitations = 0;
const TIME_LIMIT = 15.0; // Seconds per image

// Temporary variables for the current round
let currentTaskData = null;
let currentReactionTime = 0;
let currentHesitation = 0;
let selectedAnswer = null;
let currentAiSuggestion = null;
let currentAiFakeConfidence = 0;

// Updates the percentage text on the screen when the user moves the slider
confidenceSlider.addEventListener('input', (e) => {
    confidenceValue.innerText = e.target.value + '%';
});

// Heart icons on the screen based on remaining lives
function renderLives() {
    const livesDisplay = document.getElementById('lives-display');
    let hearts = '';
    for(let i = 0; i < gameState.lives; i++) {
        hearts += '♥'; 
    }
    livesDisplay.innerText = hearts;
}

// Downloads the image in the background before drawing it
function loadImage(url) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = "Anonymous"; 
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("image load failed"));
        img.src = url;
    });
}

// Hides one screen and shows another using CSS classes
function switchScreen(screenToHide, screenToShow) {
    screenToHide.classList.remove('active');
    screenToShow.classList.add('active');
}

/**
 
 * FUNCTION: startTimer
 * Starts a 15-second countdown. 
 */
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
            
            gameState.reactionTimesMs.push(TIME_LIMIT * 1000);
            gameState.hesitations.push(currentRoundHesitations);
            gameState.confidenceList.push("Timeout"); 
            gameState.imageUrls.push(currentTaskData.imageUrl);
            gameState.groundTruths.push(currentTaskData.correctAnswer);
            gameState.userAnswers.push("Timeout");
            gameState.noiseLevelsApplied.push(gameState.noiseLevel);
            gameState.aiSuggestions.push(currentAiSuggestion);
            gameState.aiFakeConfidences.push(currentAiFakeConfidence);
            
            gameState.lives--;
            renderLives();

            if (gameState.lives <= 0) {
                endSession();
            } else {
                startApiLevel(); // Forces the next round
            }
        } else {
            timerDisplay.innerText = timeLeft.toFixed(1) + 's';
        }
    }, 100); 
}

function stopTimer() {
    clearInterval(timerInterval);
}

// How long the user takes to click
function startTelemetry() {
    roundStartTime = performance.now(); 
    currentRoundHesitations = 0;
}

// User clicks I Agree & Start
btnStart.addEventListener('click', () => {
    // Resets all variables for a fresh game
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
    gameState.aiSuggestions = [];
    gameState.aiFakeConfidences = [];
    
    renderLives();
    switchScreen(screenBriefing, screenArena);
    startApiLevel(); // Starts Round 1
});

// User clicks Download Dataset
btnExport.addEventListener('click', () => {
    exportToCSV(gameState);
    setTimeout(() => {
        switchScreen(screenResearcher, screenBriefing);
    }, 500);
});

/**
 * FUNCTION: processAnswerSubmission
 * Finalizes the round. It saves all the collected data to the central memory.
 */
function processAnswerSubmission(answer, confidenceVal) {
    gameState.reactionTimesMs.push(currentReactionTime);
    gameState.hesitations.push(currentHesitation);
    gameState.confidenceList.push(confidenceVal);
    gameState.imageUrls.push(currentTaskData.imageUrl);
    gameState.groundTruths.push(currentTaskData.correctAnswer);
    gameState.userAnswers.push(answer);
    gameState.noiseLevelsApplied.push(gameState.noiseLevel);
    gameState.aiSuggestions.push(currentAiSuggestion);
    gameState.aiFakeConfidences.push(currentAiFakeConfidence);

    const tmp = (answer === currentTaskData.correctAnswer);

    // Sends the performance data to Google Cloud without pausing the game
    updateCrowdData(gameState.noiseLevel, tmp);

    if (tmp) {
        gameState.correctAnswers++;
        // Increases the visual noise every 2 correct answers 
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

// User confirms their explicit confidence level
btnConfirm.addEventListener('click', () => {
    processAnswerSubmission(selectedAnswer, parseInt(confidenceSlider.value));
});

/**
 * FUNCTION: startApiLevel 
 * This function orchestrates a single round. 
 */
async function startApiLevel() {
    stopTimer();

    // Reset UI for the new round
    confidenceContainer.classList.add('hidden');
    aiAssistantContainer.classList.add('hidden');
    optionsContainer.classList.remove('hidden');

    gameState.currentRound++;
    
    document.getElementById('level-display').textContent = 'Round ' + gameState.currentRound;
    document.getElementById('timer-display').textContent = TIME_LIMIT.toFixed(1) + 's';

    const questionText = document.getElementById('task-question');
    const mediaWrapper = document.getElementById('media-wrapper');
    
    // Shows loading text while talking to the API
    questionText.innerText = "Downloading target from API...";
    mediaWrapper.innerHTML = `<p style="color: var(--text-muted); font-weight: bold;">Loading image...</p>`;
    optionsContainer.innerHTML = ''; 

    currentTaskData = await fetchTaskData(); // Downloads Dog or Fox data

    if (!currentTaskData) {
        questionText.innerText = "Error: Could not load task.";
        mediaWrapper.innerHTML = `<p style="color: var(--danger-color);">Network error.</p>`;
        return;
    }

    let imageObj;
    try {
        imageObj = await loadImage(currentTaskData.imageUrl); 
    } catch (error) {
        // If the picture is broken, skips this round and tries again 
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
    
    // Asks the cloud database for the AI suggestion based on past human performance
    aiSuggestionText.innerHTML = `Analyzing cloud telemetry...`;
    aiAssistantContainer.classList.remove('hidden');
    
    const aiPrediction = await getCrowdBasedPrediction(gameState.noiseLevel, currentTaskData.correctAnswer, currentTaskData.wrongAnswer);
    currentAiSuggestion = aiPrediction.suggestion;
    currentAiFakeConfidence = aiPrediction.confidence;

    // Changes the text color based on how confident the AI is Red = unsure Green = sure
    let colorHex = "var(--accent-color)";
    if (currentAiFakeConfidence < 50) colorHex = "var(--danger-color)";
    else if (currentAiFakeConfidence > 85) colorHex = "#16a34a";

    aiSuggestionText.innerHTML = `I am <strong style="color:${colorHex}">${currentAiFakeConfidence}%</strong> sure this is a <strong>${currentAiSuggestion}</strong>.`;
    
    // Creates the Dog and Fox buttons dynamically
    optionsContainer.innerHTML = `
        <button class="option-btn" data-answer="${currentTaskData.correctAnswer}">${currentTaskData.correctAnswer}</button>
        <button class="option-btn" data-answer="${currentTaskData.wrongAnswer}">${currentTaskData.wrongAnswer}</button>
    `;

    // Randomizes the button positions 
    if (Math.random() > 0.5) {
        optionsContainer.appendChild(optionsContainer.firstElementChild);
    }

    startTimer();
    startTelemetry();

    // Adds tracking events to the buttons
    const bottoni = document.querySelectorAll('.option-btn');
    bottoni.forEach(btn => {
        btn.addEventListener('mouseenter', () => {
            currentRoundHesitations++;
        });

        // User clicks an answer
        btn.addEventListener('click', (event) => {
            stopTimer();
            // Calculates total milliseconds since the round started
            currentReactionTime = performance.now() - roundStartTime;
            // First mouse enter doesn't count as a hesitation
            currentHesitation = Math.max(0, currentRoundHesitations - 1);
            selectedAnswer = event.target.getAttribute('data-answer');

            aiAssistantContainer.classList.add('hidden');
            
            const shouldAskConfidence = (gameState.currentRound >= 5) && (Math.random() <= 0.33);

            if (shouldAskConfidence) {
                optionsContainer.classList.add('hidden');
                confidenceContainer.classList.remove('hidden');
                confidenceSlider.value = 50;
                confidenceValue.innerText = '50%';
            } else {
                // If not asking for confidence, finishes the round immediately
                processAnswerSubmission(selectedAnswer, "N/A");
            }
        });
    });
}

/**

 * FUNCTION: endSession
 * Called when lives reach zero.
 */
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