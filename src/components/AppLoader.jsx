import React from 'react';
import './AppLoader.css';

export default function AppLoader({ text = 'LOADING...', subtext = '' }) {
  const loaderSrc = (typeof window !== 'undefined' && window.location.protocol === 'file:')
    ? './loader.gif'
    : '/loader.gif';

  return (
    <div className="mts-loader-fullscreen" role="status" aria-live="polite">
      <img
        src={loaderSrc}
        alt={text || 'Loading'}
        className="mts-loader-gif"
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
