"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerIosWebClip = registerIosWebClip;
const node_crypto_1 = require("node:crypto");
const promises_1 = require("node:fs/promises");
const node_net_1 = require("node:net");
const node_path_1 = require("node:path");
const node_tls_1 = require("node:tls");
const eosUnifiedBoundary_1 = require("./eosUnifiedBoundary");
const route = '/ios/NexoWatt-EOS.mobileconfig';
const pngHeader = Buffer.from('89504e470d0a1a0a', 'hex');
/** Match direct HTTPS to the certificate actually served and the socket's listening port. */
function dashboardOrigin(req, externalOrigin) {
    const origin = (0, eosUnifiedBoundary_1.hostOrigin)(req, true);
    if (externalOrigin) {
        return origin === externalOrigin ? externalOrigin : null;
    }
    if (!origin || !(req.socket instanceof node_tls_1.TLSSocket)) {
        return null;
    }
    const url = new URL(origin);
    if (Number(url.port || 443) !== req.socket.localPort) {
        return null;
    }
    const name = url.hostname.replace(/^\[|\]$/g, '');
    const cert = req.socket.getX509Certificate();
    const matched = (0, node_net_1.isIP)(name) ? cert?.checkIP(name) : cert?.checkHost(name, { subject: 'never', wildcards: false });
    return matched ? origin : null;
}
/** Stable, separate UUIDv8 identifiers for the installation, destination and payload type. */
function payloadUuid(installation, origin, type) {
    const bytes = (0, node_crypto_1.createHash)('sha256')
        .update(JSON.stringify(['NexoWatt EOS WebClip', installation, origin, type]))
        .digest();
    bytes.writeUInt8((bytes.readUInt8(6) & 0x0f) | 0x80, 6);
    bytes.writeUInt8((bytes.readUInt8(8) & 0x3f) | 0x80, 8);
    const hex = bytes.toString('hex', 0, 16);
    return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}
function profileXml(installation, origin, icon) {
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
/** Serve the dashboard shortcut from the parent, including when the UI child is paused. */
function registerIosWebClip(app, options) {
    let material;
    const loadMaterial = async () => {
        const [installation, bytes] = await Promise.all([
            options.installationId(),
            (0, promises_1.readFile)((0, node_path_1.join)(options.baseDir, 'ui', 'www', 'assets', 'icons', 'nexowatt-180.png')),
        ]);
        if (!installation ||
            bytes.length < 24 ||
            bytes.length > 256 * 1024 ||
            !bytes.subarray(0, 8).equals(pngHeader) ||
            bytes.readUInt32BE(16) !== 180 ||
            bytes.readUInt32BE(20) !== 180) {
            throw new Error('EOS_WEBCLIP_UNAVAILABLE');
        }
        return { installation, icon: bytes.toString('base64') };
    };
    app.get(route, async (req, res) => {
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
            material ??= loadMaterial().catch((error) => {
                material = undefined;
                throw error;
            });
            const { installation, icon } = await material;
            res.attachment('NexoWatt-EOS.mobileconfig')
                .type('application/x-apple-aspen-config')
                .send(profileXml(installation, origin, icon));
        }
        catch {
            res.status(503).type('text/plain').send('Das iPhone-Profil ist derzeit nicht verfügbar.');
        }
    });
    app.all(route, (_req, res) => {
        res.set('Allow', 'GET, HEAD').sendStatus(405);
    });
}
//# sourceMappingURL=eosIosWebClip.js.map