import type { BrandId } from "./wallet";

// BNB mark, used only for the Binance Wallet entry in the wallet list.
export const BNB_PATH =
  "M16 3l7.4 7.4-2.4 2.4-5-5-5 5-2.4-2.4zM16 29l7.4-7.4-2.4-2.4-5 5-5-5-2.4 2.4zM16 13.6l2.4 2.4-2.4 2.4-2.4-2.4zM6.2 13.6l2.4 2.4-2.4 2.4-2.4-2.4zM25.8 13.6l2.4 2.4-2.4 2.4-2.4-2.4z";

// Flygdutchman's own ship mark (32-unit grid); hero3d.ts extrudes the same polygons.
export const SHIP_PATH =
  "M3 20.5H29L25.5 26.5H7.5ZM15.3 3H16.7V20.5H15.3ZM17.6 5.5L24.5 7L25.2 13L24 18.5H17.6ZM14.4 6V18.5H6ZM16.7 3L21 4.3L16.7 5.6Z";

export function ShipMark({ size = 20, color = "#F0B90B" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path d={SHIP_PATH} fill={color} />
    </svg>
  );
}

function Tile({ bg, children }: { bg: string; children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">
      <rect width="40" height="40" rx="11" fill={bg} />
      {children}
    </svg>
  );
}

export function BrandIcon({ id }: { id: BrandId | "walletconnect" }) {
  switch (id) {
    case "binance":
      return (
        <Tile bg="#14151A">
          <g transform="translate(6 6) scale(0.875)">
            <path d={BNB_PATH} fill="#F0B90B" />
          </g>
        </Tile>
      );
    case "metamask":
      return (
        <Tile bg="#FFF5EC">
          <path d="M31 9l-9 6.6 1.7-3.9z" fill="#E2761B" />
          <path d="M9 9l8.9 6.7-1.6-4z" fill="#E4761B" />
          <path d="M9 9l2.3 9.4-1.6 6.3 4.4 4.5 5.9-2.3 5.9 2.3 4.4-4.5-1.6-6.3L31 9l-9 6.6h-4z" fill="#F6851B" />
          <path d="M14.5 21.5l2.2 1.4-2.7 1.2zM25.5 21.5l-2.2 1.4 2.7 1.2z" fill="#233447" />
          <path d="M16.8 27.5l3.2 1.4 3.2-1.4-.4 2.4H17.2z" fill="#C0AD9E" />
        </Tile>
      );
    case "trust":
      return (
        <Tile bg="#0500FF">
          <path d="M20 8l9 3.3c0 9.8-3.9 17-9 20.7-5.1-3.7-9-10.9-9-20.7z" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M20 8l9 3.3c0 9.8-3.9 17-9 20.7z" fill="#48FF91" />
        </Tile>
      );
    case "okx":
      return (
        <Tile bg="#000">
          <g fill="#fff">
            <rect x="9" y="9" width="7" height="7" />
            <rect x="24" y="9" width="7" height="7" />
            <rect x="16.5" y="16.5" width="7" height="7" />
            <rect x="9" y="24" width="7" height="7" />
            <rect x="24" y="24" width="7" height="7" />
          </g>
        </Tile>
      );
    case "walletconnect":
      return (
        <Tile bg="#3396FF">
          <path
            d="M12.6 15.6c4.1-4 10.7-4 14.8 0l.5.5c.2.2.2.5 0 .7l-1.7 1.6c-.1.1-.3.1-.4 0l-.7-.7c-2.8-2.8-7.4-2.8-10.3 0l-.7.7c-.1.1-.3.1-.4 0l-1.7-1.6c-.2-.2-.2-.5 0-.7zm18.3 3.4l1.5 1.5c.2.2.2.5 0 .7l-6.8 6.6c-.2.2-.5.2-.7 0l-4.8-4.7c-.1-.1-.1-.1-.2 0l-4.8 4.7c-.2.2-.5.2-.7 0L7.6 21.2c-.2-.2-.2-.5 0-.7l1.5-1.5c.2-.2.5-.2.7 0l4.8 4.7c.1.1.1.1.2 0l4.8-4.7c.2-.2.5-.2.7 0l4.8 4.7c.1.1.1.1.2 0l4.8-4.7c.3-.2.6-.2.8 0z"
            fill="#fff"
          />
        </Tile>
      );
  }
}
