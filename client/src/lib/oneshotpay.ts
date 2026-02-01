import Postmate, { ParentAPI } from "postmate";

export type EVMAccountAddress = string;
export type BigNumberString = string;
export type UnixTimestamp = number;

export enum ELocale {
  English = "en",
  Spanish = "es",
  Turkish = "tr",
}

export interface ISignedERC3009TransferWithAuthorization {
  from: EVMAccountAddress;
  to: EVMAccountAddress;
  value: BigNumberString;
  validAfter: UnixTimestamp;
  validBefore: UnixTimestamp;
  nonce: string;
  signature: string;
}

export interface IAuthenticationResult {
  isAuthenticated: boolean;
  accountAddress?: EVMAccountAddress;
  username?: string;
}

interface IRPCWrapperReturn {
  callbackNonce: number;
  success: boolean;
  result?: any;
  error?: string;
}

const RPC_CALLBACK_EVENT = "rpcCallback";

export class OneShotPayClient {
  private child: ParentAPI | null = null;
  private rpcNonce = 0;
  private rpcCallbacks = new Map<number, (result: IRPCWrapperReturn) => void>();
  private containerElement: HTMLElement | null = null;
  private isVisible = false;

  public isInitialized(): boolean {
    return this.child !== null;
  }

  public async initialize(
    elementId: string,
    classListArray: string[] = [],
    locale: ELocale = ELocale.English
  ): Promise<void> {
    const container = document.getElementById(elementId);
    if (!container) {
      throw new Error(`Element with ID "${elementId}" not found`);
    }

    const iframeUrl = `https://1shotpay.com/${locale}/wallet`;
    
    const existingIframe = container.querySelector("iframe");
    if (existingIframe) {
      existingIframe.remove();
    }

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node instanceof HTMLIFrameElement) {
            node.setAttribute("allow", "publickey-credentials-get; publickey-credentials-create");
            console.log("Added WebAuthn permissions to iframe via MutationObserver");
          }
        }
      }
    });
    observer.observe(container, { childList: true });

    const handshake = new Postmate({
      container,
      url: iframeUrl,
      name: "wallet-iframe",
      classListArray,
    });

    this.child = await handshake;
    this.containerElement = container;
    
    observer.disconnect();

    if (this.child.frame instanceof HTMLIFrameElement) {
      this.child.frame.setAttribute("allow", "publickey-credentials-get; publickey-credentials-create");
      console.log("Verified WebAuthn permissions on iframe:", this.child.frame.getAttribute("allow"));
    }

    console.log("Handshake with 1ShotPay iframe complete.");

    this.child.on(RPC_CALLBACK_EVENT, (data: string) => {
      try {
        const rawResult: IRPCWrapperReturn = JSON.parse(data);
        let parsedResult = rawResult.result;
        if (typeof parsedResult === "string") {
          try {
            parsedResult = JSON.parse(parsedResult);
          } catch {
          }
        }
        const result: IRPCWrapperReturn = {
          ...rawResult,
          result: parsedResult,
        };
        const callback = this.rpcCallbacks.get(result.callbackNonce);
        if (callback) {
          this.rpcCallbacks.delete(result.callbackNonce);
          callback(result);
        }
      } catch (e) {
        console.warn("Failed to parse RPC callback:", e);
      }
    });

    this.child.on("closeFrame", () => {
      this.hide();
    });

    this.child.on("registrationRequired", (url: string) => {
      this.hide();
      if (url) {
        window.open(url, "_blank", "noopener,noreferrer");
      }
    });
  }

  private rpcCall<T>(
    eventName: string,
    params: object,
    requireInteraction = false
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      if (!this.child) {
        console.error("[rpcCall] Client not initialized");
        reject(new Error("Client not initialized"));
        return;
      }

      const callbackNonce = ++this.rpcNonce;
      console.log(`[rpcCall] Event: ${eventName}, nonce: ${callbackNonce}, requireInteraction: ${requireInteraction}`);
      console.log(`[rpcCall] Params:`, params);

      this.rpcCallbacks.set(callbackNonce, (result) => {
        console.log(`[rpcCall] Callback received for nonce ${callbackNonce}:`, result);
        if (result.success) {
          resolve(result.result as T);
        } else {
          console.error(`[rpcCall] RPC error:`, result.error);
          reject(new Error(result.error || "RPC call failed"));
        }
      });

      if (requireInteraction) {
        console.log("[rpcCall] Showing wallet for interaction...");
        this.show();
      }

      const rpcPayload = JSON.stringify({
        eventName,
        callbackNonce,
        params,
      });
      console.log("[rpcCall] Sending to iframe:", rpcPayload);
      this.child.call(eventName, rpcPayload);

      setTimeout(() => {
        if (this.rpcCallbacks.has(callbackNonce)) {
          console.error(`[rpcCall] Timeout for nonce ${callbackNonce}`);
          this.rpcCallbacks.delete(callbackNonce);
          reject(new Error("RPC call timeout"));
        }
      }, 120000);
    });
  }

  public async getStatus(): Promise<IAuthenticationResult> {
    return this.rpcCall<IAuthenticationResult>("getStatus", {});
  }

  public async signIn(username: string): Promise<IAuthenticationResult> {
    return this.rpcCall<IAuthenticationResult>("signIn", { username });
  }

  public async signOut(): Promise<void> {
    return this.rpcCall<void>("signOut", {});
  }

  public async getAccountAddress(): Promise<EVMAccountAddress> {
    const result = await this.rpcCall<{ accountAddress: EVMAccountAddress }>(
      "getAccountAddress",
      {}
    );
    return result.accountAddress;
  }

  public async getERC3009Signature(
    recipient: string,
    destinationAddress: EVMAccountAddress,
    amount: BigNumberString,
    validUntil: UnixTimestamp,
    validAfter: UnixTimestamp
  ): Promise<ISignedERC3009TransferWithAuthorization> {
    return this.rpcCall<ISignedERC3009TransferWithAuthorization>(
      "getERC3009Signature",
      {
        recipient,
        destinationAddress,
        amount,
        validUntil,
        validAfter,
      },
      true
    );
  }

  public async x402Fetch(
    input: RequestInfo | URL,
    init?: RequestInit
  ): Promise<Response> {
    console.log("[x402Fetch] Starting fetch to:", input);
    const response = await fetch(input, init);

    console.log("[x402Fetch] Response status:", response.status);
    if (response.status !== 402) {
      return response;
    }

    const requirements = await response.json();
    console.log("[x402Fetch] Payment requirements:", requirements);
    
    if (!requirements.accepts || requirements.accepts.length === 0) {
      throw new Error("No payment options available");
    }

    const accept = requirements.accepts[0];
    console.log("[x402Fetch] Payment accept:", accept);
    
    if (accept.scheme !== "exact" || accept.network !== "base") {
      throw new Error(`Unsupported payment scheme: ${accept.scheme}/${accept.network}`);
    }

    const now = Math.floor(Date.now() / 1000);
    const validAfter = now as UnixTimestamp;
    const validUntil = (now + (accept.maxTimeoutSeconds || 300)) as UnixTimestamp;

    console.log("[x402Fetch] Requesting ERC3009 signature...");
    console.log("[x402Fetch] Params:", {
      description: accept.description || "Payment",
      payTo: accept.payTo,
      amount: accept.maxAmountRequired,
      validUntil,
      validAfter,
    });

    const signature = await this.getERC3009Signature(
      accept.description || "Payment",
      accept.payTo as EVMAccountAddress,
      accept.maxAmountRequired as BigNumberString,
      validUntil,
      validAfter
    );
    console.log("[x402Fetch] Got signature:", signature);

    const paymentPayload = {
      x402Version: 1,
      scheme: "exact",
      network: "base",
      payload: {
        authorization: {
          from: signature.from,
          to: signature.to,
          value: signature.value,
          validAfter: signature.validAfter.toString(),
          validBefore: signature.validBefore.toString(),
          nonce: signature.nonce,
        },
        token: accept.asset,
        chainId: 8453,
      },
      signature: signature.signature,
    };

    const paymentHeader = btoa(JSON.stringify(paymentPayload));

    const retryInit: RequestInit = {
      ...init,
      headers: {
        ...((init?.headers as Record<string, string>) || {}),
        "X-Payment": paymentHeader,
        "Payment-Signature": paymentHeader,
      },
    };

    return fetch(input, retryInit);
  }

  public show(): void {
    if (!this.containerElement || !this.child?.frame) return;

    const container = this.containerElement;
    const frame = this.child.frame;

    container.style.position = "fixed";
    container.style.top = "0";
    container.style.left = "0";
    container.style.width = "100vw";
    container.style.height = "100vh";
    container.style.zIndex = "9999";
    container.style.display = "flex";
    container.style.justifyContent = "center";
    container.style.alignItems = "center";
    container.style.backgroundColor = "rgba(0, 0, 0, 0.5)";
    container.classList.remove("hidden");

    if (frame instanceof HTMLIFrameElement) {
      frame.style.width = "400px";
      frame.style.height = "600px";
      frame.style.maxWidth = "95vw";
      frame.style.maxHeight = "90vh";
      frame.style.border = "none";
      frame.style.borderRadius = "16px";
      frame.style.boxShadow = "0 25px 50px -12px rgba(0, 0, 0, 0.25)";
    }

    this.isVisible = true;
  }

  public hide(): void {
    if (!this.containerElement) return;

    this.containerElement.style.display = "none";
    this.containerElement.classList.add("hidden");
    this.isVisible = false;
  }

  public getVisible(): boolean {
    return this.isVisible;
  }
}

let clientInstance: OneShotPayClient | null = null;

export async function getOneShotPayClient(
  elementId = "oneshotpay-wallet"
): Promise<OneShotPayClient> {
  if (clientInstance && clientInstance.isInitialized()) {
    return clientInstance;
  }

  let container = document.getElementById(elementId);
  if (!container) {
    container = document.createElement("div");
    container.id = elementId;
    container.className = "hidden";
    document.body.appendChild(container);
  }

  clientInstance = new OneShotPayClient();
  await clientInstance.initialize(elementId, ["oneshotpay-iframe"], ELocale.English);
  
  return clientInstance;
}
