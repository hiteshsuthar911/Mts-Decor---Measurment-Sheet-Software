import React from 'react';
import './AppLoader.css';

export default function AppLoader({ text = 'LOADING...', subtext = '' }) {
  const loaderSrc = `${import.meta.env.BASE_URL}loader.gif`;

  return (
    <div className="mts-loader-wrap" role="status" aria-live="polite">
      <div className="mts-loader-gif-stage">
        <img
          src={loaderSrc}
          alt={text || 'Loading'}
          className="mts-loader-gif"
          width={156}
          height={156}
        />
      </div>

      <div className="mts-loader-track" aria-hidden="true">
        <div className="mts-loader-bar" />
      </div>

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
