import React from 'react';
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

const VideoTypeToggle = ({ is3D, onToggle }) => {
  return (
    <div className="flex items-center space-x-3 p-4 bg-gray-800 rounded-lg border border-gray-700">
      <div className="flex items-center space-x-2">
        <Switch
          id="video-type-toggle"
          checked={is3D}
          onCheckedChange={onToggle}
          className="data-[state=checked]:bg-purple-600"
        />
        <Label 
          htmlFor="video-type-toggle" 
          className="text-sm font-medium text-gray-300 cursor-pointer"
        >
          Generate 3D Video
        </Label>
      </div>
      
      <div className="text-xs text-gray-400">
        {is3D ? (
          <span className="text-purple-400">
            ✨ 3D models will be generated from 2D images using Meshy AI
          </span>
        ) : (
          <span>
            📸 Standard 2D video with generated images
          </span>
        )}
      </div>
    </div>
  );
};

export default VideoTypeToggle;
