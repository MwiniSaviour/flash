import type { ImageAsset, RideClassId } from "./types";

/**
 * The photo shown beside a ride class. Each frame names the vehicle it shows,
 * so the card stays honest if the class copy changes later.
 */
export const rideClassImages: Record<RideClassId, ImageAsset> = {
  "flash-bike": {
    src: "/assets/images/ride-keke.jpg",
    alt: "A yellow keke carrying passengers around a roundabout",
  },
  "flash-go": {
    src: "/assets/images/ride-taxi.jpg",
    alt: "A blue and white taxi waiting at a junction",
  },
  "flash-xl": {
    src: "/assets/images/ride-minibus.jpg",
    alt: "A white minibus loading passengers beside a roadside market",
  },
  "flash-comfort": {
    src: "/assets/images/ride-bus.jpg",
    alt: "A red coach bus parked under a clear sky",
  },
};

export function rideClassImage(rideClassId: string | null | undefined): ImageAsset {
  return rideClassImages[rideClassId as RideClassId] ?? rideClassImages["flash-go"];
}
