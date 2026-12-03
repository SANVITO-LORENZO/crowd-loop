/**
 * FUNCTION: fetchTaskData
 * 
 * This function randomly decides 50/50 chance whether to download a picture 
 * of a dog or a fox. It connects to external public APIs dog.ceo or randomfox.ca
 * to get the image in real-time. Then, it prepares the data needed for the current 
 * game round the image link, the right answer, and the wrong answer.
 * 
 * OUTPUT:
 * - An object containing:
 *   1. imageUrl (string): The web link to the downloaded picture.
 *   2. correctAnswer (string): The true animal in the picture ("Dog" or "Fox").
 *   3. wrongAnswer (string): The fake option to trick the player.
 * - If there is a connection problem, it returns `null`.
 */
export async function fetchTaskData() {
    try {
        const isDog = Math.random() > 0.5;

        if (isDog) {
            // Dog API 
            const response = await fetch('https://dog.ceo/api/breeds/image/random');
            
            // Checks if the server responded correctly
            if (!response.ok) throw new Error(`network error: ${response.status}`);
            const data = await response.json();
            
            // Returns the formatted task data for a Dog round
            return {
                imageUrl: data.message, 
                correctAnswer: 'Dog', 
                wrongAnswer: 'Fox'
            };
        } else {
            // Fox API 
            const response = await fetch('https://randomfox.ca/floof/');
            
            // Checks if the server responded correctly
            if (!response.ok) throw new Error(`network error: ${response.status}`);
            const data = await response.json();
            
            // Returns the formatted task data for a Fox round
            return {
                imageUrl: data.image, 
                correctAnswer: 'Fox', 
                wrongAnswer: 'Dog'
            };
        }
    } catch (error) {
        console.error("network error occurred while fetching task data:", error);
        return null; 
    }
}