import React from "react";
import { Image } from "@/components/ui/image";

export default function MemberAvatar({
  name,
  avatarUrl,
  className = "w-10 h-10",
  textClassName = "text-base",
}) {
  if (avatarUrl) {
    return (
      <Image
        src={avatarUrl}
        alt={name || "Avatar"}
        className={`${className} rounded-full object-cover shrink-0`}
        fittingType="fill"
      />
    );
  }
  return (
    <div
      className={`${className} rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white font-bold shrink-0 ${textClassName}`}
    >
      {(name || "?").charAt(0).toUpperCase()}
    </div>
  );
}