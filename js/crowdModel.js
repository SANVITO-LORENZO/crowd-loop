/**
 * crowdModel.js
 
 * This module handles the connection with the Firestore cloud database (Firebase).
 * It works as the "historical brain" of the game, using a "Wisdom of the Crowd" 
 * mechanic. 
 * 
 * This file does two things:
 * 1. Write to the database: Saves player performance (how many times a level 
 *    was played and how many times players guessed right).
 * 2. Read from the database: Calculates the historical accuracy of a level to 
 *    generate an AI suggestion. If the crowd failed often, the AI gets confused 
 *    (hallucinates) and gives wrong and unsure suggestions.
 */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-app.js";
import { getFirestore, doc, getDoc, setDoc, increment } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js";

// Firebase database configuration and initialization with project keys
const firebaseConfig = {
    apiKey: "AIzaSyCCJXHqn7TFxgHnXAIcxA3tdYJVdpXzR8Q",
    authDomain: "crowdloop-ff821.firebaseapp.com",
    projectId: "crowdloop-ff821",
    storageBucket: "crowdloop-ff821.firebasestorage.app",
    messagingSenderId: "167673797442",
    appId: "1:167673797442:web:e472a1d6c69fb648d746db",
    measurementId: "G-WEFSY0DF50"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

/**
 * FUNCTION: updateCrowdData

 * Updates the cloud database with the results of a single round.
 * It uses Firebase's `increment` function to add data in real-time without 
 * needing to read old data first.
 * i think this way in better because it prevents conflicts if multiple users play.
 * 
 * INPUTS:
 * - noiseLevel (number): The difficulty level just played (1/2/3/....).
 * - isCorrect (boolean): true if the player guessed right, false if wrong.
 */
export async function updateCrowdData(noiseLevel, isCorrect) {
    try {
        const docRef = doc(db, "ai_history", `level_${noiseLevel}`);
        
        const updates = {};
        updates.attempts = increment(1); // Always adds 1 to the total attempts count
        updates.correct = increment(0);  // Starting base for correct answers

        if (isCorrect) {
            updates.correct = increment(1); // If the guess is right, adds 1 to correct answers
        }

        const options = {};
        options.merge = true; // If the document doesn't exist it creates it (ex. first time playing this level) 
        await setDoc(docRef, updates, options);
        
        console.log(`Cloud DB Updated for Level ${noiseLevel}`);
    } catch (error) {
        console.error("Firebase update error:", error);
    }
}

/**
 * ============================================================================
 * FUNCTION: getCrowdBasedPrediction
 * ============================================================================
 * WHAT IT DOES:
 * Reads past stats for a level from the cloud database.
 * It calculates human accuracy (% of success) and uses it to simulate the AI's 
 * "confidence". If accuracy drops below 50%, there is a mathematical chance 
 * the AI will give a wrong suggestion (hallucination).
 * 
 * INPUTS:
 * - noiseLevel (number): The noise level for which the AI must generate a suggestion.
 * - correctAnswer (string): The real answer for the current image (e.g., "Dog").
 * - wrongAnswer (string): The fake answer for the current image (e.g., "Fox").
 * 
 * OUTPUT:
 * - An object (result) containing:
 *   1. suggestion (string): The animal suggested by the AI (can be right or wrong).
 *   2. confidence (number): The AI confidence percentage (between 1 and 99).
 * ============================================================================
 */
export async function getCrowdBasedPrediction(noiseLevel, correctAnswer, wrongAnswer) {
    try {
        const docRef = doc(db, "ai_history", `level_${noiseLevel}`);
        const docSnap = await getDoc(docRef);

        let accuracy = 50; // if there is no past data, the AI is 50% sure
        
        // If data exists calculate the real win percentage of human players
        if (docSnap.exists()) {
            const data = docSnap.data();
            if (data.attempts > 0) {
                accuracy = Math.round((data.correct / data.attempts) * 100);
            }
        }

        // Adds variation -3% to +3% to make the number look more natural
        const tmp = Math.floor(Math.random() * 7) - 3; 
        let calculatedConfidence = Math.max(1, Math.min(99, accuracy + tmp));

        let aiSuggestion = correctAnswer;
        
        // If the crowd failed often, the AI calculates the probability to lie to the player
        if (calculatedConfidence < 50) {
            const probabilityToLie = 1 - calculatedConfidence / 100;
            if (Math.random() < probabilityToLie) {
                aiSuggestion = wrongAnswer; // Hallucination: the AI gives bad advice
            }
        }

        const result = {};
        result.suggestion = aiSuggestion;
        result.confidence = calculatedConfidence;
        return result;

    } catch (error) {
        // If there is no internet or the database fails the game doesn't crash
        console.error("Firebase read error", error);
        const fallback = {};
        fallback.suggestion = correctAnswer;
        fallback.confidence = 50;
        return fallback;
    }
}