import React, { useState, useEffect, useRef } from 'react';
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import axios from 'axios';
import { storage } from "@/configs/FirebaseConfig";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { v4 as uuidv4 } from "uuid";

const normalizeScriptData = (data) => {
  if (!data) return [];
  
  // Handle the case where data is in the format { result: { scenes: [...] } }
  if (data.result?.scenes) {
    return data.result.scenes.map(scene => ({
      contextText: scene.contextText,
      imagePrompt: scene.imagePrompt || ''
    }));
  }
  
  // Handle the case where data is in the format { result: [...] }
  if (Array.isArray(data.result)) {
    return data.result.map(scene => ({
      contextText: scene.contextText,
      imagePrompt: scene.imagePrompt || ''
    }));
  }
  
  // Handle the case where data is directly an array
  if (Array.isArray(data)) {
    return data.map(scene => ({
      contextText: scene.contextText,
      imagePrompt: scene.imagePrompt || ''
    }));
  }
  
  return [];
};

const VideoEditor = ({ 
  isOpen, 
  onClose, 
  videoData, 
  onSave, 
  useGettyImages,
  is3DVideo 
}) => {
  const [editedData, setEditedData] = useState(() => ({
    script: normalizeScriptData(videoData?.videoScript),
    images: videoData?.images || [],
    videoUrls: videoData?.videoUrls || [],
    models3D: videoData?.models3D || [],
    audioFileUrl: videoData?.audio || videoData?.audioFileUrl || null,
    captions: videoData?.captions || []
  }));

  const [isUpdating, setIsUpdating] = useState(false);
  const [localScripts, setLocalScripts] = useState({});
  const [editingSceneIndex, setEditingSceneIndex] = useState(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);

  // Initialize local state
  useEffect(() => {
    if (videoData) {
      const normalizedScript = normalizeScriptData(videoData.videoScript);
      setEditedData({
        script: normalizedScript,
        images: videoData?.images || [],
        videoUrls: videoData?.videoUrls || [],
        models3D: videoData?.models3D || [],
        audioFileUrl: videoData.audio || videoData.audioFileUrl || null,
        captions: videoData?.captions || []
      });
      
      const initialScripts = {};
      normalizedScript.forEach((scene, index) => {
        initialScripts[index] = scene.contextText;
      });
      setLocalScripts(initialScripts);
    }
  }, [videoData]);

  const handleTextChange = (text, sceneIndex) => {
    setLocalScripts(prev => ({
      ...prev,
      [sceneIndex]: text
    }));
    setEditingSceneIndex(sceneIndex);
  };

  const handleSceneSave = async (sceneIndex) => {
    try {
      setIsUpdating(true);
      const newText = localScripts[sceneIndex];

      const fullNarration = editedData.script.map((scene, index) => 
        index === sceneIndex ? newText : scene.contextText
      ).join(" ");

      const response = await axios.post('/api/regenerate-audio-captions', {
        text: fullNarration
      });

      if (!response.data || response.data.error) {
        throw new Error(response.data?.error || "Failed to update audio");
      }

      setEditedData(prev => ({
        ...prev,
        audio: response.data.audio,
        audioFileUrl: response.data.audio,
        captions: response.data.captions,
        script: prev.script.map((scene, index) => 
          index === sceneIndex ? { ...scene, contextText: newText } : scene
        )
      }));

      setEditingSceneIndex(null);
      alert("Scene updated successfully!");

    } catch (error) {
      console.error("Error updating narration:", error);
      alert("Failed to update narration: " + error.message);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleMediaUpload = async (file, sceneIndex) => {
    try {
      setUploadingMedia(true);
      
      // Validate file type and size
      const isVideo = file.type.startsWith('video/');
      const isImage = file.type.startsWith('image/');
      
      if (!isVideo && !isImage) {
        throw new Error('Please upload an image or video file');
      }
      
      if (file.size > 50 * 1024 * 1024) { // 50MB limit
        throw new Error('File size should be less than 50MB');
      }

      // Upload to Firebase Storage
      const fileId = uuidv4();
      const fileExtension = file.name.split('.').pop();
      const path = `user-uploads/${fileId}.${fileExtension}`;
      const storageRef = ref(storage, path);
      
      await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(storageRef);

      // Update state based on file type
      setEditedData(prev => ({
        ...prev,
        images: prev.images.map((img, idx) => 
          idx === sceneIndex ? downloadURL : img
        ),
        videoUrls: prev.videoUrls.map((url, idx) => 
          idx === sceneIndex ? (isVideo ? downloadURL : null) : url
        )
      }));

      alert('Media uploaded successfully!');
    } catch (error) {
      console.error('Error uploading media:', error);
      alert('Failed to upload media: ' + error.message);
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleSave = () => {
    try {
      if (editingSceneIndex !== null) {
        if (!confirm("You have unsaved changes in a scene. Continue without saving?")) {
          return;
        }
      }

      const updatedData = {
        script: editedData.script,
        audioFileUrl: editedData.audioFileUrl,
        captions: editedData.captions,
        images: editedData.images,
        videoUrls: editedData.videoUrls,
        models3D: editedData.models3D,
        isGettyImages: useGettyImages,
        is3DVideo: is3DVideo
      };

      onSave({
        videoScript: updatedData.script,
        audio: updatedData.audioFileUrl,
        captions: updatedData.captions,
        images: updatedData.images,
        videoUrls: updatedData.videoUrls,
        models3D: updatedData.models3D
      });
    } catch (error) {
      console.error("Error preparing data for save:", error);
      alert("Error preparing data for save");
    }
  };

  const renderMediaPreview = (sceneIndex) => {
    const videoUrl = editedData.videoUrls[sceneIndex];
    const imageUrl = editedData.images[sceneIndex];

    return (
      <div className="relative w-full h-48">
        {/* Media Preview */}
        <div className="w-full h-full">
          {videoUrl ? (
            <video 
              src={videoUrl} 
              className="w-full h-full object-cover rounded-lg"
              controls
            />
          ) : (
            <img 
              src={imageUrl} 
              alt={`Scene ${sceneIndex + 1}`}
              className="w-full h-full object-cover rounded-lg"
            />
          )}
        </div>
      </div>
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex justify-between items-center">
            <span>Edit Video Content</span>
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                onClick={onClose}
                className="text-gray-400 hover:text-gray-100"
              >
                Cancel
              </Button>
              <Button 
                onClick={handleSave}
                className="bg-green-600 hover:bg-green-700"
                disabled={isUpdating || uploadingMedia}
              >
                Save All Changes
              </Button>
            </div>
          </DialogTitle>
        </DialogHeader>
        
        <div className="mt-4 mb-2 text-sm text-gray-400">
          Edit narration and media for each scene. Save scenes individually before saving all changes.
        </div>
        
        <div className="space-y-6">
          {editedData.script.map((scene, index) => (
            <div key={index} className="p-4 border rounded-lg bg-gray-800">
              <div className="flex flex-col gap-4">
                <div className="text-lg font-semibold text-gray-200">
                  Scene {index + 1}
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  {/* Narration Column */}
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Narration
                    </label>
                    <Textarea
                      value={localScripts[index] ?? scene.contextText}
                      onChange={(e) => handleTextChange(e.target.value, index)}
                      className="w-full h-48 text-base bg-gray-700 border-gray-600 focus:border-blue-500"
                      placeholder="Enter the narration text for this scene..."
                    />
                    {editingSceneIndex === index && !isUpdating && (
                      <Button
                        onClick={() => handleSceneSave(index)}
                        className="bg-blue-600 hover:bg-blue-700 mt-2"
                        disabled={isUpdating}
                      >
                        Save Scene
                      </Button>
                    )}
                  </div>

                  {/* Media Column */}
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Scene Media
                    </label>
                    {renderMediaPreview(index)}
                  </div>
                </div>

                {/* Status Messages */}
                <div className="text-sm">
                  {isUpdating && editingSceneIndex === index && (
                    <p className="text-blue-400">Updating audio and captions...</p>
                  )}
                  {uploadingMedia && (
                    <p className="text-blue-400">Uploading media...</p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="sticky bottom-0 bg-gray-800 p-4 mt-6 border-t border-gray-700">
          <div className="flex justify-between items-center">
            <span className="text-sm text-gray-400">
              {(isUpdating || uploadingMedia) ? 'Processing changes...' : 'Save each scene individually, then click Save All Changes'}
            </span>
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                onClick={onClose}
                className="text-gray-400 hover:text-gray-100"
              >
                Cancel
              </Button>
              <Button 
                onClick={handleSave}
                className="bg-green-600 hover:bg-green-700"
                disabled={isUpdating || uploadingMedia}
              >
                Save All Changes
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default VideoEditor; 