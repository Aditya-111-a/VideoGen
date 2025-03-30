import React, { useState, useCallback, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import axios from 'axios';
import { toast } from "react-hot-toast";

const VideoEditor = ({ 
  isOpen, 
  onClose, 
  videoData, 
  onSave, 
  useGettyImages 
}) => {
  const [editedData, setEditedData] = useState(() => {
    // Ensure all required fields are present with proper defaults
    return {
      script: videoData?.videoScript || [],
      images: videoData?.images || [],
      videoUrls: videoData?.videoUrls || [],
      audioFileUrl: videoData?.audio || videoData?.audioFileUrl || null,
      captions: videoData?.captions || []
    };
  });

  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);

  // Add useEffect to update state when videoData changes
  useEffect(() => {
    if (videoData) {
      setEditedData({
        script: videoData.videoScript || [],
        images: videoData.images || [],
        videoUrls: videoData.videoUrls || [],
        audioFileUrl: videoData.audio || videoData.audioFileUrl || null,
        captions: videoData.captions || []
      });
    }
  }, [videoData]);

  const handleScriptChange = (index, newText) => {
    const newScript = [...editedData.script];
    newScript[index] = { ...newScript[index], contextText: newText };
    setEditedData(prev => ({ ...prev, script: newScript }));
  };

  const handleMediaReplace = async (index, file) => {
    try {
      setUploading(true);
      
      // First, delete the existing file if it exists
      if (useGettyImages && editedData.videoUrls[index]) {
        await axios.post('/api/delete-media', {
          url: editedData.videoUrls[index]
        });
      } else if (editedData.images[index]) {
        await axios.post('/api/delete-media', {
          url: editedData.images[index]
        });
      }

      // Upload new file
      const formData = new FormData();
      formData.append('file', file);
      
      const response = await axios.post('/api/upload-media', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      const newUrl = response.data.url;

      // Update the appropriate array based on file type
      if (file.type.startsWith('video/')) {
        const newVideoUrls = [...editedData.videoUrls];
        newVideoUrls[index] = newUrl;
        setEditedData(prev => ({
          ...prev,
          videoUrls: newVideoUrls,
          images: prev.images.map((img, i) => i === index ? response.data.thumbnail : img)
        }));
      } else {
        const newImages = [...editedData.images];
        newImages[index] = newUrl;
        setEditedData(prev => ({
          ...prev,
          images: newImages,
          videoUrls: prev.videoUrls.map((url, i) => i === index ? null : url)
        }));
      }
    } catch (error) {
      console.error('Error replacing media:', error);
      alert('Failed to replace media');
    } finally {
      setUploading(false);
    }
  };

  const handleNarrationUpdate = async (newText, sceneIndex) => {
    try {
      setIsRegenerating(true);
      
      // Update the script text
      const updatedScript = [...editedData.script];
      updatedScript[sceneIndex].contextText = newText;
      
      // Combine all scene texts for full narration
      const fullNarration = updatedScript
        .map(scene => scene.contextText)
        .join(" ");
      
      // Call the regenerate endpoint
      const response = await axios.post('/api/regenerate-audio-captions', {
        text: fullNarration,
      });
      
      if (!response.data || response.data.error) {
        throw new Error(response.data?.error || "Failed to update narration");
      }
      
      // Update the editor state with new audio and captions
      setEditedData(prev => ({
        ...prev,
        videoScript: updatedScript,
        audio: response.data.audio,
        audioFileUrl: response.data.audio,
        captions: response.data.captions,
      }));
      
      // Show success message
      toast.success("Narration updated successfully");
      
    } catch (error) {
      console.error("Error updating narration:", error);
      toast.error("Failed to update narration: " + error.message);
    } finally {
      setIsRegenerating(false);
    }
  };

  const handleSave = () => {
    try {
      // Structure the data in the format expected by the save endpoint
      const updatedData = {
        script: editedData.script,
        audioFileUrl: editedData.audioFileUrl,
        captions: editedData.captions.map((caption, index) => ({
          ...caption,
          text: editedData.script[index]?.contextText || caption.text
        })),
        images: editedData.images,
        videoUrls: editedData.videoUrls,
        isGettyImages: useGettyImages
      };

      // Log the data being saved for debugging
      console.log("Saving video data:", updatedData);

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

  const SceneEditor = ({ scene, index }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [editedText, setEditedText] = useState(scene.contextText);

    const handleSaveNarration = async () => {
      if (editedText !== scene.contextText) {
        await handleNarrationUpdate(editedText, index);
      }
      setIsEditing(false);
    };

    return (
      <div className="mb-4 p-4 bg-gray-800 rounded-lg">
        <div className="flex justify-between items-start mb-2">
          <h3 className="text-lg font-semibold">Scene {index + 1}</h3>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsEditing(!isEditing)}
          >
            {isEditing ? "Cancel" : "Edit Narration"}
          </Button>
        </div>
        
        {isEditing ? (
          <div className="space-y-2">
            <Textarea
              value={editedText}
              onChange={(e) => setEditedText(e.target.value)}
              className="w-full min-h-[100px]"
            />
            <div className="flex justify-end space-x-2">
              <Button
                variant="secondary"
                onClick={() => setIsEditing(false)}
                disabled={isRegenerating}
              >
                Cancel
              </Button>
              <Button
                onClick={handleSaveNarration}
                disabled={isRegenerating}
              >
                {isRegenerating ? "Updating..." : "Save Narration"}
              </Button>
            </div>
          </div>
        ) : (
          <p className="text-gray-300">{scene.contextText}</p>
        )}
      </div>
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex justify-between items-center">
            <span>Edit Video Scenes</span>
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
                disabled={uploading}
                className="bg-green-600 hover:bg-green-700"
              >
                Save & Generate Video
              </Button>
            </div>
          </DialogTitle>
        </DialogHeader>
        
        <div className="mt-4 mb-2 text-sm text-gray-400">
          Edit your video scenes below. Each scene includes the narration text and corresponding media.
        </div>
        
        <div className="space-y-6">
          {editedData.script.map((scene, index) => (
            <SceneEditor key={index} scene={scene} index={index} />
          ))}
        </div>

        {/* Sticky bottom bar */}
        <div className="sticky bottom-0 bg-gray-800 p-4 mt-6 border-t border-gray-700">
          <div className="flex justify-between items-center">
            <span className="text-sm text-gray-400">
              {uploading ? 'Uploading media...' : 'All changes will be saved when you click Save & Generate Video'}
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
                disabled={uploading}
                className="bg-green-600 hover:bg-green-700"
              >
                Save & Generate Video
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default VideoEditor; 