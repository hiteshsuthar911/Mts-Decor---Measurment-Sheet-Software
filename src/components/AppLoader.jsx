import React from 'react';
import './AppLoader.css';
import { getPublicAssetUrl } from '../utils/assetPath';

export default function AppLoader({ text, subtext, message, subMessage }) {
  const titleText = text || message || 'LOADING...';
  const subtitleText = subtext || subMessage || '';
  const loaderSrc = getPublicAssetUrl('loader.webm');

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

      {titleText && (
        <div className="mts-loader-title">
          {titleText}
        </div>
      )}
      {subtitleText && (
        <div className="mts-loader-sub">
          {subtitleText}
        </div>
      )}
    </div>
  );
}
