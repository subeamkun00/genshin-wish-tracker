import { useState } from "react";
import { getGameImage, type GameImageKind, type GameImageVariant } from "../lib/gameImages";

type Props = {
  name: string;
  kind: GameImageKind;
  variant?: GameImageVariant;
  className?: string;
  alt?: string;
};

export default function GameItemImage({
  name,
  kind,
  variant = "icon",
  className = "",
  alt,
}: Props) {
  const [failed, setFailed] = useState(false);
  const src = getGameImage(name, kind, variant);

  if (!src || failed) {
    return (
      <div className={`flex items-center justify-center bg-gradient-to-br from-indigo-900 to-slate-950 text-sm font-bold text-indigo-200 ${className}`}>
        {name.slice(0, 1).toUpperCase()}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt ?? name}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
