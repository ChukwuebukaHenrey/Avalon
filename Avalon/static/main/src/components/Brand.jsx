// Avalon brand assets (brief I4), made from Ebuka's logo files assests/logo1.png
// (wordmark) and assests/logo2.png (mark): the black mark on a yellow tile,
// and the wordmark in yellow for the black band.
import React from 'react';
import mark from '../assets/avalon-mark.png';
import wordmark from '../assets/avalon-wordmark-yellow.png';

export function LogoTile({ className = 'band-logo' }) {
  return (
    <span className={className}>
      <img src={mark} alt="" />
    </span>
  );
}

// If the image can't load, fall back to the name as yellow text so the band
// never shows a broken image.
export function Wordmark() {
  const [failed, setFailed] = React.useState(false);
  if (failed) return <span className="band-name">Avalon</span>;
  return <img className="band-wordmark" src={wordmark} alt="Avalon" onError={() => setFailed(true)} />;
}
