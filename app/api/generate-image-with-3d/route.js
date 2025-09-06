import Replicate from "replicate";
import { NextResponse } from 'next/server';
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { storage } from "@/configs/FirebaseConfig";
import axios from "axios";

export async function POST(req) {
    try {
        const { prompt, generate3D = false } = await req.json();
        
        if (!prompt) {
            return NextResponse.json({ error: "No prompt provided" }, { status: 400 });
        }

        // Step 1: Generate 2D image using Replicate
        const replicate = new Replicate({
            auth: process.env.REPLICATE_API_TOKEN,
        });
        
        const input = { 
            prompt: prompt, 
            height: 1280, 
            width: 1024, 
            num_outputs: 1 
        };
        
        const output = await replicate.run(
            "bytedance/sdxl-lightning-4step:5599ed30703defd1d160a25a63321b4dec97101d98b4674bcc56e41f62f35637", 
            { input }
        );
        
        const imageBuffer = await fetchImageAsBuffer(output[0]);
        const imageFileName = 'avocado-ai-files/' + Date.now() + '.png';
        const imageStorageRef = ref(storage, imageFileName);
        
        await uploadBytes(imageStorageRef, imageBuffer);
        const imageDownloadUrl = await getDownloadURL(imageStorageRef);
        
        console.log("2D image generated:", imageDownloadUrl);
        
        const result = {
            image2D: imageDownloadUrl,
            image3D: null,
            taskId: null
        };

        // Step 2: Generate 3D model if requested
        if (generate3D) {
            try {
                console.log("Generating 3D model from image...");
                
                const meshyResponse = await axios.post(`${process.env.BASE_URL}/api/generate-3d-model`, {
                    imageUrl: imageDownloadUrl,
                    prompt: prompt
                });

                if (meshyResponse.data?.result) {
                    result.image3D = meshyResponse.data.result;
                    result.taskId = meshyResponse.data.taskId;
                    console.log("3D model generated:", result.image3D);
                } else {
                    console.warn("3D model generation failed, continuing with 2D only");
                }
            } catch (error) {
                console.error("Error generating 3D model:", error);
                // Continue with 2D image only
            }
        }
        
        return NextResponse.json(result);

    } catch (error) {
        console.error("Error in generate-image-with-3d:", error);
        return NextResponse.json({ 
            error: "Failed to generate image", 
            details: error.message 
        }, { status: 500 });
    }
}

const fetchImageAsBuffer = async (imageUrl) => {
    try {
        const response = await axios.get(imageUrl, { responseType: 'arraybuffer' });
        return Buffer.from(response.data, 'binary');
    } catch (error) {
        console.error("Error fetching image:", error);
        return null;
    }
}
