export function applyNoise(img, canvas, round) {
    // Get the 2D drawing context
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    
    // set canvas internal resolution
    canvas.width = 320; 
    canvas.height = 320;
    
    // draw the original image first
    const minSize = Math.min(img.width, img.height);
    const startX = (img.width - minSize) / 2;
    const startY = (img.height - minSize) / 2;
    ctx.drawImage(img, startX, startY, minSize, minSize, 0, 0, canvas.width, canvas.height);

    // level 1 clean image
    if (round === 1) return;

    // level 2 light pixelation 
    if (round === 2) {
        applyPixelation(ctx, canvas, 8);
    }
    
    // level 3 static interference
    if (round === 3) {
        applyStaticNoise(ctx, canvas, 180);
    }

    // level 4 sensor occlusion with dead pixels or black bars
    if (round === 4) {
        applyOcclusion(ctx, canvas);
    }

    // level 5 combined failure
    if (round >= 5) {
        applyPixelation(ctx, canvas, 6);
        applyStaticNoise(ctx, canvas, 255);
        applyOcclusion(ctx, canvas);
    }
}

// pixelation effect
function applyPixelation(ctx, canvas, scaleFactor) {
    const w = canvas.width;
    const h = canvas.height;
    
    ctx.drawImage(canvas, 0, 0, w / scaleFactor, h / scaleFactor);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(canvas, 0, 0, w / scaleFactor, h / scaleFactor, 0, 0, w, h);
}

// static interference
function applyStaticNoise(ctx, canvas, intensity) {
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
        // generate random shift for colors
        const noise = (Math.random() - 0.5) * intensity;
        data[i] += noise;     
        data[i+1] += noise;   
        data[i+2] += noise;   
    }
    ctx.putImageData(imgData, 0, 0);
}

// sensor occlusion with dead pixels or black bars
function applyOcclusion(ctx, canvas) {
    ctx.fillStyle = '#000000'; 
    
    // random number of black bars (between 2 and 5)
    const numBars = Math.floor(Math.random() * 4) + 2;

    for (let i = 0; i < numBars; i++) {
        // random position, width, and height for each bar
        const x = Math.random() * canvas.width;
        const y = Math.random() * canvas.height;
        const width = Math.random() * (canvas.width * 0.8) + 40; 
        const height = Math.random() * 60 + 20;

        ctx.save();
        
        ctx.translate(x, y);
        // add a slight random angle to the black bar
        const rotationAngle = (Math.random() - 0.5) * 0.5; 
        ctx.rotate(rotationAngle);
        
        ctx.fillRect(-width / 2, -height / 2, width, height);
        
        ctx.restore();
    }
}