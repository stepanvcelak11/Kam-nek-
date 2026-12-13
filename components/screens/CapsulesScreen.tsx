"use client";
import { Countdown } from "@/components/Countdown";
import { Capsules } from "@/components/Capsules";
import { Wishlist } from "@/components/Wishlist";

export function CapsulesScreen() {
  return (
    <div className="space-y-4">
      <Countdown />
      <Capsules />
      <Wishlist />
    </div>
  );
}
