import { useEffect, useState } from "react";
import { formatEther } from "viem";
import { chain, explorer, publicClient } from "./config";
import { BrandIcon } from "./walletIcons";
import { BRAND_RDNS, isMobile, openInAppLink, wcProjectId, type BrandId, type Detected, type Wallet } from "./wallet";

const BRANDS: { id: BrandId; name: string }[] = [
  { id: "binance", name: "Binance Wallet" },
  { id: "metamask", name: "MetaMask" },
  { id: "trust", name: "Trust Wallet" },
  { id: "okx", name: "OKX Wallet" },
];

type View =
  | { kind: "list" }
  | { kind: "connecting"; name: string; icon: React.ReactNode; retry: () => void; error?: string }
  | { kind: "qr"; title: string; hint: string; value?: string; link?: string; icon: React.ReactNode; error?: string };

const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

function errText(e: unknown) {
  const m = e instanceof Error ? e.message : String(e);
  return /reject|denied|cancel/i.test(m) ? "Request was declined in the wallet." : m.split("\n")[0].slice(0, 160);
}

function Qr({ value, icon }: { value?: string; icon: React.ReactNode }) {
  const [svg, setSvg] = useState<string>();
  useEffect(() => {
    setSvg(undefined);
    if (!value) return;
    let live = true;
    import("qrcode")
      .then((q) =>
        q.toString(value, { type: "svg", errorCorrectionLevel: "M", margin: 0, color: { dark: "#0b0b0d", light: "#ffffff" } }).then((s) => live && setSvg(s)),
      )
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [value]);
  return (
    <div className="wm-qr">
      {svg ? <div className="wm-qr-code" dangerouslySetInnerHTML={{ __html: svg }} /> : <div className="wm-qr-skeleton" />}
      {svg && <span className="wm-qr-logo">{icon}</span>}
    </div>
  );
}

function DetectedIcon({ d }: { d: Detected }) {
  return d.icon ? <img src={d.icon} alt="" width={40} height={40} className="wm-img" /> : <BrandIcon id="binance" />;
}

export function WalletModal({ wallet }: { wallet: Wallet }) {
  const [view, setView] = useState<View>({ kind: "list" });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!wallet.modalOpen) return;
    setView({ kind: "list" });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && wallet.closeModal();
    window.addEventListener("keydown", onKey);
    document.body.classList.add("wm-lock");
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.classList.remove("wm-lock");
    };
  }, [wallet.modalOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (wallet.account && wallet.modalOpen && view.kind !== "list") wallet.closeModal();
  }, [wallet.account]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!wallet.modalOpen) return null;

  const findBrand = (id: BrandId) => wallet.detected.find((d) => BRAND_RDNS[id].includes(d.rdns ?? ""));
  const others = wallet.detected.filter((d) => !Object.values(BRAND_RDNS).flat().includes(d.rdns ?? ""));

  function connectDetected(d: Detected, icon: React.ReactNode) {
    const run = () => {
      setView({ kind: "connecting", name: d.name, icon, retry: run });
      wallet.connectInjected(d).catch((e) => setView({ kind: "connecting", name: d.name, icon, retry: run, error: errText(e) }));
    };
    run();
  }

  function startWc(title: string, icon: React.ReactNode) {
    setView({ kind: "qr", title, hint: "Scan with your wallet app to connect", icon });
    wallet
      .connectWalletConnect((uri) => setView({ kind: "qr", title, hint: "Scan with your wallet app to connect", value: uri, icon }))
      .catch((e) => setView({ kind: "qr", title, hint: "Scan with your wallet app to connect", icon, error: errText(e) }));
  }

  function pickBrand(id: BrandId, name: string) {
    const icon = <BrandIcon id={id} />;
    const d = findBrand(id);
    if (d) return connectDetected(d, icon);
    if (wcProjectId) return startWc(name, icon);
    // No pairing session: encode the wallet's own "open this page in the app" link, so the row
    // always shows a QR instead of navigating on a phone to a page that opens nothing.
    const link = openInAppLink(id);
    setView({
      kind: "qr",
      title: name,
      hint: `Scan with your phone camera to open this board inside ${name}, where its wallet is already connected.`,
      value: link,
      link,
      icon,
    });
  }

  const rows = (
    <ul className="wm-list">
      {others.map((d) => (
        <li key={d.key}>
          <button className="wm-row" onClick={() => connectDetected(d, <DetectedIcon d={d} />)}>
            <DetectedIcon d={d} />
            <span>{d.name}</span>
            <em className="wm-tag ok">Installed</em>
          </button>
        </li>
      ))}
      {BRANDS.map((b) => {
        const installed = !!findBrand(b.id);
        return (
          <li key={b.id}>
            <button className="wm-row" onClick={() => pickBrand(b.id, b.name)}>
              <BrandIcon id={b.id} />
              <span>
                {b.name}
                {b.id === "binance" && <small>Regular dApp wallet, not Agentic Wallet</small>}
              </span>
              <em className={`wm-tag ${installed ? "ok" : ""}`}>{installed ? "Installed" : wcProjectId ? "QR code" : "Scan"}</em>
            </button>
          </li>
        );
      })}
      {wcProjectId && (
        <li>
          <button className="wm-row" onClick={() => startWc("WalletConnect", <BrandIcon id="walletconnect" />)}>
            <BrandIcon id="walletconnect" />
            <span>WalletConnect</span>
            <em className="wm-tag">QR code</em>
          </button>
        </li>
      )}
    </ul>
  );

  const title = view.kind === "list" ? "Connect Wallet" : view.kind === "qr" ? view.title : view.name;

  return (
    <div className="wm-backdrop" onClick={wallet.closeModal}>
      <div className="wm" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <header className="wm-head">
          {view.kind !== "list" ? (
            <button className="wm-icon-btn" aria-label="Back" onClick={() => setView({ kind: "list" })}>
              <svg width="16" height="16" viewBox="0 0 16 16"><path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
            </button>
          ) : (
            <span className="wm-icon-btn ghost" />
          )}
          <h2>{title}</h2>
          <button className="wm-icon-btn" aria-label="Close" onClick={wallet.closeModal}>
            <svg width="14" height="14" viewBox="0 0 14 14"><path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.8" /></svg>
          </button>
        </header>

        {view.kind === "list" && (
          <>
            {rows}
            <p className="wm-foot">
              Connecting shares only your public address from a standard dApp wallet. Binance Agentic Wallet is isolated and
              cannot connect directly to websites; use a Binance AI agent with the <a href="https://github.com/flygdutchman31/Flygdutchman.ai/blob/main/skill/SKILL.md" target="_blank" rel="noreferrer">Flygdutchman skill</a> instead.
              This site never asks for your seed phrase or private key.
            </p>
          </>
        )}

        {view.kind === "connecting" && (
          <div className="wm-connecting">
            <div className={`wm-pulse ${view.error ? "err" : ""}`}>{view.icon}</div>
            {view.error ? (
              <>
                <b>Connection failed</b>
                <p>{view.error}</p>
              </>
            ) : isMobile && !wallet.detected.length ? (
              <>
                <b>Opening {view.name}…</b>
                <p>This board opens inside the app. Tap Connect Wallet there to finish.</p>
              </>
            ) : (
              <>
                <b>Continue in {view.name}</b>
                <p>Accept the connection request in your wallet.</p>
              </>
            )}
            <button className="wm-secondary" onClick={view.retry}>Try again</button>
          </div>
        )}

        {view.kind === "qr" && (
          <div className="wm-qr-view">
            {view.error ? <p className="wm-err">{view.error}</p> : <p>{view.hint}</p>}
            <Qr value={view.value} icon={view.icon} />
            <div className="wm-qr-actions">
              {view.link && (
                <a className="wm-secondary" href={view.link}>
                  Open in app
                </a>
              )}
              {view.value && (
                <button
                  className="wm-secondary"
                  onClick={() =>
                    navigator.clipboard.writeText(view.value!).then(() => {
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1500);
                    })
                  }
                >
                  {copied ? "Copied" : "Copy link"}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function AccountModal({ wallet, open, onClose }: { wallet: Wallet; open: boolean; onClose: () => void }) {
  const [balance, setBalance] = useState<bigint>();
  const [copied, setCopied] = useState(false);
  const { account } = wallet;

  useEffect(() => {
    if (!open || !account) return;
    publicClient.getBalance({ address: account }).then(setBalance).catch(() => {});
  }, [open, account]);

  if (!open || !account) return null;
  const hue = parseInt(account.slice(2, 8), 16) % 360;

  return (
    <div className="wm-backdrop" onClick={onClose}>
      <div className="wm wm-account" role="dialog" aria-modal="true" aria-label="Account" onClick={(e) => e.stopPropagation()}>
        <header className="wm-head">
          <span className="wm-icon-btn ghost" />
          <h2>{wallet.active?.name ?? "Wallet"}</h2>
          <button className="wm-icon-btn" aria-label="Close" onClick={onClose}>
            <svg width="14" height="14" viewBox="0 0 14 14"><path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.8" /></svg>
          </button>
        </header>
        <div className="wm-avatar" style={{ background: `conic-gradient(from 90deg, hsl(${hue} 90% 60%), #F0B90B, hsl(${(hue + 120) % 360} 80% 45%), hsl(${hue} 90% 60%))` }} />
        <b className="wm-addr">{short(account)}</b>
        <span className="wm-bal">{balance === undefined ? "…" : `${Number(formatEther(balance)).toFixed(5)} BNB`}</span>
        <span className={`wm-net ${wallet.wrongChain ? "bad" : ""}`}>
          <i /> {wallet.wrongChain ? "Wrong network" : chain.name}
        </span>
        <div className="wm-actions">
          {wallet.wrongChain && <button onClick={() => wallet.ensureChain()}>Switch to {chain.name}</button>}
          <button className="wm-secondary" onClick={() => navigator.clipboard.writeText(account).then(() => setCopied(true))}>
            {copied ? "Copied" : "Copy address"}
          </button>
          {explorer && (
            <a className="wm-secondary" href={`${explorer}/address/${account}`} target="_blank" rel="noreferrer">
              View on BscScan
            </a>
          )}
          <button
            className="wm-secondary danger"
            onClick={() => {
              void wallet.disconnect();
              onClose();
            }}
          >
            Disconnect
          </button>
        </div>
      </div>
    </div>
  );
}
