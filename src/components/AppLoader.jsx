import React from 'react';
import './AppLoader.css';

export default function AppLoader({ text = 'LOADING...', subtext = '' }) {
  const loaderSrc = (typeof window !== 'undefined' && window.location.protocol === 'file:')
    ? './loader.webm'
    : '/loader.webm';

  return (
    <div className="mts-loader-fullscreen" role="status" aria-live="polite">
      <video
        className="mts-loader-video"
        src={loaderSrc}
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        aria-hidden="true"
      />

      {text && (
        <div className="mts-loader-title">
          {text}
        </div>
      )}
      {subtext && (
        <div className="mts-loader-sub">
          {subtext}
        </div>
      )}
    </div>
  );
}
