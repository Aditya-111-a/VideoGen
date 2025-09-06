import React, { useEffect, useCallback } from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  interpolate,
  Sequence,
  useCurrentFrame,
  useVideoConfig,
  Easing,
  Video,
} from "remotion";

// 3D Model Component for Remotion
const Model3D = ({ modelUrl, style, opacity }) => {
  return (
    <div style={{ ...style, opacity }}>
      <iframe
        src={`https://modelviewer.dev/editor/?url=${encodeURIComponent(modelUrl)}`}
        style={{
          width: "100%",
          height: "100%",
          border: "none",
          backgroundColor: "transparent"
        }}
        title="3D Model"
      />
    </div>
  );
};

const RemotionVideo3D = ({
  script,
  audioFileUrl,
  captions,
  imageList,
  videoUrls,
  models3D,
  isGettyImages,
  is3DVideo,
  setDurationInFrame,
}) => {
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();

  useEffect(() => {
    if (captions && captions.length > 0) {
      const duration = (captions[captions.length - 1].end / 1000) * fps;
      setDurationInFrame(duration);
    }
  }, [captions, fps, setDurationInFrame]);

  const getDurationInFrame = useCallback(() => {
    return captions && captions.length > 0
      ? (captions[captions.length - 1].end / 1000) * fps
      : 0;
  }, [captions, fps]);

  const getCurrentCaptions = useCallback(() => {
    const currentTime = (frame / fps) * 1000;
    const currentCaptions = captions?.find(
      (item) => item.start <= currentTime && item.end >= currentTime
    );
    return currentCaptions ? currentCaptions.text : "";
  }, [captions, frame, fps]);

  const renderMediaContent = (index, opacity) => {
    // Priority: 3D models > Getty videos > 2D images
    if (is3DVideo && models3D && models3D[index]) {
      return (
        <Model3D
          modelUrl={models3D[index]}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
          }}
          opacity={opacity}
        />
      );
    } else if (isGettyImages && videoUrls && videoUrls[index]) {
      return (
        <Video
          src={videoUrls[index]}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            opacity: opacity,
          }}
          startFrom={(index * getDurationInFrame()) / imageList.length}
          endAt={((index + 1) * getDurationInFrame()) / imageList.length}
          muted
          preload="auto"
        />
      );
    } else {
      return (
        <Img
          src={imageList[index]}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            opacity: opacity,
          }}
        />
      );
    }
  };

  return (
    <div>
      <AbsoluteFill style={{ backgroundColor: "black" }}>
        {imageList?.map((item, index) => {
          const startTime = (index * getDurationInFrame()) / imageList.length;
          const duration = getDurationInFrame() / imageList.length;

          const opacity = interpolate(
            frame,
            [startTime, startTime + duration * 0.1, startTime + duration * 0.9, startTime + duration],
            [0, 1, 1, 0],
            {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.25, 0.1, 0.25, 1),
            }
          );

          return (
            <Sequence
              key={index}
              from={startTime}
              durationInFrames={duration}
            >
              <AbsoluteFill
                style={{ justifyContent: "center", alignItems: "center" }}
              >
                {renderMediaContent(index, opacity)}
                
                <AbsoluteFill
                  style={{
                    color: "white",
                    justifyContent: "center",
                    alignItems: "center",
                    top: "undefined",
                    bottom: 50,
                    height: 150,
                    textAlign: "center",
                    width: "100%",
                    backgroundColor: "rgba(0, 0, 0, 0.5)",
                    padding: "1rem",
                  }}
                >
                  <h2 className="text-2xl font-bold">{getCurrentCaptions()}</h2>
                </AbsoluteFill>
              </AbsoluteFill>
            </Sequence>
          );
        })}
        {audioFileUrl && <Audio src={audioFileUrl} />}
      </AbsoluteFill>
    </div>
  );
};

export default React.memo(RemotionVideo3D);
