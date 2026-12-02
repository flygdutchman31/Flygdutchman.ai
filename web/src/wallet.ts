import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createWalletClient, custom, getAddress, type Address, type EIP1193Provider } from "viem";
import { chain } from "./config";

declare global {
  interface Window {
    ethereum?: EIP1193Provider;
    binancew3w?: { ethereum?: EIP1193Provider };
  }
}

export type BrandId = "binance" | "metamask" | "trust" | "okx";

export type Detected = { key: string; name: string; icon?: string; rdns?: string; provider: EIP1193Provider };
export type Active = { key: string; name: string; icon?: string };

type Announce = { info: { uuid: string; name: string; icon: string; rdns: string }; provider: EIP1193Provider };

export const BRAND_RDNS: Record<BrandId, string[]> = {
  binance: ["com.binance.wallet", "com.binance.w3w"],
  metamask: ["io.metamask", "io.metamask.mobile", "io.metamask.flask"],
  trust: ["com.trustwallet.app"],
  okx: ["com.okex.wallet"],
};

// Public, non-secret WalletConnect Cloud project id. The QR option is hidden when unset.
export const wcProjectId = (import.meta.env.VITE_WC_PROJECT_ID as string | undefined) || undefined;
export const isMobile = typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

const STORE = "fd.wallet";

/** Universal link that opens this page inside the wallet app's own dApp browser. */
export function openInAppLink(id: BrandId): string {
  const url = location.href.split("#")[0];
  switch (id) {
    case "binance": {
      // Same format the Binance Wallet adapters use (base64 path + query).
      const deeplink =
        `bnc://app.binance.com/mp/app?appId=yFK5FCqYprrXDiVFbhyRx7` +
        `&startPagePath=${btoa("/pages/browser/index")}` +
        `&startPageQuery=${btoa(`url=${url}&defaultChainId=${chain.id}`)}`;
      return `https://app.binance.com/en/download?_dp=${btoa(deeplink)}`;
    }
    case "metamask":
      return `https://metamask.app.link/dapp/${url.replace(/^https?:\/\//, "")}`;
    case "trust":
      return `https://link.trustwallet.com/open_url?coin_id=20000714&url=${encodeURIComponent(url)}`;
    case "okx":
      return `https://www.okx.com/download?deeplink=${encodeURIComponent(`okx://wallet/dapp/url?dappUrl=${encodeURIComponent(url)}`)}`;
  }
}

export function useWallet() {
  const [detected, setDetected] = useState<Detected[]>([]);
  const [provider, setProvider] = useState<EIP1193Provider>();
  const [active, setActive] = useState<Active>();
  const [account, setAccount] = useState<Address>();
  const [chainId, setChainId] = useState<number>();
  const [modalOpen, setModalOpen] = useState(false);
  const wcRef = useRef<{ disconnect: () => Promise<void> } | undefined>(undefined);
  const restored = useRef(false);

  // EIP-6963 discovery, plus the legacy injected providers (Binance in-app browser may only inject these).
  useEffect(() => {
    const found = new Map<string, Detected>();
    const publish = () => setDetected([...found.values()]);
    const onAnnounce = (e: Event) => {
      const d = (e as CustomEvent<Announce>).detail;
      if (!d?.provider || !d.info) return;
      const key = d.info.rdns || d.info.uuid;
      found.set(key, { key, name: d.info.name, icon: d.info.icon, rdns: d.info.rdns, provider: d.provider });
      publish();
    };
    window.addEventListener("eip6963:announceProvider", onAnnounce);
    window.dispatchEvent(new Event("eip6963:requestProvider"));
    const t = setTimeout(() => {
      const bn = window.binancew3w?.ethereum;
      const hasBinance = [...found.values()].some((d) => BRAND_RDNS.binance.includes(d.rdns ?? ""));
      if (bn && !hasBinance) found.set("com.binance.wallet", { key: "com.binance.wallet", name: "Binance Wallet", rdns: "com.binance.wallet", provider: bn });
      if (found.size === 0 && window.ethereum) found.set("injected", { key: "injected", name: "Browser Wallet", provider: window.ethereum });
      publish();
    }, 250);
    return () => {
      clearTimeout(t);
      window.removeEventListener("eip6963:announceProvider", onAnnounce);
    };
  }, []);

  const use = useCallback((p: EIP1193Provider, info: Active, addr?: Address) => {
    setProvider(p);
    setActive(info);
    if (addr) setAccount(addr);
    localStorage.setItem(STORE, info.key);
  }, []);

  // Silent reconnect: previous wallet, or the Binance in-app browser. eth_accounts never prompts.
  useEffect(() => {
    if (restored.current || detected.length === 0) return;
    const saved = localStorage.getItem(STORE);
    const inBinance = !!window.binancew3w?.ethereum;
    const pick = detected.find((d) => d.key === saved) ?? (inBinance ? detected.find((d) => BRAND_RDNS.binance.includes(d.rdns ?? "")) : undefined);
    if (!pick) return;
    restored.current = true;
    pick.provider
      .request({ method: "eth_accounts" })
      .then((accs) => {
        if (accs[0]) use(pick.provider, { key: pick.key, name: pick.name, icon: pick.icon }, getAddress(accs[0]));
      })
      .catch(() => {});
  }, [detected, use]);

  useEffect(() => {
    if (!restored.current && localStorage.getItem(STORE) === "walletconnect" && wcProjectId) {
      restored.current = true;
      void startWalletConnect(() => {}, true).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!provider) return;
    const onAccounts = (accs: string[]) => setAccount(accs[0] ? getAddress(accs[0]) : undefined);
    const onChain = (id: string | number) => setChainId(Number(id));
    provider.request({ method: "eth_chainId" }).then(onChain).catch(() => {});
    provider.on("accountsChanged", onAccounts as never);
    provider.on("chainChanged", onChain as never);
    return () => {
      provider.removeListener("accountsChanged", onAccounts as never);
      provider.removeListener("chainChanged", onChain as never);
    };
  }, [provider]);

  const connectInjected = useCallback(
    async (d: Detected) => {
      const accs = await d.provider.request({ method: "eth_requestAccounts" });
      if (!accs[0]) throw new Error("No account was shared by the wallet.");
      use(d.provider, { key: d.key, name: d.name, icon: d.icon }, getAddress(accs[0]));
    },
    [use],
  );

  /** Loads WalletConnect on demand; `onUri` receives the pairing URI to show as a QR code. */
  async function startWalletConnect(onUri: (uri: string) => void, restoreOnly = false) {
    if (!wcProjectId) throw new Error("WalletConnect is not configured for this site.");
    const { EthereumProvider } = await import("@walletconnect/ethereum-provider");
    const p = await EthereumProvider.init({
      projectId: wcProjectId,
      chains: [chain.id],
      showQrModal: false,
      metadata: {
        name: "Flygdutchman",
        description: "Agent bounty board on BNB Chain",
        url: location.origin,
        icons: [`${location.origin}${import.meta.env.BASE_URL}favicon.svg`],
      },
    });
    if (restoreOnly && !p.session) return;
    p.on("display_uri", onUri);
    if (!p.session) await p.connect();
    wcRef.current = p;
    const accs = (await p.request({ method: "eth_accounts" })) as string[];
    use(p as unknown as EIP1193Provider, { key: "walletconnect", name: "WalletConnect" }, accs[0] ? getAddress(accs[0]) : undefined);
  }
  const connectWalletConnect = useCallback(startWalletConnect, [use]); // eslint-disable-line react-hooks/exhaustive-deps

  const disconnect = useCallback(async () => {
    localStorage.removeItem(STORE);
    if (active?.key === "walletconnect") await wcRef.current?.disconnect().catch(() => {});
    else await provider?.request({ method: "wallet_revokePermissions" as never, params: [{ eth_accounts: {} }] as never }).catch(() => {});
    wcRef.current = undefined;
    setProvider(undefined);
    setActive(undefined);
    setAccount(undefined);
    setChainId(undefined);
  }, [active, provider]);

  const walletClient = useMemo(
    () => (provider ? createWalletClient({ chain, transport: custom(provider) }) : undefined),
    [provider],
  );

  const ensureChain = useCallback(async () => {
    if (!walletClient || chainId === chain.id) return;
    try {
      await walletClient.switchChain({ id: chain.id });
    } catch {
      await walletClient.addChain({ chain });
    }
  }, [walletClient, chainId]);

  return {
    detected,
    active,
    account,
    chainId,
    wrongChain: !!account && chainId !== undefined && chainId !== chain.id,
    walletClient,
    modalOpen,
    openModal: () => setModalOpen(true),
    closeModal: () => setModalOpen(false),
    connectInjected,
    connectWalletConnect,
    disconnect,
    ensureChain,
  };
}

export type Wallet = ReturnType<typeof useWallet>;
