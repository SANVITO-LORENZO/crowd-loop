// data from screen
const screenBriefing = document.getElementById('screen-briefing');
const screenArena = document.getElementById('screen-arena');
const screenResearcher = document.getElementById('screen-researcher');

// data from buttons
const btnStart = document.getElementById('btn-start');
const btnExport = document.getElementById('btn-export');

// function to switch between screens
function switchScreen(screenToHide, screenToShow) {
    screenToHide.classList.remove('active');
    screenToShow.classList.add('active');
}

// after the user clicks I Agree & Start
btnStart.addEventListener('click', () => {
    switchScreen(screenBriefing, screenArena);
    //for now, we start a fake level to test the flow
    avviaLivelloDiTest();
});

// after the user clicks download at the end
btnExport.addEventListener('click', () => {
    alert("coming soon: export data as CSV");
    // reload the page to start a new session
    switchScreen(screenResearcher, screenBriefing);
});

//fake level
function avviaLivelloDiTest() {
    const questionText = document.getElementById('task-question');
    const optionsContainer = document.getElementById('options-container');
    
    questionText.innerText = "Simulazione: Is this a Chihuahua or a Muffin?";
    
    // create example buttons for the user to click
    optionsContainer.innerHTML = `
        <button class="option-btn">Chihuahua</button>
        <button class="option-btn">Muffin</button>
    `;

    // add event listeners to the buttons to switch to the researcher view
    const bottoni = document.querySelectorAll('.option-btn');
    bottoni.forEach(btn => {
        btn.addEventListener('click', () => {
            switchScreen(screenArena, screenResearcher);
        });
    });
}