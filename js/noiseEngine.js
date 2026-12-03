/**
 * FUNCTION: applyNoise
 * 
 * This is the main controller for the visual noise engine. It takes the clean 
 * image downloaded from the API and corrupts it based on the current game round.
 * As the player survives and the rounds increase, the function stacks more 
 * and more visual interference to make it harder.
 * 
 * INPUTS:
 * - img (HTML Image Element): The clean picture just downloaded.
 * - canvas (HTML Canvas Element): The blank drawing board on the screen.
 * - round (number): The current noise level (from 1 to 5+).
 */
export function applyNoise(img, canvas, round) {
    // Gets the drawing tools for the canvas (optimized for frequent read/write operations)
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    
    canvas.width = 320; 
    canvas.height = 320;
    
    // Crops the original image into a square and draws it on the canvas
    const minSize = Math.min(img.width, img.height);
    const startX = (img.width - minSize) / 2;
    const startY = (img.height - minSize) / 2;
    ctx.drawImage(img, startX, startY, minSize, minSize, 0, 0, canvas.width, canvas.height);

    // Level 1 Keeps the image perfectly clean
    if (round === 1) return;

    // Level 2 Adds a light blur/pixelation effect
    if (round === 2) {
        applyPixelation(ctx, canvas, 8);
    }
    
    // Level 3 Adds heavy TV-style static noise
    if (round === 3) {
        applyStaticNoise(ctx, canvas, 180);
    }

    // Level 4 Blocks parts of the image with random black bars 
    if (round === 4) {
        applyOcclusion(ctx, canvas);
    }

    // Level 5 combining all three destructive effects at once
    if (round >= 5) {
        applyPixelation(ctx, canvas, 6);
        applyStaticNoise(ctx, canvas, 255);
        applyOcclusion(ctx, canvas);
    }
}

/**
 * FUNCTION: applyPixelation
 * Shrinks the image down and scales it back up without smoothing it, creating a blocky.
 */
function applyPixelation(ctx, canvas, scaleFactor) {
    const w = canvas.width;
    const h = canvas.height;
    
    ctx.drawImage(canvas, 0, 0, w / scaleFactor, h / scaleFactor);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(canvas, 0, 0, w / scaleFactor, h / scaleFactor, 0, 0, w, h);
}

/**
 * FUNCTION: applyStaticNoise
 * Edits the picture pixel by pixel, adding random light and dark.
 */
function applyStaticNoise(ctx, canvas, intensity) {
    // Extracts the raw color data (Red, Green, Blue, Alpha) for every single pixel
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imgData.data;
    
    // Loops through every pixel (jumping by 4 because each pixel has 4 values: R, G, B, A)
    for (let i = 0; i < data.length; i += 4) {
        // Calculates a random color shift based on the requested intensity
        const noise = (Math.random() - 0.5) * intensity;
        
        // Applies the random shift to the Red, Green, and Blue channels
        data[i] += noise;     
        data[i+1] += noise;   
        data[i+2] += noise;   
    }
    // Paints the corrupted pixels back onto the screen
    ctx.putImageData(imgData, 0, 0);
}

/**
 * FUNCTION: applyOcclusion
 * Draws random black rectangles over the picture to hide important details.
 */
function applyOcclusion(ctx, canvas) {
    ctx.fillStyle = '#000000'; 
    
    // Decides randomly to draw between 2 and 5 black bars
    const numBars = Math.floor(Math.random() * 4) + 2;

    for (let i = 0; i < numBars; i++) {
        const x = Math.random() * canvas.width;
        const y = Math.random() * canvas.height;
        const width = Math.random() * (canvas.width * 0.8) + 40; 
        const height = Math.random() * 60 + 20;

        ctx.save();
        ctx.translate(x, y);
        const rotationAngle = (Math.random() - 0.5) * 0.5; 
        ctx.rotate(rotationAngle);
        ctx.fillRect(-width / 2, -height / 2, width, height);
        ctx.restore();
    }
}