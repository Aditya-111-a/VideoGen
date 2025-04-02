import { NextResponse } from "next/server";
import { storage } from "@/configs/FirebaseConfig";
import { ref, deleteObject } from "firebase/storage";

export async function POST(req) {
  try {
    const { url } = await req.json();
    
    if (!url) {
      return NextResponse.json({ error: "No URL provided" }, { status: 400 });
    }

    // Extract the file path from the Firebase Storage URL
    const filePathMatch = url.match(/o\/(.*?)\?/);
    if (!filePathMatch) {
      return NextResponse.json({ error: "Invalid Firebase Storage URL" }, { status: 400 });
    }

    // Decode the file path from the URL
    const filePath = decodeURIComponent(filePathMatch[1]);
    
    // Create a reference to the file
    const fileRef = ref(storage, filePath);

    // Delete the file
    await deleteObject(fileRef);

    return NextResponse.json({ message: "File deleted successfully" });
  } catch (error) {
    console.error("Error deleting file:", error);
    return NextResponse.json(
      { error: "Failed to delete file" },
      { status: 500 }
    );
  }
} 