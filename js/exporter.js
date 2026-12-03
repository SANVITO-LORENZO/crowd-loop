/**
 * FUNCTION: exportToCSV
 * 
 * This function takes the game's internal data gameState and converts it into 
 * a downloadable CSV file. It builds a table where each 
 * row represents a game round, saving all the player's actions, the AI's behavior, 
 * and the telemetry data.
 * Finally, it forces the browser to download the file to the user's computer.
 * 
 * INPUTS:
 * - gameState (object): The central memory of the game, containing all the arrays 
 *   with the data collected during the session.
 */
export function exportToCSV(gameState) {
    try {
        // Creates the header row of the CSV file with the names of the columns
        let csvContent = "Round,Image_URL,Ground_Truth,AI_Suggestion,AI_Confidence_%,User_Answer,Noise_Level,ReactionTime_ms,Hesitation_Switches,Confidence_%\n";
        
        // Finds out how many rounds the user actually played
        const rounds = gameState.currentRound || gameState.reactionTimesMs.length;
        
        // Loops through each round to extract and format the data row by row
        for (let i = 0; i < rounds; i++) {
            const roundNumber = i + 1;
            
            const url = gameState.imageUrls[i] || "N/A";
            const truth = gameState.groundTruths[i] || "N/A";
            const aiSugg = gameState.aiSuggestions[i] || "N/A";
            const aiConf = gameState.aiFakeConfidences[i] || 0;
            const answer = gameState.userAnswers[i] || "N/A";
            const noise = gameState.noiseLevelsApplied[i] || 1;
            
            // Extracts player data
            const reactionTime = Math.round(gameState.reactionTimesMs[i]) || 0;
            const hesitation = gameState.hesitations[i] || 0;
            
            // Extracts explicit confidence
            let confidence = 0;
            if (gameState.confidenceList && gameState.confidenceList[i] !== undefined) {
                confidence = gameState.confidenceList[i];
            }
            
            csvContent += `${roundNumber},${url},${truth},${aiSugg},${aiConf},${answer},${noise},${reactionTime},${hesitation},${confidence}\n`;
        }
        
        // Packages the string into a Blob
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement("a");
        const urlObj = URL.createObjectURL(blob);
        
        link.setAttribute("href", urlObj);
        link.setAttribute("download", "crowdloop_telemetry.csv"); // Sets the downloaded file name
        link.style.display = 'none';
        
        // Adds the hidden link to the web page, clicks it to start the download, then removes it
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        // Cleans up the temporary URL to free up browser memory
        URL.revokeObjectURL(urlObj);
        
    } catch (error) {
        console.error("CSV Export failed:", error);
    }
}