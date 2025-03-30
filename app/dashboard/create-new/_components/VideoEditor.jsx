import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import axios from 'axios';

const VideoEditor = ({ 
  isOpen, 
  onClose, 
  videoData, 
  onSave, 
  useGettyImages 
}) => {
  const [editedData, setEditedData] = useState(() => {
    return {
      script: videoData?.videoScript || [],
      images: videoData?.images || [],
      videoUrls: videoData?.videoUrls || [],
      audioFileUrl: videoData?.audio || videoData?.audioFileUrl || null,
      captions: videoData?.captions || []
    };
  });

  const [isUpdating, setIsUpdating] = useState(false);
  const [localScripts, setLocalScripts] = useState({});
  const [editingSceneIndex, setEditingSceneIndex] = useState(null);

  useEffect(() => {
    if (videoData) {
      setEditedData({
        script: videoData.videoScript || [],
        images: videoData.images || [],
        videoUrls: videoData.videoUrls || [],
        audioFileUrl: videoData.audio || videoData.audioFileUrl || null,
        captions: videoData.captions || []
      });
      // Initialize local scripts with current content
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

      // Create full narration with the updated scene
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

  const handleSave = () => {
    try {
      // Check if there are any unsaved changes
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

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex justify-between items-center">
            <span>Edit Narrations</span>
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
                disabled={isUpdating}
              >
                Save All Changes
              </Button>
            </div>
          </DialogTitle>
        </DialogHeader>
        
        <div className="mt-4 mb-2 text-sm text-gray-400">
          Edit your narration text below. Click "Save Scene" to update audio and captions for each scene.
        </div>
        
        <div className="space-y-4">
          {editedData.script.map((scene, index) => (
            <div key={index} className="p-4 border rounded-lg bg-gray-800">
              <div className="flex flex-col gap-3">
                <div className="text-lg font-semibold text-gray-200">
                  Scene {index + 1}
                </div>
                
                <div>
                  <Textarea
                    value={localScripts[index] ?? scene.contextText}
                    onChange={(e) => handleTextChange(e.target.value, index)}
                    className="w-full h-32 text-base bg-gray-700 border-gray-600 focus:border-blue-500"
                    placeholder="Enter the narration text for this scene..."
                  />
                  <div className="flex justify-between items-center mt-2">
                    {isUpdating && editingSceneIndex === index && (
                      <p className="text-blue-400 text-sm">Updating audio and captions...</p>
                    )}
                    {editingSceneIndex === index && !isUpdating && (
                      <Button
                        onClick={() => handleSceneSave(index)}
                        className="bg-blue-600 hover:bg-blue-700 ml-auto"
                        disabled={isUpdating}
                      >
                        Save Scene
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="sticky bottom-0 bg-gray-800 p-4 mt-6 border-t border-gray-700">
          <div className="flex justify-between items-center">
            <span className="text-sm text-gray-400">
              {isUpdating ? 'Updating narration...' : 'Save each scene individually, then click Save All Changes'}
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
                disabled={isUpdating}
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