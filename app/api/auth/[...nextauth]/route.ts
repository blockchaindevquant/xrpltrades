import Discord from "next-auth/providers/discord"
import NextAuth from "next-auth"

const discordSecretKey = process.env.DISCORD_SECRET_KEY || "" // null checks 
const discordId = process.env.DISCORD_ID || ""

// instantiate our authenticator
const authenticator = NextAuth({
    providers: [

        Discord({
            clientSecret: discordSecretKey,
            clientId: discordId,
        }),

    ],

    pages: {

        signIn: "/login"

    },
})

export {

    authenticator as GET,
    authenticator as POST

}


