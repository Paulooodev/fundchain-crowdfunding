# FundChain

A decentralized crowdfunding platform where funds are released in stages
against verified proof, instead of in one lump sum.

**[Live Demo](https://fundchain-crowdfunding.vercel.app)** ·
**[Contract on Etherscan](https://sepolia.etherscan.io/address/0x4DC34851EA984717653C8d169008A8f2a61ee85f)**

> Runs on the Ethereum Sepolia testnet. No real funds are involved.
> You'll need a browser wallet (Rabby or MetaMask) and free
> [Sepolia ETH](https://cloud.google.com/application/web3/faucet/ethereum/sepolia)
> to interact with it.

---

## The problem

On platforms like Kickstarter, once a campaign hits its target the full amount
goes to the creator at once. From that point backers have no visibility into how
the money is spent and no way to hold anyone accountable.

## How FundChain works

1. A creator launches a campaign with a target, a deadline and a list of milestones.
2. Donations are held **in escrow by the smart contract**, not by the creator.
3. After the campaign succeeds, the creator uploads proof of each completed
   milestone to IPFS and submits the content hash on-chain.
4. Donors review the proof and vote. **Voting weight is proportional to the
   amount each person donated.**
5. If the milestone is approved within the 2-day voting window, that milestone's
   funds are released. If not, the creator must submit fresh proof and a new
   voting round begins.
6. If a campaign fails to meet its target, donors can claim a full refund.

No admin, no oracle, no trusted third party.

## Tech stack

| Layer | Technology |
|---|---|
| Smart contract | Solidity 0.8.18, Hardhat |
| Network | Ethereum Sepolia |
| Frontend | Next.js (App Router), Tailwind CSS, shadcn/ui |
| Blockchain bridge | ethers.js v5 |
| Proof storage | IPFS via Pinata |
| Hosting | Vercel |

## Security

Static analysis with [Slither](https://github.com/crytic/slither) returned
**no high or medium severity findings**. The contract uses a reentrancy guard,
the checks-effects-interactions pattern, and O(1) mapping lookups for
contribution and vote tracking.

Two logic-level vulnerabilities were found during testing and fixed:

- **Locked funds.** A rejected milestone could never receive new proof, trapping
  escrowed ETH permanently. Fixed with a proof resubmission flow backed by a
  per-milestone voting round counter.
- **Governance capture.** A campaign owner could fund their own campaign and
  approve their own milestones using the voting weight that gave them. Owners
  are now blocked from donating to or voting on their own campaigns.

## Measured gas costs (Sepolia)

| Function | Gas used |
|---|---|
| Create campaign | 565,941 |
| Submit proof | 104,707 |
| Vote on milestone | 95,885 |
| Withdraw milestone | 72,563 |
| Request refund | 50,703 |
| Donate | 45,260 |

Campaign creation is the only expensive operation, since it writes every
milestone in one transaction. The actions donors perform most often stay cheap.

## Known limitations

- IPFS proof is tamper-evident, but it can't prove the *contents* are truthful.
  A dispute layer such as Kleros would address this.
- An owner could still use a second wallet to gain voting weight. Quadratic
  voting or proof-of-personhood would mitigate it.
- Proof links rely on a single Pinata gateway.

## Running locally

```bash
git clone https://github.com/Paulooodev/fundchain-crowdfunding
cd fundchain
npm install