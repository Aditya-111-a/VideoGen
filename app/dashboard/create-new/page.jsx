"use client";

import React, { useEffect, useState } from "react";
import axios from "axios";
import SelectTopic from "./_components/SelectTopic";
import SelectStyle from "./_components/SelectStyle";
import SelectDuration from "./_components/SelectDuration";
import { Button } from "@/components/ui/button";
import CustomLoading from "./_components/CustomLoading";
import { v4 as uuidv4 } from "uuid";
import { useContext } from "react";
import { VideoDataContext } from "../../_context/VideoDataContext";
import PlayerDialog from "../_components/PlayerDialog";
import ImageSourceToggle from "./_components/ImageSourceToggle";
import VideoTypeToggle from "./_components/VideoTypeToggle";
import VideoEditor from "./_components/VideoEditor";

const FILEURL =
  "https://firebasestorage.googleapis.com/v0/b/avocadoai-5a34b.appspot.com/o/avocado-ai-files%2F5b2dc991-d45f-42fd-9bad-ff696c32bc56.mp3?alt=media&token=6cf83e21-98ee-4a9d-82a1-dba0b6676ca4";

const CreateNew = () => {
  const [formData, setFormData] = useState({});
  const [loading, setLoading] = useState(false);
  const [videoScript, setVideoScript] = useState(null);
  const [audioFileUrl, setAudioFileUrl] = useState(null);
  const [captions, setCaptions] = useState(null);
  const [audio, setAudio] = useState(null);
  const [images, setImages] = useState([]);
  const [videoScriptData, setVideoScriptData] = useState(null);
  const [playVideo, setPlayVideo] = useState(false);
  const [videoId, setVideoId] = useState(null);
  const [useGettyImages, setUseGettyImages] = useState(false);
  const [is3DVideo, setIs3DVideo] = useState(false);
  const [videoUrls, setVideoUrls] = useState([]);
  const [models3D, setModels3D] = useState([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [currentStep, setCurrentStep] = useState('');
  const [showEditor, setShowEditor] = useState(false);

  const { videoData, setVideoData } = useContext(VideoDataContext);

  const onHandleInputChange = (fieldName, fieldValue) => {
    setFormData((prev) => ({ ...prev, [fieldName]: fieldValue }));
  };

  const onCreateClickHandler = async () => {
    try {
      // Clear previous data
      setVideoData({});
      setVideoScript(null);
      setAudioFileUrl(null);
      setCaptions(null);
      setAudio(null);
      setImages([]);
      setVideoUrls([]);
      setModels3D([]);
      setVideoId(null);
      setPlayVideo(false);
      setIsGenerating(true);
      
      const script = await getVideoScript();
      if (!script) throw new Error("Failed to generate script");

      const audioUrl = await GenerateAudio(script);
      if (!audioUrl) throw new Error("Failed to generate audio");

      await getCaption(audioUrl, script);
    } catch (error) {
      console.error("Error in video creation process:", error);
      setIsGenerating(false);
      // Show error to user
      alert("Error creating video: " + error.message);
    }
  };

  const getVideoScript = async () => {
    setCurrentStep('Generating script...');
    try {
      setLoading(true);
      setIsGenerating(true);

      if (!formData.duration || !formData.topic) {
        throw new Error("Please select both duration and topic");
      }

      const prompt = useGettyImages 
        ? `write a script to generate ${formData.duration} on a topic ${formData.topic} and give me result in JSON format with contextText field only`
        : `write a script to generate ${formData.duration} on a topic ${formData.topic} along with AI image prompt in ${formData.imageStyle} format for each scene and give me result in JSON format with imagePrompt and contextText as field`;

      const response = await axios.post("/api/get-video-script", {
        prompt: prompt,
      });

      if (!response.data?.result) {
        throw new Error("Invalid response format from get-video-script API");
      }

      const newScript = response.data.result;
      setVideoScript(newScript);
      setVideoScriptData(newScript);
      setVideoData((prev) => ({ ...prev, videoScript: newScript }));
      
      return newScript;
    } catch (error) {
      console.error("Error fetching video script:", error);
      setIsGenerating(false);
      throw error;
    }
  };

  const GenerateAudio = async (script) => {
    setCurrentStep('Generating audio...');
    try {
      if (!script || !Array.isArray(script)) {
        throw new Error("Invalid video script data");
      }

      let fullScript = script.reduce((acc, element) => {
        return acc + (element?.contextText ? element.contextText + " " : "");
      }, "");

      if (!fullScript.trim()) {
        throw new Error("Empty script generated");
      }

      const id = uuidv4();
      const response = await axios.post("/api/generate-audio", {
        text: fullScript,
        id: id,
      });

      if (!response.data?.result) {
        throw new Error("No audio result received");
      }

      const audioResult = response.data.result;
      setAudio(audioResult);
      setVideoData((prev) => ({ ...prev, audio: audioResult }));
      
      return audioResult;
    } catch (error) {
      console.error("Error generating audio:", error);
      setIsGenerating(false);
      throw error;
    }
  };

  const getCaption = async (fileurl, script) => {
    setCurrentStep('Generating captions...');
    try {
      if (!fileurl) {
        throw new Error("No audio file URL provided");
      }

      const response = await axios.post("/api/generate-caption", {
        audioUrl: fileurl,
      });

      if (!response.data?.transcript) {
        throw new Error("No caption data received");
      }

      const captionsData = response.data.transcript;
      setCaptions(captionsData);
      setVideoData((prev) => ({ ...prev, captions: captionsData }));
      
      // Generate images with the script and captions
      await generateImages(script);
      
      return captionsData;
    } catch (error) {
      console.error("Error generating caption:", error);
      setIsGenerating(false);
      throw error;
    }
  };

  const generateImages = async (script) => {
    setCurrentStep(useGettyImages ? 'Fetching stock videos...' : (is3DVideo ? 'Generating 2D images and 3D models...' : 'Generating images...'));
    try {
      setLoading(true);
      const newImages = [];
      const videoUrls = [];
      const newModels3D = [];
      
      if (useGettyImages) {
        for (const element of script) {
          if (element && element.contextText) {
            try {
              const promptResponse = await axios.post("/api/extract-video-prompt", {
                caption: element.contextText,
                inputPrompt: formData.topic
              });
              
              if (!promptResponse.data?.query) {
                throw new Error("No search query generated");
              }

              const searchQuery = promptResponse.data.query;
              console.log("Optimized search query:", searchQuery);
              
              const response = await axios.post("/api/fetch-pexels-video", {
                query: searchQuery,
              });
              
              if (response.data?.result) {
                newImages.push(response.data.result);
                videoUrls.push(response.data.videoUrl || null);
              } else {
                newImages.push(`https://via.placeholder.com/1280x720/333333/FFFFFF?text=Video+Not+Found`);
                videoUrls.push(null);
              }
            } catch (error) {
              console.error("Error in video generation process:", error);
              newImages.push(`https://via.placeholder.com/1280x720/333333/FFFFFF?text=Error`);
              videoUrls.push(null);
            }
          }
        }
      } else {
        for (const element of script) {
          if (element && element.imagePrompt) {
            if (is3DVideo) {
              // Use the new API that supports both 2D and 3D generation
              const response = await axios.post("/api/generate-image-with-3d", {
                prompt: element.imagePrompt,
                generate3D: true
              });
              
              if (response.data?.image2D) {
                newImages.push(response.data.image2D);
              }
              
              if (response.data?.image3D) {
                newModels3D.push(response.data.image3D);
              } else {
                newModels3D.push(null); // Placeholder for failed 3D generation
              }
            } else {
              // Standard 2D image generation
              const response = await axios.post("/api/generate-image", {
                prompt: element.imagePrompt,
              });
              if (response.data?.result) {
                newImages.push(response.data.result);
              }
            }
          }
        }
      }
      
      if (newImages.length === 0) {
        throw new Error("No images/videos generated");
      }

      setImages(newImages);
      setVideoUrls(videoUrls);
      setModels3D(newModels3D);
      
      setVideoData((prev) => ({ 
        ...prev, 
        images: newImages,
        videoUrls: useGettyImages ? videoUrls : [],
        models3D: is3DVideo ? newModels3D : [],
        is3DVideo: is3DVideo
      }));
      
      // Show editor after generating images
      setShowEditor(true);
      
    } catch (error) {
      console.error("Error generating images:", error);
      setIsGenerating(false);
      throw error;
    } finally {
      setLoading(false);
      setIsGenerating(false);
    }
  };

  useEffect(() => {
    console.log("Current videoData:", videoData);
    
    const hasAllRequiredData = 
      videoData.videoScript && 
      videoData.audio && 
      videoData.captions && 
      videoData.images &&
      Array.isArray(videoData.images) && 
      videoData.images.length > 0;

    if (hasAllRequiredData) {
      // Instead of auto-saving, just show the editor
      setShowEditor(true);
    }
  }, [videoData]);

  const handleCloseDialog = () => {
    setPlayVideo(false);
    setVideoId(null);
  };

  const handleToggleImageSource = (value) => {
    setUseGettyImages(value);
  };

  const handleToggle3DVideo = (value) => {
    setIs3DVideo(value);
  };

  const handleEditorSave = async (editedData) => {
    try {
      setLoading(true);
      console.log("Saving edited data:", editedData);

      const response = await axios.post('/api/save-video-data', {
        script: editedData.videoScript,
        audioFileUrl: editedData.audio || editedData.audioFileUrl,
        captions: editedData.captions,
        imageList: editedData.images,
        videoUrls: editedData.videoUrls || [],
        models3D: editedData.models3D || [],
        isGettyImages: useGettyImages,
        is3DVideo: is3DVideo
      });
      
      // Check if response has data
      if (!response.data) {
        throw new Error("No response data received");
      }

      // Check if response has an error
      if (response.data.error) {
        throw new Error(response.data.error);
      }

      // Get the video ID from the response
      const newVideoId = response.data.id;
      if (!newVideoId) {
        throw new Error("No video ID returned in response");
      }

      setVideoId(newVideoId);
      setShowEditor(false);
      setPlayVideo(true); // Show the video preview after saving
      
      // Optional: Show success message
      alert('Video saved successfully!');
      
    } catch (error) {
      console.error('Error saving edited data:', error);
      // Show more detailed error message to user
      alert('Failed to save changes: ' + (error.response?.data?.error || error.message || 'Unknown error'));
    } finally {
      setLoading(false);
    }
  };

  const handleEditorClose = () => {
    if (confirm("Are you sure you want to close the editor? Any unsaved changes will be lost.")) {
      setShowEditor(false);
    }
  };

  return (
    <div className="md:px-20 bg-gray-900 text-gray-100 min-h-screen">
      <div className="flex justify-between items-center pt-10">
        <h2 className="text-3xl font-bold text-gray-100">Create New Video</h2>
        <div className="flex gap-4">
          <ImageSourceToggle 
            useGettyImages={useGettyImages} 
            onToggle={handleToggleImageSource} 
          />
        </div>
      </div>
      
      <div className="mt-10 shadow-md p-10 bg-gray-800 rounded-lg">
        <SelectTopic onUserSelect={onHandleInputChange} />
        <SelectStyle 
          onUserSelect={onHandleInputChange} 
          disabled={useGettyImages}
        />
        <SelectDuration onUserSelect={onHandleInputChange} />
        
        {/* 3D Video Toggle - only show when not using Getty Images */}
        {!useGettyImages && (
          <div className="mt-6">
            <VideoTypeToggle 
              is3D={is3DVideo} 
              onToggle={handleToggle3DVideo} 
            />
          </div>
        )}
        <Button
          className="mt-10 bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 px-6 rounded-lg shadow-lg transition duration-300 ease-in-out transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-opacity-50"
          onClick={onCreateClickHandler}
        >
          Create Video
        </Button>
      </div>
      <CustomLoading loading={loading} step={currentStep} />
      <PlayerDialog playVideo={playVideo} videoId={videoId} onClose={handleCloseDialog} />
      
      {images.length > 0 && (
        <div className="mt-10">
          <h3 className="text-2xl font-bold text-gray-100">
            {useGettyImages ? "Getty Stock Images:" : "Generated Images:"}
          </h3>
          {useGettyImages && (
            <p className="text-gray-400 mt-2 mb-4">
              Using professional stock images from Getty Images for your video.
            </p>
          )}
          <div className="grid grid-cols-1 gap-4 mt-4">
            {images.map((imageUrl, index) => (
              <div key={index} className="relative">
                <img
                  src={imageUrl}
                  alt={`${useGettyImages ? "Getty" : "Generated"} image ${index + 1}`}
                  className={`w-full h-auto rounded-lg shadow-md ${useGettyImages ? "opacity-80" : ""}`}
                />
                {useGettyImages && (
                  <div className="absolute top-4 right-4 bg-gray-800 text-white px-3 py-1 rounded-full text-sm">
                    Getty Images
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
      
      <VideoEditor
        isOpen={showEditor}
        onClose={handleEditorClose}
        videoData={videoData}
        onSave={handleEditorSave}
        useGettyImages={useGettyImages}
        is3DVideo={is3DVideo}
      />
    </div>
  );
};

export default CreateNew;
