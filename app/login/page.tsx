"use client"
import React from "react"
import { signIn } from "next-auth/react"

type Style = React.CSSProperties
type Node = React.ReactNode

// construct the login page's components
function Home({ styles, children, classNames }:
    { styles: Style; children: Node; classNames: string }) {
    return <main className={classNames} style={styles}>{children}</main>;
}

function Heading({ styles, children, classNames = "" }:
    { styles: Style; children: Node; classNames?: string }) {
    return (
        <h1
            style={styles}
            className={`font-extrabold leading-none tracking-tight ${classNames}`}
        >
            {children}
        </h1>
    );
}

function Section({ styles, children, classNames }:
    { styles: Style; children: Node; classNames: string }) {
    return <div className={classNames} style={styles}>{children}</div>;
}

function Press({ styles, children, classNames, onPress }:
    {
        styles: Style; children: Node;
        classNames: string; onPress: () => void
    }) {
    return (
        <button type="button" className={classNames} style={styles} onClick={onPress}>
            {children}
        </button>
    );
}

export default function LoginPage() {
    return (
        <Home classNames="min-h-screen grid place-items-center bg-black text-pink px-6" styles={{}}>
            <Section classNames="text-center" styles={{}}>
                <Heading styles={{ fontSize: "clamp(72px, 15vw, 210px)", color: "#FF69B4" }}>
                    XRPLTrades
                </Heading>
                <Press
                    onPress={() => signIn("discord", { callbackUrl: "/" })}
                    classNames="mt-12 px-9 py-5 rounded-full text-xl font-semibold text-black focus:ring-2 focus:ring-pink-400 hover:opacity-90"
                    styles={{ backgroundColor: "#FF69B4" }}
                >
                    login
                </Press>
            </Section>
        </Home>
    )
}
