export async function POST(request: Request) {

    const info = await request.json();
    const xrplDevnetURL = "https://s.devnet.rippletest.net:51234/";
    const forwardInfo = await fetch(xrplDevnetURL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(info)
    });
    const forwardInfoText = await forwardInfo.text();

    return new Response(forwardInfoText, {
        status: forwardInfo.status,
        headers: {
            "Content-Type":
                forwardInfo.headers.get("Content-Type") || "application/json"
        }
    });
}

