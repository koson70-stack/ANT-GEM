
export function resizeImage(file: File, maxSize: number): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                let { width, height } = img;
                if (width > height) {
                    if (width > maxSize) {
                        height = Math.round((height * maxSize) / width);
                        width = maxSize;
                    }
                } else {
                    if (height > maxSize) {
                        width = Math.round((width * maxSize) / height);
                        height = maxSize;
                    }
                }

                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    return reject(new Error('Could not get canvas context'));
                }
                ctx.drawImage(img, 0, 0, width, height);
                resolve(canvas.toDataURL(file.type));
            };
            img.onerror = reject;
            if (e.target && typeof e.target.result === 'string') {
                img.src = e.target.result;
            } else {
                reject(new Error('Failed to read file as data URL.'));
            }
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}


export function padImage(imageSrc: string, targetAspectRatioValue: string): Promise<string> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
            const originalWidth = img.width;
            const originalHeight = img.height;
            let targetAspectRatio = originalWidth / originalHeight;

            if (targetAspectRatioValue !== 'original') {
                const [w, h] = targetAspectRatioValue.split(':').map(Number);
                targetAspectRatio = w / h;
            }

            let canvasWidth = originalWidth;
            let canvasHeight = originalHeight;

            if (originalWidth / originalHeight > targetAspectRatio) {
                // Original is wider than target, so height determines canvas size
                canvasHeight = originalWidth / targetAspectRatio;
            } else {
                // Original is taller than or equal to target, so width determines canvas size
                canvasWidth = originalHeight * targetAspectRatio;
            }

            const canvas = document.createElement('canvas');
            canvas.width = canvasWidth;
            canvas.height = canvasHeight;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
                return reject(new Error('Could not get canvas context'));
            }

            // Fill background
            ctx.fillStyle = '#FFFFFF'; // White padding
            ctx.fillRect(0, 0, canvasWidth, canvasHeight);

            // Draw image centered
            const x = (canvasWidth - originalWidth) / 2;
            const y = (canvasHeight - originalHeight) / 2;
            ctx.drawImage(img, x, y);

            resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = reject;
        img.src = imageSrc;
    });
}
