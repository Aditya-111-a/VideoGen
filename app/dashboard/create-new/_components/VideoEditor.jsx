import React, { useState, useEffect, useRef } from 'react';
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import axios from 'axios';
import { storage } from "@/configs/FirebaseConfig";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { v4 as uuidv4 } from "uuid";

const VideoEditor = ({ 
  isOpen, 
  onClose, 
  videoData, 
  onSave, 
  useGettyImages 
}) => {
  const [editedData, setEditedData] = useState(() => ({
    script: videoData?.videoScript || [],
    images: videoData?.images || [],
    videoUrls: videoData?.videoUrls || [],
    audioFileUrl: videoData?.audio || videoData?.audioFileUrl || null,
    captions: videoData?.captions || []
  }));

  const [isUpdating, setIsUpdating] = useState(false);
  const [localScripts, setLocalScripts] = useState({});
  const [editingSceneIndex, setEditingSceneIndex] = useState(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [uploadingSceneIndex, setUploadingSceneIndex] = useState(null);

  useEffect(() => {
    if (videoData) {
      setEditedData({
        script: videoData.videoScript || [],
        images: videoData.images || [],
        videoUrls: videoData.videoUrls || [],
        audioFileUrl: videoData.audio || videoData.audioFileUrl || null,
        captions: videoData.captions || []
      });
      const initialScripts = {};
      (videoData.videoScript || []).forEach((scene, index) => {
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
      setUploadingSceneIndex(sceneIndex);
      
      // Validate file type and size
      const isVideo = file.type.startsWith('video/');
      const isImage = file.type.startsWith('image/');
      
      if (!isVideo && !isImage) {
        throw new Error('Please upload a valid image or video file');
      }
      
      if (file.size > 100 * 1024 * 1024) { // 100MB limit
        throw new Error('File size should be less than 100MB');
      }

      // Create a reference to Firebase Storage
      const fileId = uuidv4();
      const fileExtension = file.name.split('.').pop();
      const path = `user-uploads/${fileId}.${fileExtension}`;
      const storageRef = ref(storage, path);

      // Upload the file
      await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(storageRef);

      // Update the edited data with new media URL
      setEditedData(prev => {
        const newImages = [...prev.images];
        const newVideoUrls = [...prev.videoUrls];

        if (isVideo) {
          newImages[sceneIndex] = null; // Clear image for this scene
          newVideoUrls[sceneIndex] = downloadURL; // Set video URL
        } else {
          newImages[sceneIndex] = downloadURL; // Set image URL
          newVideoUrls[sceneIndex] = null; // Clear video for this scene
        }

        return {
          ...prev,
          images: newImages,
          videoUrls: newVideoUrls
        };
      });

      alert('Media uploaded successfully!');
    } catch (error) {
      console.error('Error uploading media:', error);
      alert('Failed to upload media: ' + error.message);
    } finally {
      setUploadingMedia(false);
      setUploadingSceneIndex(null);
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
        isGettyImages: useGettyImages
      };

      onSave({
        videoScript: updatedData.script,
        audio: updatedData.audioFileUrl,
        captions: updatedData.captions,
        images: updatedData.images,
        videoUrls: updatedData.videoUrls
      });
    } catch (error) {
      console.error("Error preparing data for save:", error);
      alert("Error preparing data for save");
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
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
            <div key={index} className="p-6 border rounded-lg bg-gray-800">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Narration Section */}
                <div className="flex flex-col gap-3">
                  <div className="text-lg font-semibold text-gray-200">
                    Scene {index + 1} - Narration
                  </div>
                  
                  <Textarea
                    value={localScripts[index] ?? scene.contextText}
                    onChange={(e) => handleTextChange(e.target.value, index)}
                    className="w-full h-32 text-base bg-gray-700 border-gray-600 focus:border-blue-500"
                    placeholder="Enter the narration text for this scene..."
                  />
                  
                  {editingSceneIndex === index && !isUpdating && (
                    <Button
                      onClick={() => handleSceneSave(index)}
                      className="bg-blue-600 hover:bg-blue-700"
                      disabled={isUpdating}
                    >
                      Save Scene
                    </Button>
                  )}
                </div>

                {/* Media Section */}
                <div className="flex flex-col gap-3">
                  <div className="text-lg font-semibold text-gray-200">
                    Scene {index + 1} - Media
                  </div>
                  
                  <div className="relative aspect-video bg-gray-900 rounded-lg overflow-hidden">
                    {editedData.videoUrls[index] ? (
                      <video
                        key={editedData.videoUrls[index]}
                        src={editedData.videoUrls[index]}
                        className="w-full h-full object-cover"
                        controls
                      />
                    ) : editedData.images[index] ? (
                      <img
                        key={editedData.images[index]}
                        src={editedData.images[index]}
                        alt={`Scene ${index + 1}`}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-500">
                        No media available
                      </div>
                    )}
                    
                    {uploadingMedia && uploadingSceneIndex === index && (
                      <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center">
                        <div className="text-white">Uploading...</div>
                      </div>
                    )}
                  </div>

                  <input
                    type="file"
                    accept="image/*,video/*"
                    className="hidden"
                    id={`file-input-${index}`}
                    onChange={(e) => {
                      if (e.target.files?.[0]) {
                        handleMediaUpload(e.target.files[0], index);
                      }
                      e.target.value = '';
                    }}
                  />

                  <Button
                    onClick={() => document.getElementById(`file-input-${index}`).click()}
                    className="bg-purple-600 hover:bg-purple-700"
                    disabled={uploadingMedia}
                  >
                    {uploadingMedia && uploadingSceneIndex === index ? 'Uploading...' : 'Replace Media'}
                  </Button>
                </div>
              </div>

              {(isUpdating && editingSceneIndex === index) && (
                <p className="text-blue-400 text-sm mt-4">Updating audio and captions...</p>
              )}
            </div>
          ))}
        </div>

        <div className="sticky bottom-0 bg-gray-800 p-4 mt-6 border-t border-gray-700">
          <div className="flex justify-between items-center">
            <span className="text-sm text-gray-400">
              {isUpdating ? 'Updating content...' : 
               uploadingMedia ? 'Uploading media...' : 
               'Save each scene individually, then click Save All Changes'}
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