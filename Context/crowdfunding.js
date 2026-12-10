"use client";
import React, { useEffect, useState } from 'react';
// import Web3Modal from "web3modal";
import { ethers } from 'ethers';
// Internal Import
import { CrowdFundingABI, CrowdFundingAddress } from './constant';
// Toaster Import 
import { toast } from 'sonner';
// import { format } from 'prettier';

// --- Fetch smart contract ---
// Need to ask why there's no Curly braces
const fetchContract = (signerOrProvider) => 
    new ethers.Contract(CrowdFundingAddress, CrowdFundingABI, signerOrProvider);

export const CrowdFundingContext = React.createContext();

export const CrowdFundingProvider = ({ children }) => {
    const titleData = "Crowdfunding Contract"
    const [currentAccount, setCurrentAccount] = useState("");

    // --- WALLET ---
    const checkIfWalletIsConnected = async () => {
        try {
            // ---- Silent Check
            //  (Stop the operation if the user does not have any of the wallet listed below) ----
            if(!window.ethereum) return
            
            const accounts = await window.ethereum.request({
                // --- This method interacts with metamask and checks 
                // if the user has previously authorized for the website 
                // to see their address
                // A list or an array of an address is returned ---
                method:"eth_accounts"
                // return console.log("Please install metamask or Rabby");

            });

            // --- After metamask then confirms if the address is in the list
            // If yes it grabs the first address in the list and stores it in the React State using the setCurrentAccount variable
            if(accounts.length){
                setCurrentAccount(accounts[0]);
            }
            // This block executes if the steps above fail/Do not meet the condition
        } catch(error){
            console.log("checkIfWalletIsConnected error:", error);
        }
    } 

    const connectWallet = async () => {
        try {
            if(!window.ethereum) {
                toast.error("MetaMask/Rabby not found", {
                    description: "Please install MetaMask/Rabby or any other wallet provider to continue."
                });
                return;
            }

            const accounts = await window.ethereum.request({
                method:"eth_requestAccounts"
            });
            setCurrentAccount(accounts[0]);
            toast.success("Wallet connected", {
                description: `${accounts[0].slice(0,6)}...${accounts[0].slice(-4)}`
            })
        } catch (err) {
            toast.error("Connection rejected", {
                description: "You cancelled the wallet connection."
            })
        }
    };

    const disconnectWallet = () => {
        setCurrentAccount("");
        toast.success("Wallet disconnected");
    };

     useEffect(() => {
        checkIfWalletIsConnected();
        // Listen for account changes in MetaMask
        if(window.ethereum) {
            window.ethereum.on("accountsChanged", (accounts) => {
                if(accounts.length){
                setCurrentAccount(accounts[0]);
                toast.success("Account switched", {
                        description: `${accounts[0].slice(0, 6)}...${accounts[0].slice(-4)}`
                    });
            } else {
                setCurrentAccount("");
                toast.success("Wallet disconnected");
            } 
            })
        }
    }, []);


     // ---- HELPER FUNCTIONS(signer for write functions)
     const getSignerContract = async () => {
       if (!window.ethereum) throw new Error("MetaMask not found");
        // Allows the code to read data from the blockchain
        const provider = new ethers.providers.Web3Provider(window.ethereum);
        // Allowing users to make changes onchain
        // Allows user to be able to initiate transactions
        const signer = provider.getSigner();

        return fetchContract(signer);
     };

    //---- HELPER FUNCTIONS (Turns wallet/contract errors into a short, readable message)
    const getErrorMessage = (err) => {
        if(err?.code === "ACTION_REJECTED" || err?.code === 4001){
            return "You rejected the transaction in your wallet"
        }
        const raw = 
            err?.reason || 
            err?.error?.data?.message || 
            err?.error?.message || 
            err?.data?.message || 
            err?.message || 
            "Something went wrong";
            // "execution reverted: Already voted" -> "Already voted"
            return raw.replace(/^.*execution reverted:?\s*/i, "").slice(0, 160)
    }

    //---- HELPER FUNCTIONS (Runs any write transaction with one toast from start to finish)
    const runTx = async ({ loading, success, successDescription, action }) => {
        const toastId = toast.loading(loading, {
           description: "Please confirm the transaction in your wallet.", 
        });
        try {
            const contract = await getSignerContract();
            const tx = await action(contract);
            
            toast.loading(loading, {
                id: toastId,
                description: "Waiting for confirmation on Sepolia..."
            })
            await tx.wait();
            
            toast.success(success, { id: toastId, description: successDescription })
            return tx
        } catch(err) {
            // Same id, so the spinner gets replaced instead of staying on screen
            toast.error("Transaction failed", {
                id: toastId,
                description: getErrorMessage(err)
            });
            throw err;
        }
    }

    // ---- HELPER FUNCTIONS(provider for write functions)
    const getReadContract = () => {
        const rpcUrl = process.env.NEXT_PUBLIC_RPC_URL;
        let host = "MISSING"
        try { host = new URL(rpcUrl).host; }
        catch (e) {}
        console.log("RPC host in this build:", host)
        const provider = new ethers.providers.JsonRpcProvider(rpcUrl);
        return fetchContract(provider)
    }
    // ---- CAMPAIGN FUNCTIONS
    const createCampaign = ({title, description, target, deadline, milestoneDescriptions, milestoneAmounts }) => 
      runTx({
        loading: "Creating campaign...",
        success: "Campaign created!",
        successDescription: `"${title}" is now live on the blockchain.`,
        action: (contract) => 
            contract.createCampaign(
                title,
                description,
                ethers.utils.parseEther(target.toString()),
                Math.floor(new Date(deadline).getTime() / 1000),
                milestoneDescriptions,
                milestoneAmounts.map((a) => ethers.utils.parseEther(a.toString()))
            )
      })

    // One shared formatter so the list and the detail page always match
    const formatCampaign = (c, id) => ({
        id: Number(id),
        owner: c.owner,
        title: c.title,
        description: c.description,
        target: ethers.utils.formatEther(c.target),
        deadline: new Date(Number(c.deadline) * 1000).toLocaleDateString(),
        deadlineRaw: Number(c.deadline),
        amountCollected: ethers.utils.formatEther(c.amountCollected),
        status: Number(c.status),
        nextMilestoneToPay: Number(c.nextMilestoneToPay),
    });

    // This fetches all the campaigns created
    // Allows easy fetching of campaigns to display on the Next.JS frontend
    const getCampaigns = async () => {
        try {  
          const contract = getReadContract();
          const total = Number(await contract.numberOfCampaigns());
          // Fetch all campaigns in parallel instead of one by one
           const raw = await Promise.all(
            Array.from({ length: total }, (_, i) => contract.campaigns(i))
        ); 
          return raw.map((c, i) => formatCampaign(c, i));
        } catch(err) {
            console.log("Error fetching campaigns:", err)
            return [];
        }
    }; 

    // const getCampaignById = async (id) => {
    // const contract = getReadContract();
    // const c = await contract.campaigns(id);   // no try/catch: let the page see the error
    // return formatCampaign(c, id);
};

    const getCampaignById = async (id) => {
            const contract = getReadContract();
            const c = await contract.campaigns(id);
            return formatCampaign(c, id);

            // console.log("getCampaignById error:", error);
            // return null

    };

    const getPlatformStats = async () => {
        const campaigns = await getCampaigns();
        const totalRaised = campaigns.reduce(
            (sum, c) => sum + parseFloat(c.amountCollected), 0
        );
        return {
            totalCampaigns: campaigns.length,
            totalRaised: totalRaised.toFixed(4),
        };
    }

    const donateToCampaign = async (id, amount) => 
        runTx({
            loading: "Processing donation...",
            success: "Donation successful!",
            successDescription: `${amount} ETH is now held in the campaign escrow`,
            action: (contract) => 
                    contract.donateToCampaign(id, {
                        value: ethers.utils.parseEther(amount.toString()),
                    })
        })


    const finalizeCampaign = (id) => 
        runTx({
            loading: "Finalizing campaign...",
            success: "Campaign finalized!",
            successDescription: "The campaign outcome has been recorded on-chain.",
            action: (contract) => contract.finalizeCampaign(id),
        });
    ; 

    const cancelCampaign = (id) => 
           runTx({
              loading: "Cancelling campaign...",
              success: "Campaign cancelled",
              successDescription: "The campaign has been cancelled successfully.",
              action: (contract) => contract.cancelCampaign(id),
         });
     

    // ---- MILESTONE FUNCTIONS
    const getMilestoneDetails = async (campaignId, milestoneId) => {
        try {
            const contract = getReadContract();
            const m = await contract.getMilestone(campaignId, milestoneId);
            return {
                description: m[0],
                amount: ethers.utils.formatEther(m[1].toString()),
                proofHash: m[2],
                proofSubmitted: m[3],
                approved: m[4],
                paid: m[5],
                votesFor: ethers.utils.formatEther(m[6].toString()),
                votesAgainst: ethers.utils.formatEther(m[7].toString()),
                votingDeadline: Number(m[8]),
            };
        } catch (error) {
            if (error.code === "CALL_EXCEPTION" || error.message.includes("Panic")) {
            return null;
        }
        console.error(`getMilestoneDetails error:`, error);
        return null;
        }
    };

    const submitMilestoneProof = (campaignId, milestoneId, ipfsHash) => 
        runTx({
            loading: "Submitting proof...",
            success: "Proof submitted!",
            successDescription: "A 2-day voting window is now open for donors.",
            action: (contract) => contract.submitMilestoneProof(campaignId, milestoneId, ipfsHash),
        });
     

    const resubmitMilestoneProof = (campaignId, milestoneId, ipfsHash) => 
        runTx({
                loading: "Resubmitting proof...",
                success: "Proof resubmitted!",
                successDescription: "A fresh 2-day voting round is now open.",
                action: (contract) => contract.resubmitMilestoneProof(campaignId, milestoneId, ipfsHash),
            });
    
    const voteOnMilestone = (campaignId, milestoneId, support) => 
        runTx({
            loading: support ? "Casting approval vote..." : "Casting rejection vote...",
            success: "Vote recorded",
            successDescription: "Your contribution weight has been counted.",
            action: (contract) => contract.voteOnMilestone(campaignId, milestoneId, support),
        }) 

    const withdrawMilestone = (campaignId, milestoneId) => 
        runTx({
            loading: "Processing withdrawal...",
            success: "Withdrawal successful!",
            successDescription: "Milestone funds have been sent to your wallet.",
            action: (contract) => contract.withdrawMilestone(campaignId, milestoneId),
        }); 

    const requestRefund = (campaignId) => 
         runTx({
            loading: "Processing refund...",
            success: "Refund successful!",
            successDescription: "Your contribution has been returned to your wallet.",
            action: (contract) => contract.requestRefund(campaignId),
        });
    

    // --- EXPOSE APP
    return (
        <CrowdFundingContext.Provider
            value={{
                currentAccount,
                connectWallet,
                disconnectWallet,
                createCampaign,
                getCampaigns,
                formatCampaign,
                getCampaignById,
                getPlatformStats,
                getMilestoneDetails,
                donateToCampaign,
                finalizeCampaign,
                cancelCampaign,
                submitMilestoneProof,
                resubmitMilestoneProof,
                voteOnMilestone,
                withdrawMilestone,
                requestRefund
            }}
        >
            {children}
        </CrowdFundingContext.Provider>
    );
     
};
