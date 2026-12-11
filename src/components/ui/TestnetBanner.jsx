"use client";
import { useEffect, useState } from "react";
import { Icon } from "@iconify/react";

const TestnetBanner = () => {
    const [hidden, setHidden] = useState(true);

    useEffect(() => {
        setHidden(sessionStorage.getItem("fc_banner") === "hidden");
    }, []);

    const dismiss = () => {
        sessionStorage.setItem("fc_banner", "hidden");
        setHidden(true);
    };

    if (hidden) return null;

    return (
        <div className="fixed bottom-4 left-4 z-40 max-w-xs rounded-xl border border-chart-5/30 bg-card/95 backdrop-blur-sm p-4 shadow-lg">
            <button
                onClick={dismiss}
                className="absolute right-2 top-2 text-muted-foreground hover:text-foreground"
                aria-label="Dismiss"
            >
                <Icon icon="solar:close-circle-bold" className="size-4" />
            </button>

            <div className="flex items-center gap-2 mb-1.5">
                <Icon icon="solar:info-circle-bold" className="size-4 text-chart-5 shrink-0" />
                <p className="text-sm font-semibold text-foreground">Sepolia Testnet</p>
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed">
                This demo runs on Ethereum&apos;s test network. No real funds are involved.
                Grab free test ETH to try it out.
            </p>

            <a
                href="https://cloud.google.com/application/web3/faucet/ethereum/sepolia"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
            >
                <Icon icon="solar:wallet-money-bold" className="size-3.5" />
                Get free Sepolia ETH
            </a>
        </div>
    );
};

export default TestnetBanner;