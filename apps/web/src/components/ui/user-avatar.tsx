"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { initialOf } from "@/lib/user-initial";
import { cn } from "@/lib/utils";

type UserAvatarProps = {
  name: string;
  avatarUrl: string | null | undefined;
  /** xs = 20px (inline lists), sm = 24px, md = 32px. */
  size?: "xs" | "sm" | "md";
  className?: string;
};

/**
 * Avatar image with initial fallback (T-13). Base UI shows the fallback when there
 * is no URL or the image fails to load (e.g. avatar just removed → 404).
 */
export function UserAvatar({ name, avatarUrl, size = "sm", className }: UserAvatarProps) {
  return (
    <Avatar
      size={size === "md" ? "default" : "sm"}
      className={cn(size === "xs" && "size-5", className)}
    >
      {avatarUrl ? <AvatarImage src={avatarUrl} alt="" /> : null}
      <AvatarFallback className={cn("bg-muted", size === "xs" ? "text-[10px]" : "text-[11px]")}>
        {initialOf(name)}
      </AvatarFallback>
    </Avatar>
  );
}
