"use client";
/* Arc Voucher — standalone prepaid-voucher dApp (light teal). Self-contained.
   ABI preserved: issue(label,codeHash)payable/redeem(id,code)/get/getIssuer/total. */
import { useEffect, useState } from "react";
import { useAccount, useConnect, useDisconnect, useChainId, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseEther, formatEther, keccak256, toBytes } from "viem";
const C = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0") as `0x${string}`;
const CHAIN = 5042002, HEX = "0x4CEF52", ZH = ("0x" + "0".repeat(64)) as `0x${string}`;
const ABI = [
  { name: "issue", type: "function", stateMutability: "payable", inputs: [{ name: "label", type: "string" }, { name: "codeHash", type: "bytes32" }], outputs: [{ type: "uint256" }] },
  { name: "redeem", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }, { name: "code", type: "string" }], outputs: [] },
  { name: "get", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "issuer", type: "address" }, { name: "label", type: "string" }, { name: "value", type: "uint256" }, { name: "codeHash", type: "bytes32" }, { name: "redeemed", type: "bool" }, { name: "holder", type: "address" }] }] },
  { name: "getIssuer", type: "function", stateMutability: "view", inputs: [{ name: "u", type: "address" }], outputs: [{ type: "uint256[]" }] },
  { name: "total", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;
const cut = (a?: string) => a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "";
const usd = (w?: bigint) => w === undefined ? "0.00" : Number(formatEther(w)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
async function toArc() { const e = (window as any).ethereum; if (!e) return; try { await e.request({ method: "wallet_addEthereumChain", params: [{ chainId: HEX, chainName: "Arc Testnet", nativeCurrency: { name: "USDC", symbol: "USDC", decimals: 18 }, rpcUrls: ["https://rpc.testnet.arc.network"], blockExplorerUrls: ["https://testnet.arcscan.app"] }] }); } catch { try { await e.request({ method: "wallet_switchEthereumChain", params: [{ chainId: HEX }] }); } catch {} } }
const CSS = `
.vc{--bg:#eefbf8;--card:#fff;--bd:#cdeee6;--bd2:#b6e2d7;--mut:#4f7a72;--txt:#0c2e29;--acc:#0d9488;--acc2:#0f766e;min-height:100vh;background:var(--bg);color:var(--txt);font-family:'Manrope','Segoe UI',system-ui,sans-serif}
.vc *{box-sizing:border-box}.vc a{color:var(--acc);text-decoration:none}.vc .mono{font-family:'IBM Plex Mono',ui-monospace,monospace}
.vc header{display:flex;align-items:center;gap:10px;padding:15px 6vw;border-bottom:1px solid #d7f0ea;background:#fff}
.vc .logo{display:flex;align-items:center;gap:9px;font-weight:800;font-size:16px}
.vc .mark{width:32px;height:32px;border-radius:9px;background:var(--acc);display:grid;place-items:center;font-size:15px}
.vc .chip{font-size:11px;color:var(--mut);border:1px solid var(--bd2);border-radius:99px;padding:3px 10px}
.vc .btn{border:0;border-radius:10px;font:inherit;font-weight:700;cursor:pointer;padding:9px 16px;transition:.15s}.vc .btn:disabled{opacity:.5;cursor:not-allowed}
.vc .pri{background:var(--acc);color:#fff}.vc .pri:hover:not(:disabled){background:var(--acc2)}.vc .red{background:#dc2626;color:#fff}
.vc .wrap{max-width:880px;margin:0 auto;padding:24px 22px 60px}
.vc .tabs{display:inline-flex;gap:4px;background:#fff;border:1px solid var(--bd);border-radius:12px;padding:4px;margin-bottom:16px}
.vc .tab{border:0;background:none;color:var(--mut);font:inherit;font-weight:700;font-size:13px;padding:8px 16px;border-radius:9px;cursor:pointer}.vc .tab.on{background:var(--acc);color:#fff}
.vc .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:14px}
.vc .tk{background:#fff;border:1px solid var(--bd);border-radius:14px;padding:16px;position:relative;overflow:hidden}
.vc .tk::before,.vc .tk::after{content:"";position:absolute;top:50%;width:14px;height:14px;border-radius:50%;background:var(--bg);border:1px solid var(--bd)}.vc .tk::before{left:-8px}.vc .tk::after{right:-8px}
.vc .card{background:#fff;border:1px solid var(--bd);border-radius:16px;padding:18px;max-width:440px;margin:0 auto}
.vc label{display:block;font-size:12px;color:var(--mut);font-weight:600;margin:8px 0 5px}
.vc input{width:100%;background:var(--bg);border:1px solid var(--bd2);border-radius:10px;padding:11px 13px;font:inherit;font-size:14px;color:var(--txt);outline:none}.vc input:focus{border-color:var(--acc)}
.vc .menu{position:absolute;right:0;top:115%;background:#fff;border:1px solid var(--bd);border-radius:11px;padding:6px;min-width:180px;z-index:30;box-shadow:0 14px 34px rgba(20,60,40,.16)}
.vc .menu button{display:block;width:100%;text-align:left;background:none;border:0;color:var(--txt);font:inherit;font-weight:600;font-size:13px;padding:8px 11px;border-radius:8px;cursor:pointer}.vc .menu button:hover{background:var(--bg)}
`;
function Voucher({ id, busy, redeem }: { id: bigint; busy: boolean; redeem: (id: bigint, code: string) => void }) {
  const { data: v } = useReadContract({ address: C, abi: ABI, functionName: "get", args: [id] });
  const [code, setCode] = useState(""); if (!v) return null; const x = v as any;
  return (
    <div className="tk" style={{ opacity: x.redeemed ? .6 : 1 }}>
      <div style={{ fontSize: 11, color: "var(--mut)" }}>{x.label || `Voucher #${id}`}</div>
      <div style={{ fontSize: 24, fontWeight: 800, color: "var(--acc)" }}>${usd(x.value)}</div>
      <div style={{ borderTop: "1px dashed var(--bd)", margin: "10px 0", paddingTop: 8, fontSize: 11, color: "var(--mut)" }}>#{id.toString()} · {cut(x.issuer)}</div>
      {x.redeemed ? <div style={{ fontSize: 12, color: "var(--mut)", fontWeight: 700 }}>● redeemed</div>
        : <div style={{ display: "flex", gap: 6 }}><input value={code} onChange={e => setCode(e.target.value)} placeholder="Code" style={{ padding: "8px 10px", fontSize: 13 }} /><button className="btn pri" style={{ padding: "8px 12px", fontSize: 12 }} disabled={busy || !code} onClick={() => redeem(id, code)}>{busy ? "…" : "Redeem"}</button></div>}
    </div>
  );
}
export default function App() {
  const { address, isConnected } = useAccount(); const net = useChainId();
  const { connectors, connect } = useConnect(); const { disconnect } = useDisconnect();
  const [pop, setPop] = useState(false); const [tab, setTab] = useState<"issue" | "browse">("issue");
  const [form, setForm] = useState({ label: "", value: "", code: "" });
  const tx = useWriteContract(); const rcpt = useWaitForTransactionReceipt({ hash: tx.data, query: { enabled: !!tx.data } });
  const busy = tx.isPending || rcpt.isLoading;
  const total = useReadContract({ address: C, abi: ABI, functionName: "total" });
  useEffect(() => { if (rcpt.isSuccess) { tx.reset(); setForm({ label: "", value: "", code: "" }); total.refetch(); } }, [rcpt.isSuccess]); // eslint-disable-line
  const wrong = isConnected && net !== CHAIN; const n = total.data !== undefined ? Number(total.data) : 0;
  const redeem = (id: bigint, code: string) => tx.writeContract({ address: C, abi: ABI, functionName: "redeem", args: [id, code] });
  return (
    <div className="vc">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <header>
        <div className="logo"><span className="mark">🎫</span>Arc Voucher</div>
        <span className="chip">Prepaid USDC · {n}</span>
        <div style={{ marginLeft: "auto", display: "flex", gap: 10, alignItems: "center" }}>
          {wrong && <button className="btn red" onClick={toArc}>Switch to Arc</button>}
          <div style={{ position: "relative" }}><button className="btn pri" onClick={() => setPop(p => !p)}>{isConnected ? cut(address) : "Connect"}</button>
            {pop && <div className="menu">{isConnected ? <button onClick={() => { disconnect(); setPop(false); }} style={{ color: "#dc2626" }}>Disconnect</button> : connectors.map(c => <button key={c.uid} onClick={() => { connect({ connector: c }); setPop(false); }}>{c.name}</button>)}</div>}</div>
        </div>
      </header>
      <div className="wrap">
        <div style={{ marginBottom: 4 }}><div style={{ fontSize: 24, fontWeight: 800 }}>Prepaid USDC vouchers.</div><div style={{ color: "var(--mut)", fontSize: 14, marginBottom: 14 }}>Issue value-loaded codes — anyone redeems to their wallet with the secret code.</div></div>
        <div className="tabs">{([["issue", "Issue"], ["browse", "Browse"]] as const).map(([t, l]) => <button key={t} className={"tab" + (tab === t ? " on" : "")} onClick={() => setTab(t)}>{l}</button>)}</div>
        {tab === "issue" && <div className="card">
          <label>Voucher label</label><input value={form.label} onChange={e => setForm(f => ({ ...f, label: e.target.value }))} placeholder="e.g. Gift $25" />
          <label>Value (USDC)</label><input value={form.value} onChange={e => setForm(f => ({ ...f, value: e.target.value }))} type="number" placeholder="0.00" style={{ fontSize: 18, fontWeight: 800 }} />
          <label>Secret code (to redeem)</label><input value={form.code} onChange={e => setForm(f => ({ ...f, code: e.target.value }))} placeholder="e.g. SPRING25" />
          <button className="btn pri" style={{ width: "100%", marginTop: 14 }} disabled={!isConnected || busy || !(Number(form.value) > 0) || !form.code} onClick={() => tx.writeContract({ address: C, abi: ABI, functionName: "issue", args: [form.label, keccak256(toBytes(form.code))], value: parseEther(form.value || "0") })}>{busy ? "…" : "Generate voucher 🎫"}</button>
          <div style={{ fontSize: 11, color: "var(--mut)", textAlign: "center", marginTop: 8 }}>Funds attach on issue; share the code to let someone redeem.</div>
        </div>}
        {tab === "browse" && <div className="grid">{n > 0 ? Array.from({ length: n }, (_, i) => BigInt(n - 1 - i)).map(id => <Voucher key={id.toString()} id={id} busy={busy} redeem={redeem} />) : <div style={{ gridColumn: "1/-1", color: "var(--mut)", textAlign: "center", padding: "40px 0" }}>No vouchers yet 🎫</div>}</div>}
        <div style={{ textAlign: "center", color: "#8fc2b8", fontSize: 12, marginTop: 24 }}>Built on <a href="https://arc.network" target="_blank" rel="noopener noreferrer">Arc Network</a></div>
      </div>
    </div>
  );
}
