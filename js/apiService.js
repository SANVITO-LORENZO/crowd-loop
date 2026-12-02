// fetch an image dynamically choosing between a dog and a fox
export async function fetchTaskData() {
    try {
        // 50% chance to fetch a dog or a fox
        const isDog = Math.random() > 0.5;

        if (isDog) {
            const response = await fetch('https://dog.ceo/api/breeds/image/random');
            if (!response.ok) throw new Error(`network error: ${response.status}`);
            const data = await response.json();
            
            return {
                imageUrl: data.message, 
                correctAnswer: 'Dog', 
                wrongAnswer: 'Fox'
            };
        } else {
            // RandomFox API supports Canvas natively, zero proxy needed!
            const response = await fetch('https://randomfox.ca/floof/');
            if (!response.ok) throw new Error(`network error: ${response.status}`);
            const data = await response.json();
            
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