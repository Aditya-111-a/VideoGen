import { NextResponse } from 'next/server';
import { initializeApp } from "firebase/app";
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { v4 as uuidv4 } from 'uuid';
import { firebaseConfig } from '@/configs/FirebaseConfig';
// Initialize Firebase (add your config)
const firebaseConfig = {
  // Your Firebase config
};

const app = initializeApp(firebaseConfig);
const storage = getStorage(app);

export async function POST(req) {
  try {
    const formData = await req.formData();
    const file = formData.get('file');
    
    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    const buffer = await file.arrayBuffer();
    const fileExtension = file.name.split('.').pop();
    const fileName = `${uuidv4()}.${fileExtension}`;
    
    // Create storage reference
    const storageRef = ref(storage, `user-uploads/${fileName}`);
    
    // Upload file
    await uploadBytes(storageRef, buffer, {
      contentType: file.type,
    });
    
    // Get download URL
    const downloadURL = await getDownloadURL(storageRef);
    
    // If it's a video, generate thumbnail
    let thumbnailUrl = null;
    if (file.type.startsWith('video/')) {
      thumbnailUrl = `https://via.placeholder.com/1280x720/333333/FFFFFF?text=Video+Thumbnail`;
      // Implement actual thumbnail generation if needed
    }
    
    return NextResponse.json({ 
      url: downloadURL,
      thumbnail: thumbnailUrl
    });
  } catch (error) {
    console.error('Error uploading file:', error);
    return NextResponse.json({ error: 'Failed to upload file' }, { status: 500 });
  }
} 