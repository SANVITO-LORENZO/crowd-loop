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

// data from buttons
const btnStart = document.getElementById('btn-start');
const btnExport = document.getElementById('btn-export');

// data to keep track of rounds and scores
const gameState = {
    currentRound: 0,
    totalRounds: 5,
    correctAnswers: 0,
    reactionTimesMs: [],
    hesitations: []
};

// timer configuration
let timerInterval;
let roundStartTime;
let currentRoundHesitations = 0;
const TIME_LIMIT = 15.0; 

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

    // update the timer every 100 milliseconds
    timerInterval = setInterval(() => {
        timeLeft -= 0.1;
        
        if (timeLeft <= 0) {
            timeLeft = 0;
            stopTimer();
            timerDisplay.innerText = "0.0s";
            
            // save timeout telemetry
            gameState.reactionTimesMs.push(TIME_LIMIT * 1000);
            gameState.hesitations.push(currentRoundHesitations);
            
            startApiLevel();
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
    // reset state for a new game
    gameState.currentRound = 0;
    gameState.correctAnswers = 0;
    gameState.reactionTimesMs = [];
    gameState.hesitations = [];
    
    switchScreen(screenBriefing, screenArena);
    // start the real level using API data
    startApiLevel();
});

// after the user clicks download at the end
btnExport.addEventListener('click', () => {
    // trigger the CSV generation
    exportToCSV(gameState);
    
    // reload the interface to start a new session
    switchScreen(screenResearcher, screenBriefing);
});

// core game loop
async function startApiLevel() {
    // clear any running timer before starting a new round
    stopTimer();

    // check if the session is over
    if (gameState.currentRound >= gameState.totalRounds) {
        endSession();
        return;
    }
    gameState.currentRound++;
    
    // update the UI level badge and reset timer display visually
    document.getElementById('level-display').textContent = gameState.currentRound + ' / ' + gameState.totalRounds;
    document.getElementById('timer-display').textContent = TIME_LIMIT.toFixed(1) + 's';

    const questionText = document.getElementById('task-question');
    const optionsContainer = document.getElementById('options-container');
    const mediaWrapper = document.getElementById('media-wrapper');
    
    // loading phase: show a placeholder while waiting for the network
    questionText.innerText = "Downloading image from API...";
    mediaWrapper.innerHTML = `<p style="color: var(--text-muted); font-weight: bold;">Loading image...</p>`;
    optionsContainer.innerHTML = ''; 

    // wait for the API response
    const taskData = await fetchTaskData();

    // network fallback in case the API call fails
    if (!taskData) {
        questionText.innerText = "Error: Could not load task.";
        mediaWrapper.innerHTML = `<p style="color: var(--danger-color);">Network error.</p>`;
        return;
    }

    // load the actual image object into memory for the canvas
    const imageObj = await loadImage(taskData.imageUrl);

    // inject the blank canvas into the DOM
    questionText.innerText = "Simulazione: Is this a Dog or a Muffin?";
    
    mediaWrapper.innerHTML = `
        <canvas id="task-canvas" style="width: 100%; height: 100%; border-radius: 16px;"></canvas>
    `;
    const canvas = document.getElementById('task-canvas');
    
    // apply progressive noise based on the current round
    applyNoise(imageObj, canvas, gameState.currentRound);
    
    // dynamically create the answer buttons based on the Ground Truth
    optionsContainer.innerHTML = `
        <button class="option-btn" data-answer="${taskData.correctAnswer}">${taskData.correctAnswer}</button>
        <button class="option-btn" data-answer="${taskData.wrongAnswer}">${taskData.wrongAnswer}</button>
    `;

    // shuffle buttons randomly
    if (Math.random() > 0.5) {
        optionsContainer.appendChild(optionsContainer.firstElementChild);
    }

    // start the countdown
    startTimer();
    startTelemetry();

    // attach event listeners to the newly created buttons
    const bottoni = document.querySelectorAll('.option-btn');
    bottoni.forEach(btn => {
        
        // track hesitation
        btn.addEventListener('mouseenter', () => {
            currentRoundHesitations++;
        });

        btn.addEventListener('click', (event) => {
            // stop the timer immediately when the user clicks
            stopTimer();

            // calculate and save telemetry
            const reactionTime = performance.now() - roundStartTime;
            gameState.reactionTimesMs.push(reactionTime);
            
            const finalHesitation = Math.max(0, currentRoundHesitations - 1);
            gameState.hesitations.push(finalHesitation);

            const selectedAnswer = event.target.getAttribute('data-answer');
            
            // evaluate the user answer
            if (selectedAnswer === taskData.correctAnswer) {
                gameState.correctAnswers++;
            }

            // start the next round
            startApiLevel();
        });
    });
}

// function to end the session and show results
function endSession() {
    switchScreen(screenArena, screenResearcher);
    
    // global accuracy
    const accuracy = (gameState.correctAnswers / gameState.totalRounds) * 100;
    
    // average reaction time
    const totalReactionTime = gameState.reactionTimesMs.reduce((acc, curr) => acc + curr, 0);
    const avgReactionTime = totalReactionTime / gameState.totalRounds;
    
    // total hesitation
    const totalHesitations = gameState.hesitations.reduce((acc, curr) => acc + curr, 0);
    
    document.getElementById('stat-accuracy').innerText = accuracy + '%';
    document.getElementById('stat-reaction').innerText = Math.round(avgReactionTime) + ' ms';
    document.getElementById('stat-hesitation').innerText = totalHesitations;
}