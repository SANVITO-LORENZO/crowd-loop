// export the telemetry data as a CSV file
export function exportToCSV(gameState) {
    let csvContent = "Round,ReactionTime_ms,Hesitation_Switches\n";
    
    // updated to use currentRound for endless survival mode
    for (let i = 0; i < gameState.currentRound; i++) {
        const roundNumber = i + 1;
        const reactionTime = Math.round(gameState.reactionTimesMs[i]) || 0;
        const hesitation = gameState.hesitations[i] || 0;
        csvContent += roundNumber + "," + reactionTime + "," + hesitation + "\n";
    }
    
    // create a blob object representing the data as a CSV file
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    
    // create a temporary link to trigger the download
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    
    link.setAttribute("href", url);
    link.setAttribute("download", "crowdloop_telemetry.csv");
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}