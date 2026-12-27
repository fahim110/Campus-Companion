"use client";

import { useState } from "react";

export default function UserAvatar({ name, src, className = "", imageClassName = "", alt = "" }) {
  const [failedSrc, setFailedSrc] = useState("");
  const initials = (name || "Student").trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const showImage = Boolean(src) && failedSrc !== src;
  return (
    <span className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#e8eee7] font-semibold text-[#285d49] ${className}`}>
      {showImage ? <img src={src} alt={alt} className={`h-full w-full object-cover ${imageClassName}`} onError={() => setFailedSrc(src)} /> : initials}
    </span>
  );
}
