export const naira = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN" });

export function isPickupChannel(channel: string) {
  return channel.trim().toLowerCase() === "pickup";
}

// Pickup orders use the same stages as deliveries, with friendlier names.
export function statusLabel(status: string, isPickup: boolean) {
  if (isPickup) {
    if (status === "SHIPPED") return "READY FOR PICKUP";
    if (status === "DELIVERED") return "COLLECTED";
  }
  return status;
}