import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { isIP } from 'node:net';
import { join } from 'node:path';
import { TLSSocket } from 'node:tls';
import type { Express, Request } from 'express';
import { hostOrigin } from './eosUnifiedBoundary';

const route = '/ios/NexoWatt-EOS.mobileconfig';
const pngHeader = Buffer.from('89504e470d0a1a0a', 'hex');

/** Match direct HTTPS to the certificate actually served and the socket's listening port. */
function dashboardOrigin(req: Request, externalOrigin: string): string | null {
    const origin: string | null = hostOrigin(req, true);
    if (externalOrigin) {
        return origin === externalOrigin ? externalOrigin : null;
    }
    if (!origin || !(req.socket instanceof TLSSocket)) {
        return null;
    }
    const url = new URL(origin);
    if (Number(url.port || 443) !== req.socket.localPort) {
        return null;
    }
    const name = url.hostname.replace(/^\[|\]$/g, '');
    const cert = req.socket.getX509Certificate();
    const matched = isIP(name) ? cert?.checkIP(name) : cert?.checkHost(name, { subject: 'never', wildcards: false });
    return matched ? origin : null;
}

/** Stable, separate UUIDv8 identifiers for the installation, destination and payload type. */
function payloadUuid(installation: string, origin: string, type: 'profile' | 'clip'): string {
    const bytes = createHash('sha256')
        .update(JSON.stringify(['NexoWatt EOS WebClip', installation, origin, type]))
        .digest();
    bytes.writeUInt8((bytes.readUInt8(6) & 0x0f) | 0x80, 6);
    bytes.writeUInt8((bytes.readUInt8(8) & 0x3f) | 0x80, 8);
    const hex = bytes.toString('hex', 0, 16);
    return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

function profileXml(installation: string, origin: string, icon: string): string {
    const profile = payloadUuid(installation, origin, 'profile');
    const clip = payloadUuid(installation, origin, 'clip');
    const url = `${origin}/`.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>PayloadType</key><string>Configuration</string>
<key>PayloadVersion</key><integer>1</integer>
<key>PayloadIdentifier</key><string>com.nexowatt.eos.profile.${profile}</string>
<key>PayloadUUID</key><string>${profile}</string>
<key>PayloadDisplayName</key><string>NexoWatt EOS</string>
<key>PayloadRemovalDisallowed</key><false/>
<key>PayloadContent</key><array><dict>
<key>PayloadType</key><string>com.apple.webClip.managed</string>
<key>PayloadVersion</key><integer>1</integer>
<key>PayloadIdentifier</key><string>com.nexowatt.eos.webclip.${clip}</string>
<key>PayloadUUID</key><string>${clip}</string>
<key>PayloadDisplayName</key><string>NexoWatt EOS</string>
<key>Label</key><string>NexoWatt EOS</string>
<key>URL</key><string>${url}</string>
<key>FullScreen</key><true/>
<key>IsRemovable</key><true/>
<key>Icon</key><data>${icon}</data>
</dict></array></dict></plist>\n`;
}

interface WebClipOptions {
    baseDir: string;
    externalOrigin: string;
    allow(request: Request): boolean;
    installationId(): Promise<string>;
}

/** Serve the dashboard shortcut from the parent, including when the UI child is paused. */
export function registerIosWebClip(app: Express, options: WebClipOptions): void {
    let material: Promise<{ installation: string; icon: string }> | undefined;
    const loadMaterial = async (): Promise<{ installation: string; icon: string }> => {
        const [installation, bytes] = await Promise.all([
            options.installationId(),
            readFile(join(options.baseDir, 'ui', 'www', 'assets', 'icons', 'nexowatt-180.png')),
        ]);
        if (
            !installation ||
            bytes.length < 24 ||
            bytes.length > 256 * 1024 ||
            !bytes.subarray(0, 8).equals(pngHeader) ||
            bytes.readUInt32BE(16) !== 180 ||
            bytes.readUInt32BE(20) !== 180
        ) {
            throw new Error('EOS_WEBCLIP_UNAVAILABLE');
        }
        return { installation, icon: bytes.toString('base64') };
    };
    app.get(route, async (req, res): Promise<void> => {
        res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' });
        if (!options.allow(req) || req.originalUrl !== route) {
            res.status(403).end();
            return;
        }
        const origin = dashboardOrigin(req, options.externalOrigin);
        if (!origin) {
            res.status(403)
                .type('text/plain')
                .send('Bitte die direkte HTTPS-Adresse der EOS-Anlage mit passendem Zertifikat öffnen.');
            return;
        }
        try {
            material ??= loadMaterial().catch((error: unknown) => {
                material = undefined;
                throw error;
            });
            const { installation, icon } = await material;
            res.attachment('NexoWatt-EOS.mobileconfig')
                .type('application/x-apple-aspen-config')
                .send(profileXml(installation, origin, icon));
        } catch {
            res.status(503).type('text/plain').send('Das iPhone-Profil ist derzeit nicht verfügbar.');
        }
    });
    app.all(route, (_req, res) => {
        res.set('Allow', 'GET, HEAD').sendStatus(405);
    });
}
