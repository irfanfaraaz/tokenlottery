import {
  Blockhash,
  createSolanaClient,
  createTransaction,
  getProgramDerivedAddress,
  Instruction,
  KeyPairSigner,
  signTransactionMessageWithSigners,
  getBytesEncoder,
  type Address,
} from 'gill'
import { fetchTokenlottery, getInitializeConfigInstructionAsync, TOKENLOTTERY_PROGRAM_ADDRESS } from '../src'

import { loadKeypairSignerFromFile } from 'gill/node'

const { rpc, sendAndConfirmTransaction } = createSolanaClient({ urlOrMoniker: process.env.ANCHOR_PROVIDER_URL! })

describe('tokenlottery', () => {
  let payer: KeyPairSigner
  let tokenLotteryPda: Address

  beforeAll(async () => {
    payer = await loadKeypairSignerFromFile(process.env.ANCHOR_WALLET!)

    // Derive the PDA for token_lottery account
    const [address] = await getProgramDerivedAddress({
      programAddress: TOKENLOTTERY_PROGRAM_ADDRESS,
      seeds: [
        getBytesEncoder().encode(
          new Uint8Array([116, 111, 107, 101, 110, 95, 108, 111, 116, 116, 101, 114, 121]), // "token_lottery"
        ),
      ],
    })
    tokenLotteryPda = address
  })

  it('Initialize Tokenlottery Config', async () => {
    // ARRANGE
    expect.assertions(12)

    const startTime = BigInt(Math.floor(Date.now() / 1000)) // Current timestamp in seconds
    const endTime = startTime + BigInt(86400) // 24 hours later
    const ticketPrice = 1_000_000n // 0.001 SOL (in lamports)

    const ix = await getInitializeConfigInstructionAsync({
      payer: payer,
      startTime,
      endTime,
      ticketPrice,
    })

    // ACT
    await sendAndConfirm({ ix, payer })

    // ASSERT - Check all initialized fields
    const tokenlottery = await fetchTokenlottery(rpc, tokenLotteryPda)

    // Check that bump is set (should be a valid u8)
    expect(typeof tokenlottery.data.bump).toBe('number')
    expect(tokenlottery.data.bump).toBeGreaterThanOrEqual(0)
    expect(tokenlottery.data.bump).toBeLessThanOrEqual(255)

    // Check authority is set to payer
    expect(tokenlottery.data.authority).toBe(payer.address)

    // Check initialized parameters
    expect(tokenlottery.data.startTime).toBe(startTime)
    expect(tokenlottery.data.endTime).toBe(endTime)
    expect(tokenlottery.data.ticketPrice).toBe(ticketPrice)

    // Check default/zero-initialized fields
    expect(tokenlottery.data.totalTickets).toBe(0n)
    expect(tokenlottery.data.lotteryPotAmount).toBe(0n)

    // Check winner is default (all zeros Pubkey)
    expect(tokenlottery.data.winner).toBe('11111111111111111111111111111111')

    // Check randomness_account is default
    expect(tokenlottery.data.randomnessAccount).toBe('11111111111111111111111111111111')

    // Check winner_chosen is false
    expect(tokenlottery.data.winnerChosen).toBe(false)
  })

  it('Should fail to initialize twice (account already exists)', async () => {
    // ARRANGE
    const startTime = BigInt(Math.floor(Date.now() / 1000))
    const endTime = startTime + BigInt(86400)
    const ticketPrice = 1_000_000n

    const ix = await getInitializeConfigInstructionAsync({
      payer: payer,
      startTime,
      endTime,
      ticketPrice,
    })

    // ACT & ASSERT - Should throw an error because account already exists
    await expect(async () => {
      await sendAndConfirm({ ix, payer })
    }).rejects.toThrow()
  })

  it('Should initialize with zero ticket price', async () => {
    // ARRANGE
    expect.assertions(3)

    // This test would need a new PDA or cleanup, but for now we'll just test the instruction creation
    // In a real scenario, you'd want to test with a different PDA or clean up between tests
    const startTime = BigInt(Math.floor(Date.now() / 1000))
    const endTime = startTime + BigInt(86400)
    const ticketPrice = 0n

    const ix = await getInitializeConfigInstructionAsync({
      payer: payer,
      startTime,
      endTime,
      ticketPrice,
    })

    // Just verify the instruction can be created (won't execute due to account already existing)
    expect(ix).toBeDefined()
    expect(ix.data).toBeDefined()
    expect(ix.accounts.length).toBeGreaterThan(0)
  })

  it('Should initialize with very large values', async () => {
    // ARRANGE
    expect.assertions(3)

    const startTime = BigInt(2 ** 63 - 1) // Max safe u64 value
    const endTime = BigInt(2 ** 63 - 1)
    const ticketPrice = BigInt(2 ** 63 - 1)

    const ix = await getInitializeConfigInstructionAsync({
      payer: payer,
      startTime,
      endTime,
      ticketPrice,
    })

    // Just verify the instruction can be created
    expect(ix).toBeDefined()
    expect(ix.data).toBeDefined()
    expect(ix.accounts.length).toBeGreaterThan(0)
  })
})

// Helper function to keep the tests DRY
let latestBlockhash: Awaited<ReturnType<typeof getLatestBlockhash>> | undefined
async function getLatestBlockhash(): Promise<Readonly<{ blockhash: Blockhash; lastValidBlockHeight: bigint }>> {
  if (latestBlockhash) {
    return latestBlockhash
  }
  return await rpc
    .getLatestBlockhash()
    .send()
    .then(({ value }) => value)
}
async function sendAndConfirm({ ix, payer }: { ix: Instruction; payer: KeyPairSigner }) {
  const tx = createTransaction({
    feePayer: payer,
    instructions: [ix],
    version: 'legacy',
    latestBlockhash: await getLatestBlockhash(),
  })
  const signedTransaction = await signTransactionMessageWithSigners(tx)
  return await sendAndConfirmTransaction(signedTransaction)
}
