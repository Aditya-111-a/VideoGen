import { NextResponse } from 'next/server';
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { storage } from "@/configs/FirebaseConfig";
import axios from "axios";

export async function POST(req) {
    try {
        const { imageUrl, prompt } = await req.json();
        
        if (!imageUrl) {
            return NextResponse.json({ error: "No image URL provided" }, { status: 400 });
        }

        // Meshy API configuration
        const MESHY_API_KEY = process.env.MESHY_API_KEY;
        const MESHY_API_URL = "https://api.meshy.ai/v2/image-to-3d";

        // Step 1: Submit 3D generation task
        const taskResponse = await axios.post(MESHY_API_URL, {
            image_url: imageUrl,
            prompt: prompt || "Convert this image to a 3D model",
            style: "realistic",
            art_style: "realistic",
            resolution: "1024",
            mode: "preview"
        }, {
            headers: {
                'Authorization': `Bearer ${MESHY_API_KEY}`,
                'Content-Type': 'application/json'
            }
        });

        if (!taskResponse.data?.result) {
            throw new Error("Failed to submit 3D generation task");
        }

        const taskId = taskResponse.data.result;
        console.log("Meshy task ID:", taskId);

        // Step 2: Poll for completion (with timeout)
        const maxAttempts = 60; // 5 minutes max wait time
        let attempts = 0;
        let isCompleted = false;
        let modelUrl = null;

        while (!isCompleted && attempts < maxAttempts) {
            await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5 seconds
            
            try {
                const statusResponse = await axios.get(`${MESHY_API_URL}/${taskId}`, {
                    headers: {
                        'Authorization': `Bearer ${MESHY_API_KEY}`
                    }
                });

                const status = statusResponse.data.status;
                console.log(`Meshy task ${taskId} status:`, status);

                if (status === 'SUCCEEDED') {
                    modelUrl = statusResponse.data.model_urls?.preview;
                    if (modelUrl) {
                        isCompleted = true;
                    }
                } else if (status === 'FAILED') {
                    throw new Error("3D model generation failed");
                }
                
                attempts++;
            } catch (error) {
                console.error("Error checking Meshy status:", error);
                attempts++;
            }
        }

        if (!isCompleted || !modelUrl) {
            throw new Error("3D model generation timed out or failed");
        }

        // Step 3: Download and store the 3D model
        const modelResponse = await axios.get(modelUrl, { responseType: 'arraybuffer' });
        const modelBuffer = Buffer.from(modelResponse.data, 'binary');
        
        // Determine file extension based on model type
        const fileExtension = modelUrl.includes('.glb') ? 'glb' : 'gltf';
        const fileName = `avocado-ai-3d-models/${Date.now()}.${fileExtension}`;
        const storageRef = ref(storage, fileName);
        
        await uploadBytes(storageRef, modelBuffer, {
            contentType: fileExtension === 'glb' ? 'model/gltf-binary' : 'model/gltf+json'
        });
        
        const downloadUrl = await getDownloadURL(storageRef);
        
        console.log("3D model stored at:", downloadUrl);
        
        return NextResponse.json({ 
            result: downloadUrl,
            taskId: taskId,
            originalImageUrl: imageUrl
        });

    } catch (error) {
        console.error("Error generating 3D model:", error);
        return NextResponse.json({ 
            error: "Failed to generate 3D model",
            details: error.message 
        }, { status: 500 });
    }
}
