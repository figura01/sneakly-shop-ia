import { isIP } from "node:net";

/**
 * Adresse IP du client d'après X-Forwarded-For, ou null si elle est absente ou invalide.
 * On prend la DERNIÈRE valeur : c'est celle ajoutée par notre proxy (Caddy), les précédentes peuvent être
 * inventées par le client. En IPv6, seul le réseau /64 est gardé (un abonné y dispose de milliards d'adresses).
 */
export function clientIp(forwardedFor: string | null): string | null {
  const raw = forwardedFor?.split(",").at(-1)?.trim() ?? "";
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(raw)?.[1];
  const ip = mapped ?? raw;
  if (isIP(ip) === 4) return ip;
  if (isIP(ip) !== 6 || ip.includes("%")) return null;
  const canonical = new URL(`http://[${ip}]`).hostname.slice(1, -1);
  const [head, tail] = canonical.split("::");
  const start = head ? head.split(":") : [];
  const end = tail ? tail.split(":") : [];
  const groups = tail === undefined ? start : [...start, ...Array<string>(8 - start.length - end.length).fill("0"), ...end];
  return `${groups.slice(0, 4).join(":")}::/64`;
}
