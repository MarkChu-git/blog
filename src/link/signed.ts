import { Buffer } from "node:buffer";

import { env } from "cloudflare:workers";

/**
 * Some addresses here make this site ask another one for something. They are signed, or anybody
 * could have it fetch what they like. `what` keeps a signature for one of them from serving
 * another.
 */
const bytes = (text: string) => new TextEncoder().encode(text);

const signer = (what: string) =>
	crypto.subtle.importKey(
		"raw",
		bytes(`${what}:${env.INKSTONE_KEY}`),
		{ name: "HMAC", hash: "SHA-256" },
		false,
		["sign", "verify"],
	);

export async function sign(what: string, address: string): Promise<string> {
	const signature = await crypto.subtle.sign("HMAC", await signer(what), bytes(address));
	return Buffer.from(signature).toString("hex");
}

/** Whether it was this site that wrote the address. */
export async function isSigned(
	what: string,
	address: string,
	signature: string | null,
): Promise<boolean> {
	return (
		!!signature &&
		/^[\da-f]{64}$/u.test(signature) &&
		crypto.subtle.verify("HMAC", await signer(what), Buffer.from(signature, "hex"), bytes(address))
	);
}
