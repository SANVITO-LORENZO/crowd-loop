export async function fetchTaskData() {
    try {
        //  this API returns a random dog image
        const response = await fetch('https://dog.ceo/api/breeds/image/random');
        if (!response.ok) {
            throw new Error(`Network error: ${response.status}`);
        }

        const data = await response.json();
        return {
            imageUrl: data.message, // real image URL from the API
            correctAnswer: 'Dog', 
            wrongAnswer: 'Muffin'
        };

    } catch (error) {
        console.error("Network error occurred while fetching task data:", error);
        return null; 
    }
}