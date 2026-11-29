import React, { useCallback, useEffect, useRef, useState } from 'react';

interface IntroSplashVideoProps {
  engineReady: boolean;
  onPlaybackStarted?: () => void;
  onFadeStart?: () => void;
  onComplete: () => void;
}

// 1x1 pure-black PNG prevents Android WebView from showing its built-in grey play-icon default video poster
const BLACK_POSTER_DATA_URI =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

export const IntroSplashVideo: React.FC<IntroSplashVideoProps> = ({
  engineReady,
  onPlaybackStarted,
  onFadeStart,
  onComplete,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const finishedRef = useRef(false);
  const playbackStartedRef = useRef(false);
  const waitingForEngineRef = useRef(false);
  const engineReadyRef = useRef(engineReady);
  engineReadyRef.current = engineReady;

  const [videoReady, setVideoReady] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);
  const [showSkip, setShowSkip] = useState(false);
  const [skipFallbackReady, setSkipFallbackReady] = useState(false);

  const notifyPlaybackStarted = useCallback(() => {
    if (playbackStartedRef.current) return;
    playbackStartedRef.current = true;
    onPlaybackStarted?.();
  }, [onPlaybackStarted]);

  const finishIntro = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    waitingForEngineRef.current = false;
    // Wake the pre-loaded 3D engine right as the curtain starts fading out
    onFadeStart?.();
    setFadingOut(true);
    const v = videoRef.current;
    if (v) {
      v.pause();
    }
    window.setTimeout(() => {
      onComplete();
    }, 360);
  }, [onComplete, onFadeStart]);

  const handleVideoEnded = useCallback(() => {
    if (engineReadyRef.current) {
      finishIntro();
    } else {
      waitingForEngineRef.current = true;
    }
  }, [finishIntro]);

  useEffect(() => {
    if (engineReady && waitingForEngineRef.current) {
      finishIntro();
    }
  }, [engineReady, finishIntro]);

  useEffect(() => {
    const skipTimer = window.setTimeout(() => setShowSkip(true), 800);
    const skipFallbackTimer = window.setTimeout(
      () => setSkipFallbackReady(true),
      2600,
    );
    // Fallback trigger to begin background engine loading even if media playback event is delayed
    const bgInitFallbackTimer = window.setTimeout(
      () => notifyPlaybackStarted(),
      240,
    );
    // Safety guard so a stalled codec or slow WebView can never trap the user
    const safetyTimer = window.setTimeout(() => finishIntro(), 9500);

    const video = videoRef.current;
    if (video) {
      video.currentTime = 0;
      video.muted = false;
      const playPromise = video.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {
          if (!videoRef.current || finishedRef.current) return;
          // Desktop browser autoplay policy fallback: play muted seamlessly
          videoRef.current.muted = true;
          void videoRef.current.play().catch(() => {
            notifyPlaybackStarted();
            handleVideoEnded();
          });
        });
      }
    }

    return () => {
      window.clearTimeout(skipTimer);
      window.clearTimeout(skipFallbackTimer);
      window.clearTimeout(bgInitFallbackTimer);
      window.clearTimeout(safetyTimer);
      const v = videoRef.current;
      if (v) {
        v.pause();
        v.removeAttribute('src');
        v.load();
      }
    };
  }, [finishIntro, handleVideoEnded, notifyPlaybackStarted]);

  const canSkip = showSkip && !fadingOut && (engineReady || skipFallbackReady);

  return (
    <div
      role="presentation"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={() => {
        if (canSkip) finishIntro();
      }}
      style={{ backgroundColor: '#000000' }}
      className={`fixed -inset-1 z-[200] flex items-center justify-center bg-black transition-opacity duration-350 ease-out ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="relative aspect-square w-full max-w-[min(100vw,100dvh)] overflow-hidden bg-black">
        <video
          ref={videoRef}
          src="/intro.mp4"
          poster={BLACK_POSTER_DATA_URI}
          playsInline
          preload="auto"
          controls={false}
          disablePictureInPicture
          disableRemotePlayback
          controlsList="nodownload nofullscreen noremoteplayback"
          onLoadedData={() => setVideoReady(true)}
          onPlaying={() => {
            setVideoReady(true);
            notifyPlaybackStarted();
          }}
          onEnded={handleVideoEnded}
          onError={() => {
            notifyPlaybackStarted();
            handleVideoEnded();
          }}
          className={`pointer-events-none h-full w-full scale-[1.03] select-none object-cover transition-opacity duration-150 ${
            videoReady ? 'opacity-100' : 'opacity-0'
          }`}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ boxShadow: 'inset 0 0 28px 16px #000000' }}
        />
      </div>
    </div>
  );
};
