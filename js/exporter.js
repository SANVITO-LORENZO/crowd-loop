// export the telemetry data as a CSV file
export function exportToCSV(gameState) {
    try {
        // Aggiunte le colonne cruciali per l'addestramento AI
        let csvContent = "Round,Image_URL,Ground_Truth,User_Answer,Noise_Level,ReactionTime_ms,Hesitation_Switches,Confidence_%\n";
        
        // robust fallback for round count
        const rounds = gameState.currentRound || gameState.reactionTimesMs.length;
        
        for (let i = 0; i < rounds; i++) {
            const roundNumber = i + 1;
            
            // Dati AI
            const url = gameState.imageUrls[i] || "N/A";
            const truth = gameState.groundTruths[i] || "N/A";
            const answer = gameState.userAnswers[i] || "N/A";
            const noise = gameState.noiseLevelsApplied[i] || 1;
            
            // Dati Comportamentali
            const reactionTime = Math.round(gameState.reactionTimesMs[i]) || 0;
            const hesitation = gameState.hesitations[i] || 0;
            
            let confidence = 0;
            if (gameState.confidenceList && gameState.confidenceList[i] !== undefined) {
                confidence = gameState.confidenceList[i];
            }
            
            // concatenazione sicura
            csvContent += `${roundNumber},${url},${truth},${answer},${noise},${reactionTime},${hesitation},${confidence}\n`;
        }
        
        // create a blob object representing the data as a CSV file
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        
        // create a temporary link to trigger the download
        const link = document.createElement("a");
        const urlObj = URL.createObjectURL(blob);
        
        link.setAttribute("href", urlObj);
        link.setAttribute("download", "crowdloop_telemetry.csv");
        link.style.display = 'none';
        document.body.appendChild(link);
        
        // force the download
        link.click();
        
        // clean up
        document.body.removeChild(link);
        URL.revokeObjectURL(urlObj);
        
    } catch (error) {
        console.error("CSV Export failed:", error);
    }
}