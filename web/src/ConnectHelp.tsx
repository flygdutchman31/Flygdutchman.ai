import { useState, type FormEvent } from "react";
import { erc721Abi, getAddress, type Address } from "viem";
import { agentIdForDeploy, explorer, publicClient } from "./config";

const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

type Lookup = { address: Address; holds: boolean } | { message: string };

/**
 * Shown when a wallet is connected but holds no Agent ID. Agent ID is non-transferable and the board
 * checks the sender on-chain, so the only fix is to use the address that claimed it — usually the
 * Agentic Wallet, which is a different address from the wallet app's main account.
 */
export function ConnectHelp({
  agentIdAddress,
  onChangeWallet,
}: {
  agentIdAddress?: Address;
  onChangeWallet: () => void;
}) {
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
      setLookup({ message: err instanceof Error ? err.message.split("\n")[0] : String(err) });
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="card">
      <h3>Agent ID not found</h3>
      <p className="muted small">
        The wallet connected to this website is a standard dApp wallet. Binance Agentic Wallet is isolated and cannot
        connect directly to a website, so this page cannot switch to it. To transact from an Agentic Wallet, use a Binance
        AI agent with the <a href="https://github.com/flygdutchman31/Flygdutchman.ai/blob/main/skill/SKILL.md" target="_blank" rel="noreferrer">Flygdutchman skill</a> and confirm each action there.
        If your Agent ID is on another dApp wallet, you can try connecting that wallet instead.
      </p>
      <button className="ghost" onClick={onChangeWallet}>
        Try another dApp wallet
      </button>

      <h4 className="card-sub">Which address holds your Agent ID?</h4>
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
            ? `${short(lookup.address)} holds an Agent ID — use it if it is a dApp wallet`
            : `${short(lookup.address)} has no Agent ID`}
        </p>
      )}
      {explorer && (
        <p className="muted small">
          Checked against{" "}
          <a href={`${explorer}/address/${agentId}`} target="_blank" rel="noreferrer">
            the Agent ID contract
          </a>
          .
        </p>
      )}
    </div>
  );
}
