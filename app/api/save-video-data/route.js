import { NextResponse } from "next/server";
import { db } from "@/configs/db";
import { VideoData } from "@/configs/schema";
import { currentUser } from '@clerk/nextjs/server';

export async function POST(req) {
    try {
        const user = await currentUser();
        if (!user) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { script, audioFileUrl, captions, imageList, videoUrls, models3D, isGettyImages, is3DVideo } = await req.json();
        
        // Validate required fields
        if (!script || !audioFileUrl || !captions || !imageList) {
            return NextResponse.json({ 
                error: "Missing required fields" 
            }, { status: 400 });
        }

        const result = await db.insert(VideoData).values({
            script,
            audioFileUrl,
            captions,
            imageList,
            videoUrls: videoUrls || [],
            models3D: models3D || [],
            isGettyImages: isGettyImages || false,
            is3DVideo: is3DVideo || false,
            userEmail: user.primaryEmailAddress.emailAddress
        }).returning();

        // Ensure we have a result and it has an ID
        if (!result || !result[0] || !result[0].id) {
            throw new Error("Failed to save video data - no ID returned");
        }

        return NextResponse.json(result[0]);
    } catch (error) {
        console.error("Error saving video data:", error);
        return NextResponse.json({ 
            error: "Failed to save video data",
            details: error.message 
        }, { status: 500 });
    }
}