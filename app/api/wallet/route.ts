export async function POST() {

    const createWallet = "https://faucet.devnet.rippletest.net/accounts";
    const fundWallet = await fetch(createWallet,
        { method: "POST" });
    const walletReturn = await fundWallet.text();

    return new Response(walletReturn, {
        status: fundWallet.status,
        headers: {
            "content-type": fundWallet.headers.get("content-type") ||
                "application/json",
        },
    });
}
