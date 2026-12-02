import { useState, type FormEvent } from "react";
import { erc721Abi, getAddress, type Address } from "viem";
import { agentIdForDeploy, publicClient } from "./config";

const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

// A plain link to this page, never a login or pairing code: scanning it only opens the
// site inside the wallet app's own browser, which already uses the wallet that holds Agent ID.
const siteUrl = `${window.location.origin}${window.location.pathname}`;
const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=${encodeURIComponent(siteUrl)}`;

type Lookup = { address: Address; holds: boolean } | { message: string };

export function ConnectHelp({ connected, agentIdAddress }: { connected?: Address; agentIdAddress?: Address }) {
  const [qrFailed, setQrFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [input, setInput] = useState("");
  const [lookup, setLookup] = useState<Lookup>();
  const [checking, setChecking] = useState(false);
  const agentId = agentIdAddress ?? agentIdForDeploy;

  async function check(e: FormEvent) {
    e.preventDefault();
    setLookup(undefined);
    setChecking(true);
    try {
      const address = getAddress(input.trim());
      const balance = await publicClient.readContract({
        address: agentId,
        abi: erc721Abi,
        functionName: "balanceOf",
        args: [address],
      });
      setLookup({ address, holds: balance > 0n });
    } catch (err) {
      setLookup({ message: err instanceof Error ? err.message : String(err) });
    } finally {
      setChecking(false);
    }
  }

  function copy() {
    navigator.clipboard
      .writeText(siteUrl)
      .then(() => setCopied(true))
      .catch(() => {});
  }

  return (
    <div className="card">
      <h3>Use your Agentic Wallet</h3>
      <p className="muted">
        Agent ID belongs to the Agentic Wallet address, which is a different address from the main Binance Wallet and
        cannot be transferred. Open this page from the wallet that holds it: scan the code with the Binance App's
        scanner, and the page opens inside that wallet's own browser.
      </p>
      {!qrFailed ? (
        <img className="qr" src={qrSrc} alt="QR code for this page" width={220} height={220} onError={() => setQrFailed(true)} />
      ) : (
        <p className="muted small">The QR image could not load. Use the link below instead.</p>
      )}
      <code className="address">{siteUrl}</code>
      <div className="actions">
        <button className="ghost" onClick={copy} type="button">
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
      <p className="muted small">
        This is a plain link to this page, not a login or pairing code. It signs nothing, and this app never asks for a
        seed phrase or private key.
      </p>

      {connected && (
        <p className="muted small">
          Connected now: <code>{short(connected)}</code>
          {connected.toLowerCase() !== agentId.toLowerCase() ? " (this is the wallet app's main account)" : ""}
        </p>
      )}

      <h4 className="card-sub">Which address holds the Agent ID?</h4>
      <form onSubmit={check}>
        <label>
          Address to check
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="0x…"
            spellCheck={false}
            autoCapitalize="none"
          />
        </label>
        <button disabled={checking || !input.trim()} type="submit">
          {checking ? "Checking…" : "Check address"}
        </button>
      </form>
      {lookup && "message" in lookup && <p className="error">{lookup.message}</p>}
      {lookup && "holds" in lookup && (
        <p className={lookup.holds ? "badge yes" : "badge no"}>
          {lookup.holds
            ? `${short(lookup.address)} holds an Agent ID`
            : `${short(lookup.address)} has no Agent ID`}
        </p>
      )}
      <p className="muted small">
        Every action has to come from the address holding the Agent ID, because the board checks it on-chain. Claim one
        in the Binance App: Wallet → homepage banner → Agent ID.
      </p>
    </div>
  );
}
