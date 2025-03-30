import { NextResponse } from 'next/server';

export async function POST(req) {
  try {
    const { query } = await req.json();
    
    const response = await fetch(`https://api.pexels.com/videos/search?query=${encodeURIComponent(query)}&per_page=5&orientation=landscape`, {
      headers: {
        Authorization: process.env.PEXELS_API_KEY
      }
    });
    
    if (!response.ok) {
      throw new Error(`Pexels API error: ${response.status}`);
    }
    
    const data = await response.json();
    
    if (data.videos && data.videos.length > 0) {
      let selectedVideo = null;
      
      // Look for videos with reasonable file sizes and quality
      for (const video of data.videos) {
        if (video.video_files && video.video_files.length > 0) {
          // Find a medium quality video file (prefer HD but not 4K)
          const videoFile = video.video_files.find(file => 
            (file.quality === 'hd' || file.quality === 'sd') && 
            file.width <= 1920 && 
            file.height <= 1080
          );
          
          if (videoFile) {
            selectedVideo = {
              image: video.image,
              video: videoFile
            };
            break;
          }
        }
      }
      
      if (!selectedVideo && data.videos[0].video_files) {
        // Fallback to the smallest reasonable quality video
        const videoFile = data.videos[0].video_files.reduce((prev, curr) => {
          if (!prev) return curr;
          if (curr.width >= 640 && curr.width < prev.width) return curr;
          return prev;
        });
        
        selectedVideo = {
          image: data.videos[0].image,
          video: videoFile
        };
      }
      
      if (selectedVideo) {
        return NextResponse.json({ 
          result: selectedVideo.image,
          videoUrl: selectedVideo.video.link,
          width: selectedVideo.video.width,
          height: selectedVideo.video.height
        });
      }
    }
    
    return NextResponse.json({ 
      result: `https://via.placeholder.com/1280x720/333333/FFFFFF?text=${encodeURIComponent(query)}`,
      videoUrl: null
    });
  } catch (error) {
    console.error("Error fetching Pexels video:", error);
    return NextResponse.json({ 
      error: "Failed to fetch video from Pexels",
      result: `https://via.placeholder.com/1280x720/333333/FFFFFF?text=Error+Loading+Video`
    }, { status: 500 });
  }
} 