import { NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";

export async function POST(req) {
    try {
        const { text } = await req.json();
        
        if (!text) {
            return NextResponse.json({ error: "No text provided" }, { status: 400 });
        }

        // Generate new audio
        const id = uuidv4();
        const audioResponse = await fetch(`${process.env.BASE_URL}/api/generate-audio`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                text: text,
                id: id,
            }),
        });

        const audioData = await audioResponse.json();
        if (!audioData.result) {
            throw new Error("Failed to generate audio");
        }

        // Generate new captions using the new audio
        const captionResponse = await fetch(`${process.env.BASE_URL}/api/generate-caption`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                audioUrl: audioData.result,
            }),
        });

        const captionData = await captionResponse.json();
        if (!captionData.transcript) {
            throw new Error("Failed to generate captions");
        }

        return NextResponse.json({
            audio: audioData.result,
            captions: captionData.transcript
        });
    } catch (error) {
        console.error("Error regenerating audio and captions:", error);
        return NextResponse.json({ 
            error: "Failed to regenerate audio and captions",
            details: error.message 
        }, { status: 500 });
    }
} 