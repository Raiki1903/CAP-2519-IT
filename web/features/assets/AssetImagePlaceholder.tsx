/**
 * Asset picture, or a calm token-styled placeholder with a category icon when the asset has no picture.
 * Layer: feature component. Called by features/assets/AssetDetailModal.tsx, the Custodian and Lab Head pages,
 * features/assets/AssetGalleryCard.tsx, and pages/staff/InventoryPage.tsx.
 * Calls: lucide-react icons.
 * Used by: every asset list and gallery.
 */
import {
  Bot,
  Camera,
  Cpu,
  HardDrive,
  Headphones,
  Keyboard,
  Laptop,
  Monitor,
  Network,
  Package,
  Printer,
  Radio,
  Server,
  Smartphone,
  type LucideIcon,
} from "lucide-react";

type Category =
  | "Computing Array"
  | "Robotic Node"
  | "Mobile Infrastructure"
  | "Sensor Array"
  | "Networking"
  | "Peripheral"
  | string;

interface AssetImagePlaceholderProps {
  category?: Category;
  aspectRatio?: "4/3" | "16/9" | "1/1" | "square";
  imageUrl?: string;
}

/** Matches either a database category code (such as CPU, DEV_KIT, MONITOR) or a display name to one Lucide icon. */
function pickCategoryIcon(category: string): LucideIcon {
  const key = category.trim().toLowerCase();
  if (!key) return Package;
  if (key.includes("laptop") || key.includes("notebook")) return Laptop;
  if (key.includes("monitor") || key.includes("display") || key.includes("screen")) return Monitor;
  if (key.includes("server") || key.includes("rack") || key.includes("nas")) return Server;
  if (key.includes("cpu") || key.includes("gpu") || key.includes("dev") || key.includes("comput")) return Cpu;
  if (key.includes("robot") || key.includes("drone")) return Bot;
  if (key.includes("mobile") || key.includes("phone") || key.includes("tablet")) return Smartphone;
  if (key.includes("sensor") || key.includes("iot") || key.includes("lidar") || key.includes("rf")) return Radio;
  if (key.includes("net") || key.includes("router") || key.includes("switch") || key.includes("wifi")) return Network;
  if (key.includes("periph") || key.includes("keyboard") || key.includes("mouse")) return Keyboard;
  if (key.includes("print") || key.includes("scanner")) return Printer;
  if (key.includes("cam") || key.includes("photo") || key.includes("video")) return Camera;
  if (key.includes("audio") || key.includes("mic") || key.includes("head")) return Headphones;
  if (key.includes("storage") || key.includes("drive") || key.includes("ssd") || key.includes("hdd")) return HardDrive;
  return Package;
}

/**
 * Shows `imageUrl` cropped to the box, or a muted placeholder with a category icon when no photo is set.
 *
 * @param category the asset's category, used to pick the placeholder icon
 * @param aspectRatio "4/3" (default), "16/9", "1/1", or "square"
 * @param imageUrl the asset's picture, if it has one
 */
export function AssetImagePlaceholder({
  category = "",
  aspectRatio = "4/3",
  imageUrl,
}: AssetImagePlaceholderProps) {
  const Icon = pickCategoryIcon(category);
  const aspectClass =
    aspectRatio === "1/1" || aspectRatio === "square"
      ? "aspect-square"
      : aspectRatio === "16/9"
        ? "aspect-video"
        : "aspect-[4/3]";

  if (imageUrl) {
    return (
      <div className={`relative w-full ${aspectClass} overflow-hidden bg-muted`}>
        <img
          src={imageUrl}
          alt={category || "Asset photo"}
          className="absolute inset-0 size-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative w-full ${aspectClass} overflow-hidden bg-muted text-muted-foreground border-b border-border flex items-center justify-center`}
    >
      <Icon className="size-8 opacity-60" strokeWidth={1.5} aria-hidden="true" />
    </div>
  );
}
