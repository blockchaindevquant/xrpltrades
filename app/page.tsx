"use client"
import * as xrpl from "xrpl" // xrpl js library 
// @ts-ignore
import * as cryptoCondition from "five-bells-condition"
import { useState, useEffect } from "react"
import { signIn, signOut, useSession } from "next-auth/react" // stay logged in 

var websocket = "wss://s.devnet.rippletest.net:51233/"

var client: xrpl.Client = new xrpl.Client("wss://s.devnet.rippletest.net:51233/")

// house / moderator (non-trading intermediary's) wallet
var programWallet = null as null | xrpl.Wallet
var programAddress = ""

// user's wallet
var myWallet = null as null | xrpl.Wallet
var myAddress = ""

// Sasha's wallet
var sashaWallet = null as null | xrpl.Wallet
var sashaAddress = ""

var escrow_condition_hex = ""
var escrow_fulfillment_hex = ""
var escrow_sequence = 0

export default function Home() {
  const [enteredSeed, changeToSeed] = useState("")  // 
  const { data: activeSession } = useSession() // session status not relevant
  const [enteredAddress, changeToAddress] = useState("")

  function handleAddressChange(event: React.ChangeEvent<HTMLInputElement>) {
    changeToAddress(event.target.value)
  }
  function handleSeedChange(event: React.ChangeEvent<HTMLInputElement>) {
    changeToSeed(event.target.value)
  }

  async function connectLedger() {
    if ((client === null) || !client.isConnected()) {
      client = new xrpl.Client(websocket)
      await client.connect()
    }
    // else do nothing
  }

  async function connectWallet() {
    try {
      if (enteredSeed === "") { // type in your secret
        alert("Enter your seed.")
        return
      }
      myWallet = xrpl.Wallet.fromSeed(enteredSeed)
      myAddress = myWallet.classicAddress
      if ((enteredAddress !== "") && (enteredAddress !== myAddress)) {
        alert("Use the seed-based address.")
      }
      changeToAddress(myAddress)
      await connectLedger()
      let balance = 0;
      try {
        balance = await client!.getXrpBalance(myWallet.classicAddress);
      } catch { // any undefined balance will be set to 0 
        balance = 0;
      } // fund all wallets 
      if (!balance || balance < 300) {
        await fetch("https://faucet.devnet.rippletest.net/accounts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ destination: myWallet.classicAddress })
        });
      }
      alert("Connected: " + myAddress)
    }
    catch (error: any) {
      alert("Wallet connection failed: " + (error?.message || error)) // display the error or its message (if available)
    }
  }

  function disconnectWallet() {
    myAddress = escrow_condition_hex = escrow_fulfillment_hex = ""
    myWallet = null
    escrow_sequence = 0
    changeToAddress("")
    changeToSeed("")
    alert("Wallet disconnected.")
  }

  function routeToExplorer() {
    if (enteredAddress === "") {
      alert("Connect your wallet first.")
      return
    }
    else {
      window.open("https://explorer.xrpl.org/?network=devnet&search=", "_blank")
    }
  }

  async function stake100() {
    try {
      await connectLedger()
      if (myWallet === null) {
        alert("Connect your wallet.")
        return
      }
      let balance = 0;
      try {
        balance = await client!.getXrpBalance(myWallet.classicAddress)
      }
      catch {
        balance = 0
      }
      if (!balance || balance < 300) {
        await fetch("https://faucet.devnet.rippletest.net/accounts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ destination: myWallet.classicAddress })
        });
      }

      const preimage = new Uint8Array(32)
      crypto.getRandomValues(preimage)

      const fulfillment = new cryptoCondition.PreimageSha256()
      fulfillment.setPreimage(Buffer.from(preimage))

      escrow_condition_hex = fulfillment.getConditionBinary().toString("hex").toUpperCase()
      escrow_fulfillment_hex = fulfillment.serializeBinary().toString("hex").toUpperCase()

      const create_escrow: any = {
        Account: myWallet.classicAddress,
        TransactionType: "EscrowCreate",
        Amount: xrpl.xrpToDrops(100),
        Destination: myWallet.classicAddress,
        // specifies that we have to wait at least 30 seconds to finish escrow 
        FinishAfter: Math.floor(Date.now() / 1000) + 30, // specify a time-based FinishAfter
        Condition: escrow_condition_hex
      };

      const createdEscrow = await client.autofill(create_escrow)
      if (createdEscrow.Sequence == null) {
        throw new Error("Sequence missing in created escrow.")
      }

      escrow_sequence = createdEscrow.Sequence; // auto-generated

      const signedTransaction = myWallet.sign(createdEscrow)
      await client.submitAndWait(signedTransaction.tx_blob)

      alert("Staked 100 XRP")
    }
    catch (error: any) {
      alert("Error: " + (error?.message || error))
    }
  }


  async function finishEscrow() {
    try {
      await connectLedger()
      if (myWallet === null) {
        alert("Connect your wallet")
        return
      }
      if ((escrow_condition_hex === "") || (escrow_fulfillment_hex === "") || !escrow_sequence) {
        alert("Stake tokens first")
        return
      }
      const finished_escrow: any = {
        Account: myWallet.classicAddress,
        TransactionType: "EscrowFinish",
        Owner: myWallet.classicAddress,
        OfferSequence: escrow_sequence,
        Condition: escrow_condition_hex,
        Fulfillment: escrow_fulfillment_hex
      }
      const finishedEscrow = await client.autofill(finished_escrow)
      const signedTransaction = myWallet.sign(finishedEscrow)
      await client.submitAndWait(signedTransaction.tx_blob)
      alert("Escrow finished. Funds released.")
    }
    catch (error: any) {
      alert("Error: " + (error?.message || error))
    }
  }

  async function addTrustline() {
    try {
      await connectLedger()
      if (myWallet === null) {
        alert("Connect your wallet")
        return
      }
      if (programWallet === null) {
        alert("Create the Program Wallet first")
        return
      }
      const trustline_created: any = {
        Account: myWallet.classicAddress,
        TransactionType: "TrustSet",
        LimitAmount: {
          currency: "TST",
          issuer: programWallet.classicAddress,
          value: "1000000"
        }
      }
      const addedTrustline = await client.autofill(trustline_created)
      const signedTransaction = myWallet.sign(addedTrustline)
      await client.submitAndWait(signedTransaction.tx_blob)
      alert("Trustline added")
    }
    catch (error: any) {
      alert("Error: " + (error?.message || error))
    }
  }

  async function buyTestTokens() {
    try {
      await connectLedger()
      if (myWallet === null) {
        alert("Connect your wallet")
        return
      }
      if (programWallet === null) {
        alert("Create the Program Wallet first")
        return
      }

      const created_offer: any = {
        Account: myWallet.classicAddress,
        TransactionType: "OfferCreate",
        TakerGets: {
          currency: "TST",
          issuer: programWallet.classicAddress,
          value: "5"
        },
        TakerPays: xrpl.xrpToDrops(20),
        Flags: 0x00020000
      }
      const createdOffer = await client.autofill(created_offer)
      const signedTransaction = myWallet.sign(createdOffer)
      await client.submitAndWait(signedTransaction.tx_blob)
      alert("Bought 5 TST with 20 XRP") // we gave the Program Wallet 20 XRP in exchange for 5 TST
    }
    catch (error: any) {
      alert("Error: " + (error?.message || error))
    }
  }

  async function makeHouse() {
    try {
      await connectLedger()
      const fundedWallet = await client.fundWallet()
      programWallet = fundedWallet.wallet
      programAddress = programWallet.classicAddress
      alert("Program wallet:\n" + programAddress)
    }
    catch (error: any) {
      alert("Error: " + (error?.message || error))
    }
  }

  async function makeTraderSasha() {
    try {
      await connectLedger()
      const fundedWallet = await client.fundWallet()
      sashaWallet = fundedWallet.wallet
      sashaAddress = sashaWallet.classicAddress
      alert("Sasha:\n" + sashaAddress)
    }
    catch (error: any) {
      alert("Error: " + (error?.message || error))
    }
  }

  async function trustAll() {
    try {
      await connectLedger()
      if (myWallet === null) {
        alert("Connect your wallet")
        return
      }
      if (sashaWallet === null) {
        alert("Create the sample trader first")
        return
      }
      if (programWallet === null) {
        alert("Create Program Wallet first")
        return
      }

      for (const wallet of [myWallet, sashaWallet]) {
        const trustlineTransaction: any = {
          TransactionType: "TrustSet",
          Account: wallet.classicAddress,
          LimitAmount: {
            currency: "TST",
            issuer: programWallet.classicAddress,
            value: "1000000"
          }
        }
        const filledTrustlineTransaction = await client.autofill(trustlineTransaction)
        const signedTransaction = wallet.sign(filledTrustlineTransaction)
        await client.submitAndWait(signedTransaction.tx_blob)
      }
      alert("Trustlines set for you and Sasha")
    }
    catch (error: any) {
      alert("Error: " + (error?.message || error))
    }
  }

  async function demoUser() {
    try {
      await connectLedger()
      if (programWallet === null) {
        alert("Create the Program Wallet first")
        return
      }
      if (myWallet === null) {
        alert("Connect your wallet first")
        return
      }
      // house will ask for 50 XRP for 5 TST
      const houseAsk: any = {
        Account: programWallet.classicAddress,
        TransactionType: "OfferCreate",
        TakerGets: {
          currency: "TST",
          issuer: programWallet.classicAddress,
          value: "5"
        },
        TakerPays: xrpl.xrpToDrops(50)
      }
      const filledHouseAsk = await client.autofill(houseAsk)
      const signedHouseAsk = programWallet.sign(filledHouseAsk)
      await client.submitAndWait(signedHouseAsk.tx_blob)

      // I will buy 5 TST from the house
      const myBid: any = {
        Account: myWallet.classicAddress,
        TransactionType: "OfferCreate",
        TakerGets: {
          currency: "TST",
          issuer: programWallet.classicAddress,
          value: "5"
        },
        TakerPays: xrpl.xrpToDrops(90),
        Flags: 0x00020000
      }
      const filledTentativeBid = await client.autofill(myBid)
      const signedTentativeBid = myWallet.sign(filledTentativeBid)
      await client.submitAndWait(signedTentativeBid.tx_blob)

      // there is an ask for 5 TST at 60 XRP
      const programBid: any = {
        Account: programWallet.classicAddress,
        TransactionType: "OfferCreate",
        TakerGets: xrpl.xrpToDrops(60),
        TakerPays: { currency: "TST", issuer: programWallet.classicAddress, value: "5" }
      }
      const filledProgramBid = await client.autofill(programBid)
      const signedProgramBid = programWallet.sign(filledProgramBid)
      await client.submitAndWait(signedProgramBid.tx_blob)

      // I can thus sell the 5 TST and gain a 20% profit
      const myAsk: any = {
        Account: myWallet.classicAddress,
        TransactionType: "OfferCreate",
        TakerGets: xrpl.xrpToDrops(60),
        TakerPays: {
          currency: "TST",
          issuer: programWallet.classicAddress,
          value: "5"
        },
        Flags: 0x00020000
      }
      const myAskFilled = await client.autofill(myAsk)
      const myAskSigned = myWallet.sign(myAskFilled)
      await client!.submitAndWait(myAskSigned.tx_blob)

      alert("You traded (≈20% PnL).")
    }
    catch (error: any) {
      alert("Error: " + (error?.message || error))
    }
  }

  async function demoSasha() { // Sasha's PnL is 10%
    try {
      await connectLedger()
      if (programWallet === null) {
        alert("Create the Program Wallet first")
        return
      }
      if (sashaWallet === null) {
        alert("Connect your wallet first")
        return
      }

      // house will asks for 60 XRP for 5 TST
      const houseAsk: any = {
        Account: programWallet.classicAddress,
        TransactionType: "OfferCreate",
        TakerGets: {
          currency: "TST",
          issuer: programWallet.classicAddress,
          value: "5"
        },
        TakerPays: xrpl.xrpToDrops(60)
      }
      const filledHouseAsk = await client.autofill(houseAsk)
      const signedHouseAsk = programWallet.sign(filledHouseAsk)
      await client.submitAndWait(signedHouseAsk.tx_blob)

      // Sasha will buy 5 TST from the house
      const sashaBid: any = {
        Account: sashaWallet.classicAddress,
        TransactionType: "OfferCreate",
        TakerGets: {
          currency: "TST",
          issuer: programWallet.classicAddress,
          value: "5"
        },
        TakerPays: xrpl.xrpToDrops(60),
        Flags: 0x00020000
      }
      const filledTentativeBid = await client.autofill(sashaBid)
      const signedTentativeBid = sashaWallet.sign(filledTentativeBid)
      await client.submitAndWait(signedTentativeBid.tx_blob)

      // there is an ask for 5 TST at 66 XRP
      const programBid: any = {
        Account: programWallet.classicAddress,
        TransactionType: "OfferCreate",
        TakerGets: xrpl.xrpToDrops(66),
        TakerPays: { currency: "TST", issuer: programWallet.classicAddress, value: "5" }
      }
      const filledProgramBid = await client.autofill(programBid)
      const signedProgramBid = programWallet.sign(filledProgramBid)
      await client.submitAndWait(signedProgramBid.tx_blob)

      // Sasha can thus sell the 5 TST and gain a 10% profit
      const sashaAsk: any = {
        Account: sashaWallet.classicAddress,
        TransactionType: "OfferCreate",
        TakerGets: xrpl.xrpToDrops(66),
        TakerPays: {
          currency: "TST",
          issuer: programWallet.classicAddress,
          value: "5"
        },
        Flags: 0x00020000
      }

      const myAskFilled = await client.autofill(sashaAsk)
      const myAskSigned = sashaWallet.sign(myAskFilled)
      await client.submitAndWait(myAskSigned.tx_blob)

      alert("Sasha traded (≈10% PnL).")
    }
    catch (error: any) {
      alert("Error: " + (error?.message || error))
    }
  }


  async function batchPayout() {
    try {
      await connectLedger()
      if (programWallet === null) {
        alert("Create the Program Wallet first")
        return
      }
      if (myWallet === null) {
        alert("Connect your wallet first")
        return
      }
      if (sashaWallet === null) {
        alert("Create the sample trader first")
        return
      }

      const accountData = await client.request(
        {
          command: "account_info",
          account: programWallet.classicAddress
        }
      )
      const currSequence: number = accountData.result.account_data.Sequence

      const batch: any = {
        Account: programWallet.classicAddress,
        TransactionType: "Batch",
        Flags: 0x00010000,
        RawTransactions: [
          {
            RawTransaction: {

              Account: programWallet.classicAddress,
              TransactionType: "Payment",
              Flags: 0x40000000,
              Destination: myWallet.classicAddress,
              Amount: xrpl.xrpToDrops(4),
              Sequence: currSequence + 1,
              Fee: "0",
              SigningPubKey: ""
            }
          },
          {
            RawTransaction: {
              Account: programWallet.classicAddress,
              TransactionType: "Payment",
              Flags: 0x40000000,
              Destination: sashaWallet.classicAddress,
              Amount: xrpl.xrpToDrops(1),
              Sequence: currSequence + 2,
              Fee: "0",
              SigningPubKey: ""
            }
          }
        ]
      }

      const filledBatch = await client.autofill(batch)
      const signedBatch = programWallet.sign(filledBatch)
      await client.submitAndWait(signedBatch.tx_blob)
      alert("Sent 4 XRP to you and 1 XRP to Sasha") // complete the batch transaction
    }
    catch {
      try {
        const ireceive: any = {
          Account: programWallet!.classicAddress,
          TransactionType: "Payment",
          Destination: myWallet!.classicAddress,
          Amount: xrpl.xrpToDrops(4)
        }
        const filledPayment = await client.autofill(ireceive)
        const signedPayment = programWallet!.sign(filledPayment)
        await client!.submitAndWait(signedPayment.tx_blob)

        const sashareceives: any = {
          Account: programWallet!.classicAddress,
          TransactionType: "Payment",
          Destination: sashaWallet!.classicAddress,
          Amount: xrpl.xrpToDrops(1)
        }
        const filledSashaReward = await client.autofill(sashareceives)
        const signedSashaReward = programWallet!.sign(filledSashaReward)
        await client!.submitAndWait(signedSashaReward.tx_blob)

        alert("Back-up payments sent")
      }
      catch (error: any) {
        alert("Error: " + (error?.message || error))
      }
    }
  }

  let userName = null
  if (activeSession && activeSession.user) userName = activeSession.user.name

  return (
    <main>
      {!activeSession ? (
        <>
          <h1>XRPL Demo</h1>
          <button onClick={() => signIn("discord")}>Login with Discord</button>
        </>
      ) : (
        <>
          <p>Good afternoon, {userName}!</p>
          <button onClick={() => signOut()}>Logout</button>

          <h3>(Devnet) Wallet</h3>
          <div className="flex gap-2 items-center flex-wrap">
            <input value={enteredAddress} onChange={handleAddressChange} placeholder="Wallet Address (Devnet)" className="px-3 py-2 rounded bg-white text-black border w-80" />
            <input value={enteredSeed} onChange={handleSeedChange} placeholder="Seed" type="password" className="px-3 py-2 rounded bg-white text-black border w-80" />
            <button onClick={connectWallet}>Connect Your Wallet</button>
            <button onClick={disconnectWallet}>Disconnect Your Wallet</button>
            <button onClick={routeToExplorer}>Real-Time Changes</button>
          </div>

          <h3>Stake and Escrow (Devnet)</h3>
          <button onClick={stake100}>Stake 100 XRP</button>
          <button onClick={finishEscrow}>Finish Escrow</button>

          <h3>DEX (Token Trade)</h3>
          <button onClick={addTrustline}>Add A Trustline</button>
          <button onClick={buyTestTokens}>Buy Test Tokens (for XRP)</button>

          <h3>Batch Payouts</h3>
          <button onClick={batchPayout}>Batch Rewards</button>

          <h3>Market Demo (Devnet's DEX)</h3>
          <button onClick={makeHouse}>Program Wallet</button>
          <button onClick={makeTraderSasha}>Create Sample Trader (Sasha)</button>
          <button onClick={trustAll}>Trustlines for All</button>
          <button onClick={demoUser}>Your Trade (≈20% PnL)</button>
          <button onClick={demoSasha}>Sasha’s Trade (≈10% PnL)</button>
        </>
      )}
    </main>
  )
}

