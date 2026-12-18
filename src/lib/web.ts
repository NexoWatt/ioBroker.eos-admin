import { commonTools, EXIT_CODES, I18n, getAbsoluteInstanceDataDir, controllerDir } from '@iobroker/adapter-core';
import { WebServer, createOAuth2Server, type OAuth2Model, type OidcConfig } from './vendor/webserver';
import express from 'express';
import type { Express, Response, Request, NextFunction } from 'express';
import type { Server } from 'node:http';
import { Server as HttpsServer } from 'node:https';
import { readFileSync, existsSync, createReadStream, readdirSync, lstatSync, realpathSync, chmodSync } from 'node:fs';
import { join, normalize, parse, dirname, relative, isAbsolute, resolve } from 'node:path';
import compression from 'compression';
import { lookup as getMimeType } from 'mime-types';
import { randomBytes } from 'node:crypto';
import { Ajv, type ValidateFunction } from 'ajv';
import { parse as JSON5 } from 'json5';
import fileUpload from 'express-fileupload';
import type { Store } from 'express-session';
import * as session from 'express-session';
import * as bodyParser from 'body-parser';
import cookieParser from 'cookie-parser';
import { createEosCookieNamespace } from './eosCookieNamespace';
import { getEosRoleGroups, resolveEosRole as resolveSharedEosRole } from './eosRolePolicy';
import {
    eosAccountTarget,
    eosPasswordSetupRequired,
    EosCredentialOperations,
    type AccountTarget,
} from './eosAccountPolicy';
import type { InternalStorageToken } from '@iobroker/socket-classes';
import type { AdminAdapterConfig } from '../types';
import { hasEosUrlCredentials, isEosSameOriginRequest, safeEosLoginPrefix } from './eosRequestSecurity';
import { NexoWattStableUpdateManager } from './eosAutoUpdate';
import { EosCustomerUpdates } from './eosCustomerUpdates';
import { EosSystemUpdates } from './eosSystemUpdates';
import { registerEosCustomerUpdateRoutes } from './eosCustomerUpdateHttp';
import { readEosUpdateConfiguration } from './eosUpdateSnapshot';
import { registerLicenseRoutes } from './eosLicenseHttp';
import type { EosLicenseService } from './eosLicenseService';
import { requestHttpsJson } from './eosHttpsClient';
import { safeWebBind, loopbackHttpGuard, inflateLog, readSystemInfo } from './eosWebResources';
import { createUploadMiddleware, getUploadDirectory, retainUpload, storeRestoreUpload } from './eosUploadGuard';
import { parseDbFileRequest, serveDbFile } from './eosFileTransferSecurity';
import { InstanceProxy } from './instanceProxy';
import { UnifiedSessions, transportAllowed, sameOrigin as unifiedSameOrigin } from './eosUnifiedBoundary';
import type { EosSessionSecurity } from './eosSessionSecurity';
import type { OwnershipGuard } from './eosUnifiedOwnership';
import type { EosHostedRuntime } from './eosUnifiedRuntime';
import { createEosSplitRuntime } from './eosSplitRuntime';
import { EosModuleHost } from './eosModuleHost';
import { startSupervisorNotifications } from './eosSupervisorNotifications';
import { EosRuntimeControl } from './eosRuntimeControl';
import { getDeviceEmsReferences, planDeviceEms } from './eosDeviceEmsPlan';
import { resolveDeviceEmsTargets, projectDeviceEmsConfig, type DeviceEmsInventory } from './eosDeviceEmsService';
import { registerEosModuleRoutes } from './eosModuleHttp';
import { createEosDiscovery, type EosDiscovery } from './eosDiscovery';
import { EosTlsManager } from './eosTlsManager';
import { EosKiosk, kioskRouteAllowed, kioskSetAllowed } from './eosKiosk';
import { registerEosTlsRoutes } from './eosTlsHttp';
import { registerIosWebClip } from './eosIosWebClip';
import type { EosLegacyMigration } from './eosLegacyMigration';

let AdapterStore;
/** Content of a socket-io file */
let socketIoFile: false | string;
/** UUID of the installation */
let uuid: string;
const page404 = readFileSync(`${__dirname}/../../public/404.html`).toString('utf8');
const logTemplate = readFileSync(`${__dirname}/../../public/logTemplate.html`).toString('utf8');
const EOS_UPLOAD_MAX_BYTES = 200 * 1024 * 1024;
const EOS_TOUCH_ICON_ROUTES = [
    '/apple-touch-icon-eos-v2.png',
    '/apple-touch-icon.png',
    '/apple-touch-icon-precomposed.png',
    '/apple-touch-icon-180x180.png',
    '/apple-touch-icon-180x180-precomposed.png',
];
const EOS_PASSWORD_SERVICE_USER = 'system.user.admin' as ioBroker.ObjectIDs.User;
type EosAccessRole = 'admin' | 'installer' | 'enduser';
const LEGACY_BACKUP_ADAPTER_NAME = 'backitup';
const CUSTOMER_BACKUP_ADAPTER_NAMES = ['nexowatt-backup', 'eos-backup'] as const;
const CORE_PROTECTED_ADAPTER_NAMES = [
    'admin',
    'eos-admin',
    'backitup',
    'nexowatt-backup',
    'eos-backup',
    'nexowatt-devices',
    'nexowatt-device',
    'nexowatt-dev',
    'nexowatt-ui',
] as const;

/**
 * The only endpoints a browser on another origin may call.
 *
 * A page served by another adapter - or an MCP client - has to fetch a token from admin before it
 * can talk to it at all, and the OAuth2 endpoints are built for exactly that. Everything else stays
 * same-origin only.
 */
const CORS_ENABLED_PATHS = [
    '/.well-known/oauth-authorization-server',
    '/.well-known/oauth-protected-resource',
    '/oauth/token',
    '/oauth/register',
    '/oauth/revoke',
];
// const FORBIDDEN_CHARS = /[\]\[*,;'"`<>\\\s?]/g; // with space

/**
 * Vite names every chunk `<name>-<hash>.<ext>` below `assets/`, and the hash changes with the content. A name like
 * `material-icons-outlined.woff2` has the same shape, so the hash must also hold a digit or an upper-case letter: a
 * real hash without one only loses the long caching, a wrong match would pin a file that changes with the next update.
 */
const HASHED_ASSET = /(^|[\\/])assets[\\/][^\\/]+-(?=[\w-]*[0-9A-Z])[\w-]{8}\.[a-z0-9]+$/;

/**
 * Cache-Control for a file of the admin GUI or of the admin pages of an adapter.
 *
 * A chunk with a content hash in its name never changes, so the browser keeps it for a year without asking again.
 * Everything else - `index.html`, but also `mf-manifest.json`, `remoteEntry.js` or `lib/js/*`, which belong to the
 * current version - is asked for on every load and answered with 304 while it is unchanged. So the admin loads from
 * the cache, and a new version is visible at once.
 *
 * @param path URL or file system path of the file
 */
function getCacheControl(path: string): string {
    return HASHED_ASSET.test(path) ? 'public, max-age=31536000, immutable' : 'no-cache';
}

// copied from here: https://github.com/component/escape-html/blob/master/index.js
const matchHtmlRegExp = /["'&<>]/;
function escapeHtml(string: string): string {
    const str = `${string}`;
    const match = matchHtmlRegExp.exec(str);

    if (!match) {
        return str;
    }

    let escape;
    let html = '';
    let index;
    let lastIndex = 0;

    for (index = match.index; index < str.length; index++) {
        switch (str.charCodeAt(index)) {
            case 34: // "
                escape = '&quot;';
                break;
            case 38: // &
                escape = '&amp;';
                break;
            case 39: // '
                escape = '&#39;';
                break;
            case 60: // <
                escape = '&lt;';
                break;
            case 62: // >
                escape = '&gt;';
                break;
            default:
                continue;
        }

        if (lastIndex !== index) {
            html += str.substring(lastIndex, index);
        }

        lastIndex = index + 1;
        html += escape;
    }

    return lastIndex !== index ? html + str.substring(lastIndex, index) : html;
}

/** A JSON tab may omit the root type and declare an opening command. */
function adaptSchemaForTab(schema: Record<string, unknown>): void {
    const isRecord = (value: unknown): value is Record<string, unknown> =>
        value !== null && typeof value === 'object' && !Array.isArray(value);
    const roots = [schema.then, schema.else].filter(isRecord);
    if (!roots.length) {
        roots.push(schema);
    }
    for (const root of roots) {
        const properties = isRecord(root.properties) ? root.properties : {};
        properties.command = {
            description: 'Message that is sent to the instance as the tab is opened',
            type: 'string',
        };
        root.properties = properties;
        if (Array.isArray(root.required)) {
            root.required = root.required.filter(name => name !== 'type');
        }
    }
}

interface WebOptions {
    systemLanguage: ioBroker.Languages;
}

interface AdminAdapter extends ioBroker.Adapter {
    secret: string;
    eosSessionSecurity?: EosSessionSecurity;
    eosLicenseService?: EosLicenseService;
    eosHostedRuntime?: EosHostedRuntime;
    eosModuleHost?: EosModuleHost;
    eosRuntimeControl?: EosRuntimeControl;
    eosMigration?: EosLegacyMigration;
    eosDiscovery?: EosDiscovery;
    eosOwnership?: OwnershipGuard;
    config: AdminAdapterConfig;
    getSession: (id: string, callback: (token?: InternalStorageToken | null) => void) => void;
}

/** A published EOS address must never move to a different port during startup. */
export function eosListenAddress(settings: Pick<AdminAdapterConfig, 'port' | 'bind'>): { port: number; host: string } {
    const raw = settings.port as unknown;
    const port = typeof raw === 'number' ? raw : typeof raw === 'string' && /^\d{1,5}$/.test(raw) ? Number(raw) : NaN;
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error('EOS_LISTEN_PORT_INVALID: Configure one TCP port from 1 to 65535');
    }
    return { port, host: settings.bind || '0.0.0.0' };
}

/** Bind exactly once; collisions and unavailable interfaces are configuration failures. */
export async function listenEosServer(
    server: Server,
    settings: Pick<AdminAdapterConfig, 'port' | 'bind'>,
): Promise<void> {
    const address = eosListenAddress(settings);
    await new Promise<void>((resolve, reject) => {
        function cleanup(): void {
            server.off('error', onError);
            server.off('listening', onListening);
        }
        function onError(error: NodeJS.ErrnoException): void {
            cleanup();
            const code = /^[A-Z_]+$/.test(error.code || '') ? error.code : 'FAILED';
            const reason =
                code === 'EADDRINUSE'
                    ? 'configured port is already in use'
                    : code === 'EADDRNOTAVAIL'
                      ? 'configured bind address is not available on this host'
                      : code === 'EACCES'
                        ? 'permission denied for configured address'
                        : 'configured listener could not be started';
            reject(
                Object.assign(new Error(`EOS_LISTEN_${code}: ${address.host}:${address.port}: ${reason}`), { code }),
            );
        }
        function onListening(): void {
            cleanup();
            resolve();
        }
        server.once('error', onError);
        server.once('listening', onListening);
        try {
            server.listen(address);
        } catch (error) {
            onError(error as NodeJS.ErrnoException);
        }
    });
}

/** The vendored server may return HTTP when certificates are missing. EOS must not. */
export async function createEosServer(
    app: Express,
    adapter: AdminAdapter,
    settings: AdminAdapterConfig,
    managedTls?: EosTlsManager,
): Promise<Server> {
    const managedMaterial = settings.secure === true ? managedTls?.material() : null;
    if (managedMaterial && managedTls) {
        // Opt-in per-device identity. A dynamic SNI callback and the default IP
        // context use the same identity, including after an authenticated renewal.
        const managed = new HttpsServer(
            {
                ...managedMaterial,
                minVersion: 'TLSv1.2',
                SNICallback: (_name, callback) => {
                    const context = managedTls.secureContext();
                    if (context) {
                        callback(null, context);
                    } else {
                        callback(new Error('EOS_TLS_CONTEXT_UNAVAILABLE'));
                    }
                },
            },
            app,
        );
        managedTls.attachManagedServer(managed);
        managed.once('close', () => managedTls.detach());
        return managed;
    }
    const webserver = new WebServer<false>({
        app,
        adapter,
        secure: settings.secure,
        acmeChallenge: settings.acmeChallenge,
        http2: false,
    });
    const defaultCertificates: { value: Awaited<ReturnType<typeof webserver.getCustomCertificates>> } = { value: null };
    const loadConfiguredCertificates = webserver.getCustomCertificates.bind(webserver);
    // Capture the same controller-provided tuple the vendor uses for its SNI fallback.
    // Keep a full certificate chain for clients that do not send a server name (IP access).
    webserver.getCustomCertificates = async () => {
        const certificates = await loadConfiguredCertificates();
        if (!certificates) {
            return null;
        }
        if (
            typeof certificates.key !== 'string' ||
            !certificates.key.trim() ||
            typeof certificates.cert !== 'string' ||
            !certificates.cert.trim() ||
            (certificates.ca !== undefined && typeof certificates.ca !== 'string')
        ) {
            throw new Error('EOS_TLS_DEFAULT_CERTIFICATE_REQUIRED');
        }
        const pem = /-----BEGIN CERTIFICATE-----[^-]+-----END CERTIFICATE-----/g;
        const leaf = certificates.cert.match(pem) || [];
        const chain = certificates.ca?.match(pem) || [];
        if (!leaf.length || (certificates.ca?.trim() && !chain.length)) {
            throw new Error('EOS_TLS_DEFAULT_CERTIFICATE_REQUIRED');
        }
        defaultCertificates.value = {
            key: certificates.key,
            cert: `${[...new Set([...leaf, ...chain])].join('\n')}\n`,
            ...(certificates.ca ? { ca: certificates.ca } : {}),
        };
        return defaultCertificates.value;
    };
    const server = await webserver.init().catch(error => {
        if (settings.secure === true) {
            throw new Error('EOS_TLS_INITIALIZATION_FAILED: Configured TLS certificates could not be loaded');
        }
        throw error;
    });
    if (settings.secure === true && !(server instanceof HttpsServer)) {
        server.close(() => undefined);
        throw new Error(
            'EOS_TLS_CERTIFICATE_REQUIRED: HTTPS could not be initialized; configure valid TLS certificates',
        );
    }
    if (settings.secure === true && server instanceof HttpsServer) {
        try {
            if (!defaultCertificates.value) {
                throw new Error('missing default certificate');
            }
            // This changes only the default context. Existing collection SNICallbacks remain active.
            server.setSecureContext({ ...defaultCertificates.value, minVersion: 'TLSv1.2' });
        } catch {
            server.close(() => undefined);
            throw new Error(
                'EOS_TLS_DEFAULT_CERTIFICATE_REQUIRED: Configure a valid default TLS certificate for direct IP access',
            );
        }
    }
    return server;
}

/** Webserver class */
export default class Web {
    private nexowattStableUpdateManager?: NexoWattStableUpdateManager;
    private eosCustomerUpdates?: EosCustomerUpdates;
    private eosSystemUpdates?: EosSystemUpdates;
    server: {
        app: null | Express;
        server: null | (Server & { __server: { app: null | Express; server: null | Server } });
    } = {
        app: null,
        server: null,
    };

    /**
     * Configured public mount (`/` or `/admin/`), like web `rootPath`.
     * Incoming `/admin/…` is stripped so `:8081/admin/` and the proxy share one path.
     */
    private readonly publicPath: string;

    /** Login URL as the browser must see it. */
    private get loginPage(): string {
        return '/login.html';
    }

    /** URL to the JSON config schema */
    private readonly JSON_CONFIG_SCHEMA_URL =
        // 'https://raw.githubusercontent.com/ioBroker/NexoWatt EOS Admin/master/packages/jsonConfig/schemas/jsonConfig.json';
        'https://raw.githubusercontent.com/ioBroker/json-config/main/schemas/jsonConfig.json';

    /** Compiled JSON schemas for `jsonConfig.json` and for the JSON tabs */
    private readonly jsonValidators: { config?: ValidateFunction; tab?: ValidateFunction } = {};

    private store: Store | null = null;
    private indexHTML = '';
    baseDir = join(__dirname, '..', '..');
    dirName = normalize(`${this.baseDir}/admin/`.replace(/\\/g, '/')).replace(/\\/g, '/');
    private unprotectedFiles: { name: string; isDir: boolean }[] | null = null;
    systemConfig: Partial<ioBroker.SystemConfigObject> = {};

    // todo delete after React will be main
    wwwDir = join(this.baseDir, 'adminWww');

    private settings: AdminAdapterConfig;
    private readonly adapter: AdminAdapter;
    private options: WebOptions;
    private readonly onReady: (
        server: Server & { __server: { app: null | Express; server: null | Server } },
        /** the session store only exists if authentication is enabled */
        store: Store | null,
        adapter: AdminAdapter,
    ) => void | Promise<void>;
    private systemLanguage: ioBroker.Languages;
    private checkTimeout: ioBroker.Timeout | undefined;
    private oauth2Model: OAuth2Model | null = null;
    /** Authenticated, bounded forwarding to the web server of an installed instance. */
    private readonly instanceProxy: InstanceProxy;
    private detachCookieNamespace: (() => void) | undefined;
    private readonly systemRequests = new WeakSet<Request>();
    private credentialOperations?: EosCredentialOperations;
    private unified!: UnifiedSessions;
    private startupFailed = false;
    private closed = false;
    private moduleHost: EosModuleHost | undefined;
    private supervisorNotifications?: { close(): void };
    private runtimeControl: EosRuntimeControl | undefined;
    private discovery: EosDiscovery | undefined;
    private tlsManager: EosTlsManager | undefined;

    /**
     * Create a new instance of Web
     *
     * @param settings settings of the adapter
     * @param adapter instance of the adapter
     * @param onReady callback when the server is ready
     * @param options options for the webserver
     */
    constructor(
        settings: AdminAdapterConfig,
        adapter: AdminAdapter,
        onReady: (
            server: Server & { __server: { app: null | Express; server: null | Server } },
            store: Store | null,
            adapter: AdminAdapter,
        ) => void | Promise<void>,
        options: WebOptions,
    ) {
        this.settings = settings;
        this.adapter = adapter;
        this.onReady = onReady;
        this.options = options;

        this.systemLanguage = this.options?.systemLanguage || 'en';
        this.publicPath = '/system/';
        this.instanceProxy = new InstanceProxy(this.adapter, this.publicPath);

        void this.#init().catch(error => this.failStartup(error));
    }

    private async failStartup(error: unknown): Promise<void> {
        if (this.startupFailed || this.closed) {
            return;
        }
        this.startupFailed = true;
        this.server.server?.close(() => undefined);
        this.adapter.log.error(
            `EOS web startup failed: ${error instanceof Error ? error.message : 'initialization failed'}`,
        );
        try {
            // A TLS/bind failure must not strand already stopped legacy owners.
            await this.adapter.eosMigration?.failStartup('EOS_MIGRATION_WEB_START_FAILED');
        } catch {
            this.adapter.eosMigration?.block('EOS_MIGRATION_RECOVERY_REQUIRED');
            this.adapter.log.error('EOS_MIGRATION_RECOVERY_REQUIRED: Startup recovery remains unconfirmed.');
        } finally {
            this.adapter.terminate(EXIT_CODES.ADAPTER_REQUESTED_TERMINATION);
        }
    }

    decorateLogFile(fileName: string, text?: string): string {
        const log = text || readFileSync(fileName).toString();
        return logTemplate.replace('@@title@@', parse(fileName).name).replace('@@body@@', escapeHtml(log));
    }

    setLanguage(lang: ioBroker.Languages): void {
        this.systemLanguage = lang;
    }

    /**
     * Text of the 404 page in the language of admin; English as long as there is no translation
     *
     * @param key English text from `src/i18n`, may contain one `%s`
     * @param html HTML for `%s`
     */
    private translate404(key: string, html?: string): string {
        let text = key;
        try {
            // Without a value for `%s`, getTranslatedObject() returns no language at all. It gets `%s` itself,
            // as it would take `$&` and the like in a real value for replacement patterns.
            const translated = I18n.getTranslatedObject(key, '%s');
            text = translated[this.systemLanguage] || translated.en || key;
        } catch {
            // I18n is not initialized yet
        }
        return html === undefined ? text : text.replace('%s', () => html);
    }

    /**
     * Render the 404 page in the language of admin. The page picks the theme of admin itself.
     *
     * @param detail English text from `src/i18n` saying what was not found, may contain one `%s`
     * @param value value for `%s`, e.g., the requested path. It is escaped here.
     */
    private get404Page(detail?: string, value?: string): string {
        const values: Record<string, string> = {
            LANGUAGE: this.systemLanguage,
            TITLE: this.translate404('Page not found'),
            MESSAGE: this.translate404('The page you are looking for does not exist or has been moved.'),
            DETAIL: detail
                ? this.translate404(detail, value === undefined ? undefined : `<code>${escapeHtml(value)}</code>`)
                : '',
            HOME: escapeHtml(this.publicPath),
            BACK: this.translate404('Back to start page'),
        };
        // In one pass: a value - like the requested path - must never be searched for placeholders itself
        return page404.replace(/%(LANGUAGE|TITLE|MESSAGE|DETAIL|HOME|BACK)%/g, (_match, name: string) => values[name]);
    }

    close(): void {
        this.supervisorNotifications?.close();
        void this.runtimeControl?.close();
        this.discovery?.stop();
        void this.moduleHost?.stop().catch(() => this.adapter.log.warn('EOS_MODULE_STOP_FAILED'));
        this.closed = true;
        if (this.checkTimeout) {
            this.adapter.clearTimeout(this.checkTimeout);
            this.checkTimeout = undefined;
        }

        this.nexowattStableUpdateManager?.stop();
        this.eosCustomerUpdates?.stop();
        this.eosSystemUpdates?.stop();
        this.detachCookieNamespace?.();
        this.detachCookieNamespace = undefined;
        this.instanceProxy.close();

        void this.adapter.setState('info.connection', false, true);
        this.server.server?.close();
    }

    processMessage(msg: ioBroker.Message): boolean {
        return this.oauth2Model?.processMessage(msg) ?? false;
    }

    /**
     * Configuration of the identity provider for the single sign-on.
     *
     * Only a complete configuration is handed over. Without it, the webserver does not register the
     * SSO routes at all, and the login page does not offer the button.
     */
    getOidcConfig(): OidcConfig | undefined {
        // EOS deliberately supports local accounts only until external identity mapping is verified.
        return undefined;
    }

    invalidateProxySessions(): void {
        this.instanceProxy.invalidate();
        this.adapter.eosHostedRuntime?.revokeSessions?.();
    }

    async prepareIndex(index: string): Promise<string> {
        let template = readFileSync(join(this.wwwDir, index)).toString('utf8');
        const m = template.match(/(["']?@@\w+@@["']?)/g) || [];
        for (let pattern of m) {
            pattern = pattern.replace(/@/g, '').replace(/'/g, '').replace(/"/g, '');
            if (pattern === 'ssoActive') {
                // The button on the login page may only appear if the SSO really works
                template = template.replace('@@ssoActive@@', this.getOidcConfig() ? 'true' : 'false');
            } else if (pattern === 'disableDataReporting') {
                // read sentry state
                const state = await this.adapter.getForeignStateAsync(
                    `system.adapter.${this.adapter.namespace}.plugins.sentry.enabled`,
                );
                template = template.replace(/['"]@@disableDataReporting@@["']/g, state?.val ? 'false' : 'true');
            } else if (pattern === 'loginBackgroundImage') {
                if (this.adapter.config.loginBackgroundImage) {
                    template = template.replace(
                        '@@loginBackgroundImage@@',
                        `files/${this.adapter.namespace}/login-bg.png`,
                    );
                } else {
                    template = template.replace('@@loginBackgroundImage@@', '');
                }
            } else if (pattern === 'loginBackgroundColor') {
                template = template.replace(
                    '@@loginBackgroundColor@@',
                    this.adapter.config.loginBackgroundColor || 'inherit',
                );
            } else if (pattern === 'loadingBackgroundImage') {
                if (this.adapter.config.loadingBackgroundImage) {
                    template = template.replace(
                        '@@loadingBackgroundImage@@',
                        `files/${this.adapter.namespace}/loading-bg.png`,
                    );
                } else {
                    template = template.replace('@@loadingBackgroundImage@@', '');
                }
            } else if (pattern === 'loadingBackgroundColor') {
                template = template.replace(
                    '@@loadingBackgroundColor@@',
                    this.adapter.config.loadingBackgroundColor || '',
                );
            } else if (pattern === 'vendorPrefix') {
                template = template.replace(
                    `@@vendorPrefix@@`,
                    this.systemConfig.native?.vendor.uuidPrefix || (uuid.length > 36 ? uuid.substring(0, 2) : ''),
                );
            } else if (pattern === 'loginMotto') {
                template = template.replace(
                    `@@loginMotto@@`,
                    this.systemConfig.native?.vendor.admin.login.motto || this.adapter.config.loginMotto || '',
                );
            } else if (pattern === 'loginLogo') {
                template = template.replace(`@@loginLogo@@`, this.systemConfig.native?.vendor.icon || '');
            } else if (pattern === 'loginLink') {
                template = template.replace(`@@loginLink@@`, this.systemConfig.native?.vendor.admin.login.link || '');
            } else if (pattern === 'loginTitle') {
                template = template.replace(`@@loginTitle@@`, this.systemConfig.native?.vendor.admin.login.title || '');
            } else if (pattern === 'socketPath') {
                // Same as web `rootPath`: WS URL only. Empty when admin is at `/`.
                template = template.replace(/@@socketPath@@/g, '');
            } else {
                const value: unknown = ({ ...this.adapter.config } as Record<string, unknown>)[pattern];
                const text =
                    typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
                        ? String(value)
                        : '';
                template = template.replace(`@@${pattern}@@`, text);
            }
        }

        return template;
    }

    getInfoJs(): string {
        const result = [`window.sysLang = "${this.systemLanguage}";`];
        if (this.publicPath && this.publicPath !== '/') {
            result.push('window.socketPath = "";');
        }
        if (uuid?.length === 38) {
            result.push(`window.vendorPrefix = "${uuid.substring(0, 2)}";`);
        }
        if (this.adapter.config.loadingBackgroundColor) {
            result.push(`window.loadingBackgroundColor = "${this.adapter.config.loadingBackgroundColor}";`);
        }

        if (this.adapter.config.loadingBackgroundImage) {
            result.push(`window.loadingBackgroundImage = "${this.adapter.config.loadingBackgroundImage}";`);
        }

        return result.join('\n');
    }

    /*
        force load _socket/info.js so window.socketPath is set for adapters that do not load info.js themselves.
        (typically tab.html and index.html (admin instance settings page) for non json-config adapters)
     */
    private withInfoJs(url: string, body: Buffer | string): Buffer | string {
        if (this.publicPath === '/' || !/\.html?$/i.test(url.split('?')[0])) {
            return body;
        }
        let html = typeof body === 'string' ? body : body.toString('utf8');
        if (html.includes('_socket/info.js') || html.includes('window.socketPath')) {
            return body;
        }
        const script = `<script src="${this.publicPath}_socket/info.js"></script>`;
        html = /<head>/i.test(html) ? html.replace(/<head>/i, match => `${match}${script}`) : script + html;
        return html;
    }

    getErrorRedirect(origin: string): string {
        // LOGIN_PAGE /index.html?login
        // origin can be "?login&href=" -
        // or "/?login&href=" -
        //
        if (origin) {
            const parts = origin.split('&');
            if (!parts.includes('error')) {
                parts.splice(1, 0, 'error');
                origin = parts.join('&');
            }
            if (origin.startsWith('?login')) {
                return this.loginPage + origin.substring(6);
            }
            if (origin.startsWith('/?login')) {
                return this.loginPage + origin.substring(7);
            }
            if (origin.startsWith(this.loginPage)) {
                return origin;
            }
            return this.loginPage + origin;
        }
        return `${this.loginPage}&error`;
    }

    /**
     * Compile the JSON schema for `jsonConfig.json` or for a JSON tab and cache the result,
     * as the schema is quite big and it is used with every opened config page or tab
     *
     * @param type `config` for `admin/jsonConfig.json(5)`, `tab` for the JSON file of an admin tab
     */
    async getJsonValidator(type: 'config' | 'tab'): Promise<ValidateFunction | null> {
        if (this.jsonValidators[type]) {
            return this.jsonValidators[type];
        }

        let schema: Record<string, unknown>;
        try {
            this.adapter.log.debug(`retrieving json schema from ${this.JSON_CONFIG_SCHEMA_URL}`);
            const downloaded: unknown = await requestHttpsJson(this.JSON_CONFIG_SCHEMA_URL, {
                allowedHosts: ['raw.githubusercontent.com'],
                maxBytes: 1024 * 1024,
                budgetMs: 5000,
            });
            if (!downloaded || typeof downloaded !== 'object' || Array.isArray(downloaded)) {
                throw new Error('Invalid JSON configuration schema');
            }
            schema = downloaded as Record<string, unknown>;
        } catch (e) {
            this.adapter.log.debug(`Could not get jsonConfig schema: ${(e as Error).message}`);
            return null;
        }

        if (type === 'tab') {
            adaptSchemaForTab(schema);
        }

        try {
            const ajv = new Ajv({
                allErrors: false,
                strict: 'log',
            });

            this.jsonValidators[type] = ajv.compile(schema);
            return this.jsonValidators[type];
        } catch (e) {
            this.adapter.log.debug(`Could not compile jsonConfig schema: ${(e as Error).message}`);
            return null;
        }
    }

    /**
     * Read one of the given files from the `admin` folder of an adapter.
     * The files are read from the objects DB first, so that adapters on other hosts are covered too,
     * and only if they were never uploaded, from the local installation.
     *
     * @param adapterName name of the adapter
     * @param fileNames possible file names. The first existing file is returned
     */
    async readAdminFile(adapterName: string, fileNames: string[]): Promise<{ fileName: string; text: string } | null> {
        for (const fileName of fileNames) {
            try {
                // this.adapter.readFile is sanitized
                if (await this.adapter.fileExists(`${adapterName}.admin`, fileName)) {
                    const { file } = await this.adapter.readFileAsync(`${adapterName}.admin`, fileName);
                    if (file) {
                        return { fileName, text: file.toString() };
                    }
                }
            } catch {
                // try the next file or the local installation
            }
        }

        try {
            const adapterPath = dirname(require.resolve(`iobroker.${adapterName}/package.json`));
            for (const fileName of fileNames) {
                const filePath = join(adapterPath, 'admin', fileName);
                if (existsSync(filePath)) {
                    return { fileName, text: readFileSync(filePath, { encoding: 'utf-8' }) };
                }
            }
        } catch {
            // the adapter is not installed on this host
        }

        return null;
    }

    /**
     * Validate the JSON configuration or the JSON tab of an adapter against the current schema
     *
     * @param adapterName name of the adapter
     * @param type `config` for `admin/jsonConfig.json(5)`, `tab` for the JSON file of an admin tab
     */
    async validateJsonConfig(adapterName: string, type: 'config' | 'tab' = 'config'): Promise<void> {
        const res: ioBroker.AdapterObject | null | undefined =
            await this.adapter.getForeignObjectAsync<`system.adapter.${string}`>(`system.adapter.${adapterName}`);
        if (!res) {
            return;
        }

        let fileNames: string[];
        if (type === 'tab') {
            // Like the front-end (see `CustomTab`), a tab is a JSON config if its link points to a JSON file.
            // The name is free and relative to the `admin` folder. Every other link is a page or an external URL.
            const link = (res.common.adminTab?.link || '').split('?')[0];
            if (
                (!link.endsWith('.json') && !link.endsWith('.json5')) ||
                link.includes('..') ||
                link.includes('://') ||
                link.includes('%')
            ) {
                return;
            }
            fileNames = [link];
        } else {
            if (res.common.adminUI?.config !== 'json') {
                return;
            }
            fileNames = ['jsonConfig.json', 'jsonConfig.json5'];
        }

        const validate = await this.getJsonValidator(type);
        if (!validate) {
            return;
        }

        try {
            const jsonConf = await this.readAdminFile(adapterName, fileNames);
            if (!jsonConf) {
                this.adapter.log.debug(`Cannot find ${fileNames.join(' or ')} of ${adapterName}`);
                return;
            }

            if (!validate(JSON5(jsonConf.text))) {
                this.adapter.log.warn(
                    `${adapterName} has an invalid ${type === 'tab' ? jsonConf.fileName : 'jsonConfig'}: ${JSON.stringify(validate.errors)}`,
                );
            }
        } catch (e) {
            this.adapter.log.debug(`Error validating schema of ${adapterName}: ${(e as Error).message}`);
        }
    }

    /** Buffers sent via sendTo arrive serialized; reject malformed or excessive payloads. */
    static toBuffer(data: unknown): Buffer {
        const maxBytes = 32 * 1024 * 1024;
        if (Buffer.isBuffer(data)) {
            if (data.length > maxBytes) {
                throw new Error('Log exceeds the transfer limit');
            }
            return data;
        }
        if (typeof data === 'string') {
            if (Buffer.byteLength(data, 'utf8') > maxBytes) {
                throw new Error('Log exceeds the transfer limit');
            }
            return Buffer.from(data, 'utf8');
        }
        if (
            data &&
            typeof data === 'object' &&
            'type' in data &&
            data.type === 'Buffer' &&
            'data' in data &&
            Array.isArray(data.data) &&
            data.data.length <= maxBytes &&
            data.data.every(byte => Number.isInteger(byte) && byte >= 0 && byte <= 255)
        ) {
            return Buffer.from(data.data);
        }
        throw new Error('Invalid serialized log buffer');
    }

    private async sendRemoteLog(fileName: string, result: unknown, res: Response): Promise<void> {
        if (
            !result ||
            typeof result !== 'object' ||
            ('error' in result && result.error) ||
            !('data' in result) ||
            result.data === undefined ||
            result.data === null
        ) {
            res.status(404).send(this.get404Page('File %s not found', fileName));
            return;
        }
        const data = Web.toBuffer(result.data);
        if ('gz' in result && result.gz === true) {
            if (data.length > 1024 * 1024) {
                res.header('Content-Type', 'application/gzip');
                res.send(data);
            } else {
                await this.unzipFile(fileName, data, res);
            }
        } else if (data.length > 2 * 1024 * 1024) {
            res.header('Content-Type', 'text/plain');
            res.send(data.toString('utf8'));
        } else {
            res.header('Content-Type', 'text/html');
            res.send(this.decorateLogFile(fileName, data.toString('utf8')));
        }
    }

    async unzipFile(fileName: string, data: string | Buffer, res: Response): Promise<void> {
        // extract the file
        try {
            const text = await inflateLog(data);
            if (text.length > 2 * 1024 * 1024) {
                res.header('Content-Type', 'text/plain');
                res.send(text);
            } else {
                res.header('Content-Type', 'text/html');
                res.send(this.decorateLogFile(fileName, text));
            }
        } catch {
            res.header('Content-Type', 'application/gzip');
            res.send(data);
            this.adapter.log.warn('Compressed log preview unavailable; original gzip returned.');
        }
    }

    private normalizeEosUserId(value: unknown): string | null {
        if (!value) {
            return null;
        }
        let candidate: unknown = value;
        if (value && typeof value === 'object') {
            const identity = value as { id?: unknown; _id?: unknown; user?: unknown; name?: unknown };
            candidate = identity.id || identity._id || identity.user || identity.name;
        }
        if (typeof candidate !== 'string') {
            return null;
        }
        let user = candidate.trim();
        if (!user) {
            return null;
        }
        if (!user.startsWith('system.user.')) {
            user = `system.user.${user.replace(/^user\./, '')}`;
        }
        return /^system\.user\.[a-z0-9_.@-]{1,128}$/i.test(user) ? user : null;
    }

    private normalizeEosAdapterName(value: unknown): string | null {
        if (typeof value !== 'string') {
            return null;
        }
        let adapter = value.trim().toLowerCase();
        if (!adapter) {
            return null;
        }
        adapter = adapter
            .replace(/^system\.adapter\./, '')
            .replace(/^iobroker\./, '')
            .replace(/^@nexowatt\/iobroker\./, '')
            .replace(/^@nexowatt\//, '');
        adapter = adapter.replace(/\.\d+$/, '');
        return /^[a-z0-9_-]+$/.test(adapter) ? adapter : null;
    }

    private getEosSecurityAdminGroups(): string[] {
        return getEosRoleGroups(this.settings, 'service');
    }

    private getEosProtectedAdapterNames(): string[] {
        // v47: frontend delete protection is core-only. Ignore old eosProtectedAdapters
        // settings so normal installed adapters/instances remain deletable.
        return [...new Set<string>(CORE_PROTECTED_ADAPTER_NAMES)].sort();
    }

    private readAccessTokenFromRequest(req: Request): string | null {
        const cookieHeader = req.headers.cookie || '';
        const accessCookie = cookieHeader
            .split(';')
            .map(cookie => cookie.trim())
            .find(cookie => cookie.startsWith('access_token='));
        let token = accessCookie ? accessCookie.split('=').slice(1).join('=') : '';
        if (!token && req.headers.authorization?.startsWith('Bearer ')) {
            token = req.headers.authorization.substring('Bearer '.length);
        }
        if (!token) {
            return null;
        }
        try {
            token = decodeURIComponent(token);
        } catch {
            // keep raw token
        }
        token = token.trim();
        if (token.startsWith('Bearer ')) {
            token = token.substring('Bearer '.length).trim();
        }
        if (token.startsWith('s:')) {
            token = token.substring(2);
        }
        // Express signed cookies are encoded as s:<token>.<signature>. ioBroker tokens are not JWTs.
        if (token.includes('.') && !token.startsWith('eyJ')) {
            token = token.substring(0, token.indexOf('.'));
        }
        return token || null;
    }

    private readSession(id: string): Promise<InternalStorageToken | null | undefined> {
        return new Promise(resolve => this.adapter.getSession(id, token => resolve(token)));
    }

    private async readEosCurrentUser(req: Request): Promise<string | null> {
        if (this.settings.auth !== true) {
            return null;
        }
        const enabledUser = async (candidate: unknown): Promise<string | null> => {
            const userId = this.normalizeEosUserId(candidate);
            if (!userId) {
                return null;
            }
            const user = (await this.adapter
                .getForeignObjectAsync(userId)
                .catch(() => null)) as ioBroker.UserObject | null;
            return user?.type === 'user' && user.common?.enabled !== false ? userId : null;
        };
        // req.user may be retained by a long-lived SSE request. Always re-read the
        // actual access capability; a once authenticated request cannot outlive idle expiry.
        const token = this.readAccessTokenFromRequest(req);
        if (!token || token.length < 16 || token.length > 4096) {
            return null;
        }
        // Only the actual access-token namespace is accepted. Refresh sessions and shortened
        // candidate tokens must never authenticate a protected EOS endpoint.
        const id = token.startsWith('a:') ? token : `a:${token}`;
        const session = await this.readSession(id).catch(() => null);
        if (
            !session ||
            typeof session.aExp !== 'number' ||
            !Number.isFinite(session.aExp) ||
            session.aExp <= Date.now()
        ) {
            return null;
        }
        const user = await enabledUser(session.user);
        return this.adapter.eosSessionSecurity?.idleView(session).authenticated ? user : null;
    }

    private getEosInstallerGroups(): string[] {
        return getEosRoleGroups(this.settings, 'installer');
    }

    private getEosEndUserGroups(): string[] {
        return getEosRoleGroups(this.settings, 'enduser');
    }

    private getTranslatedName(value: ioBroker.StringOrTranslated | undefined): string {
        if (!value) {
            return '';
        }
        if (typeof value === 'string') {
            return value;
        }
        return String(value.de || value.en || Object.values(value)[0] || '');
    }

    private async readEosAccessGroups(): Promise<ioBroker.GroupObject[]> {
        const groups: ioBroker.GroupObject[] = [];
        try {
            const result = await this.adapter.getObjectViewAsync('system', 'group', {
                startkey: 'system.group.',
                endkey: 'system.group.香',
            });
            if (!Array.isArray(result?.rows) || result.rows.length > 1024) {
                throw new Error('invalidGroupView');
            }
            const groupIds = new Set<string>();
            for (const row of result.rows) {
                const group = row?.value;
                // The controller emits common.name as the view key. Only the object ID
                // is an identity; translated or user-editable display names grant no role.
                const groupId = group?._id;
                if (
                    !group ||
                    group.type !== 'group' ||
                    typeof groupId !== 'string' ||
                    !groupId.startsWith('system.group.') ||
                    groupId.length <= 'system.group.'.length ||
                    groupId.length > 1024 ||
                    groupIds.has(groupId) ||
                    (group.common?.members !== undefined && !Array.isArray(group.common.members))
                ) {
                    throw new Error('invalidGroupIdentity');
                }
                groupIds.add(groupId);
                groups.push(group);
            }
        } catch {
            // Never return a partial or guessed role after an unavailable/invalid view.
            this.adapter.log.debug('Cannot resolve EOS security groups: group view unavailable or invalid');
            throw new Error('EOS_SECURITY_GROUPS_UNAVAILABLE');
        }
        return groups;
    }

    private async getEosGroupDetailsForUser(userId: string): Promise<{ id: string; name: string; desc: string }[]> {
        return (await this.readEosAccessGroups())
            .filter(group => group.common?.members?.includes(userId as ioBroker.ObjectIDs.User))
            .map(group => ({
                id: group._id,
                name: this.getTranslatedName(group.common.name),
                desc: this.getTranslatedName(group.common.desc),
            }))
            .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    }

    private async getEosGroupsForUser(userId: string): Promise<string[]> {
        return (await this.getEosGroupDetailsForUser(userId)).map(group => group.id);
    }

    private async getEosAccessForUserId(userId: string | null): Promise<{
        userId: string | null;
        groupDetails: { id: string; name: string; desc: string }[];
        groups: string[];
        groupNames: string[];
        adminGroups: string[];
        role: EosAccessRole;
    }> {
        const groupDetails = userId ? await this.getEosGroupDetailsForUser(userId) : [];
        const groups = groupDetails.map(group => group.id);
        const groupNames = groupDetails.flatMap(group => [group.name, group.desc]).filter(Boolean);
        const adminGroups = this.getEosSecurityAdminGroups();
        const role = resolveSharedEosRole(this.settings, userId, groups);
        return { userId, groupDetails, groups, groupNames, adminGroups, role };
    }

    private async getEosRequestAccess(req: Request): Promise<{
        userId: string | null;
        groupDetails: { id: string; name: string; desc: string }[];
        groups: string[];
        groupNames: string[];
        adminGroups: string[];
        role: EosAccessRole;
    }> {
        return this.getEosAccessForUserId(await this.readEosCurrentUser(req));
    }

    private getEosRoleCapabilities(role: 'admin' | 'installer' | 'enduser'): Record<string, boolean> {
        const technical = role === 'admin' || role === 'installer';
        return {
            smartHome: true,
            commissioning: technical,
            troubleshooting: technical,
            adapterManagement: technical,
            instanceManagement: technical,
            objectDiagnostics: technical,
            logDiagnostics: technical,
            basicSystemSettings: technical,
            emsAppCenter: technical,
            simulation: role === 'admin',
            licenseAdministration: role === 'admin',
            fullSystemSettings: role === 'admin',
            expertMode: role === 'admin',
            userManagement: role === 'admin',
            accountPasswordReset: role === 'admin' || role === 'installer',
            nexowattBackup: true,
            internalBackupReserve: role === 'admin',
            securityAdministration: role === 'admin',
        };
    }

    private getEosFirstLoginPasswordMinLength(): number {
        const configured = Number(this.settings.eosFirstLoginPasswordMinLength);
        if (!Number.isInteger(configured) || configured < 8 || configured > 64) {
            return 10;
        }
        return configured;
    }

    private async getEosFirstLoginPasswordState(
        userId: string | null,
        role: 'admin' | 'installer' | 'enduser',
    ): Promise<{ required: boolean; initialized: boolean; minLength: number; version: number }> {
        const minLength = this.getEosFirstLoginPasswordMinLength();
        if (!this.settings.auth || !userId) {
            return { required: false, initialized: true, minLength, version: 1 };
        }

        try {
            const userObject = (await this.adapter.getForeignObjectAsync(userId)) as ioBroker.UserObject | null;
            const required =
                !userObject ||
                userObject.type !== 'user' ||
                userObject.common?.enabled !== true ||
                eosPasswordSetupRequired(userObject.native, role);
            return { required, initialized: !required, minLength, version: 1 };
        } catch {
            this.adapter.log.warn(`Cannot read EOS first-login state for ${userId}`);
            // Fail closed for every role: do not grant the full UI while the account
            // initialization state cannot be verified.
            return { required: true, initialized: false, minLength, version: 1 };
        }
    }

    private validateEosFirstLoginPassword(
        password: unknown,
        passwordRepeat: unknown,
        userId: string,
    ): { valid: true; password: string } | { valid: false; error: string } {
        const value = typeof password === 'string' ? password : '';
        const repeat = typeof passwordRepeat === 'string' ? passwordRepeat : '';
        const minLength = this.getEosFirstLoginPasswordMinLength();
        if (!value || !repeat) {
            return { valid: false, error: 'passwordRequired' };
        }
        if (value !== repeat) {
            return { valid: false, error: 'passwordMismatch' };
        }
        if (value.length < minLength || value.length > 128) {
            return { valid: false, error: 'passwordLength' };
        }
        if (!/[a-z]/.test(value) || !/[A-Z]/.test(value) || !/\d/.test(value) || !/[^A-Za-z0-9]/.test(value)) {
            return { valid: false, error: 'passwordComplexity' };
        }
        const normalized = value.toLowerCase().replace(/[^a-z0-9]/g, '');
        const userName = userId
            .replace(/^system\.user\./, '')
            .toLowerCase()
            .replace(/[^a-z0-9]/g, '');
        if (
            [
                'password',
                'passwort',
                'nexowatt',
                'installer',
                'installateur',
                'endkunde',
                'administrator',
                '12345678',
                '1234567890',
            ].includes(normalized) ||
            (userName.length >= 4 && normalized.includes(userName))
        ) {
            return { valid: false, error: 'passwordTooEasy' };
        }
        return { valid: true, password: value };
    }

    private async verifyEosPassword(userId: string, password: string): Promise<boolean> {
        if (typeof this.adapter.checkPasswordAsync !== 'function') {
            throw new Error('passwordVerificationUnavailable');
        }
        // A short name is resolved through the controller's editable display-name cache.
        // The authorized object ID must remain the target throughout the operation.
        const result = await this.adapter.checkPasswordAsync(userId, password, { user: EOS_PASSWORD_SERVICE_USER });
        return Array.isArray(result) ? result[0] === true : result === true;
    }

    private async setEosUserPassword(userId: string, password: string, disabledHash?: string): Promise<void> {
        if (
            !/^system\.user\.[a-z0-9_.@-]{1,128}$/i.test(userId) ||
            !this.adapter.eosSessionSecurity ||
            typeof this.adapter.checkPasswordAsync !== 'function'
        ) {
            throw new Error('passwordVerificationUnavailable');
        }
        const options = { user: EOS_PASSWORD_SERVICE_USER };
        if (typeof this.adapter.eosSessionSecurity.revokeAccount === 'function') {
            this.adapter.eosSessionSecurity.revokeAccount(userId);
        } else {
            this.adapter.eosSessionSecurity.revoke();
        }
        this.invalidateProxySessions();
        if (typeof this.adapter.setPasswordAsync === 'function') {
            await this.adapter.setPasswordAsync(userId, password, options);
        } else if (typeof this.adapter.setPassword === 'function') {
            await new Promise<void>((resolve, reject) => {
                void Promise.resolve(
                    this.adapter.setPassword(userId, password, options, error => (error ? reject(error) : resolve())),
                ).catch(reject);
            });
        } else {
            throw new Error('passwordApiUnavailable');
        }

        if (disabledHash !== undefined) {
            // The controller rejects checkPassword on disabled accounts. Require a changed hash
            // and the mandatory setup gate before the first activation. Never enable on a no-op.
            const written = await this.adapter.getForeignObjectAsync(userId);
            if (
                written?.type !== 'user' ||
                written._id !== userId ||
                written.common.enabled !== false ||
                typeof written.common.password !== 'string' ||
                !written.common.password.trim() ||
                written.common.password === disabledHash ||
                written.common.password === password ||
                written.native?.nexowattEosAccount?.forcePasswordChange !== true ||
                written.native?.nexowattEosAccount?.disabledForCredentialMigration !== true
            ) {
                throw new Error('passwordWriteFailed');
            }
            try {
                await this.adapter.extendForeignObjectAsync(userId, { common: { enabled: true } }, options);
                if (!(await this.verifyEosPassword(userId, password))) {
                    throw new Error('passwordVerificationFailed');
                }
            } catch (error) {
                await this.adapter.extendForeignObjectAsync(userId, { common: { enabled: false } }, options);
                throw error;
            }
        } else if (!(await this.verifyEosPassword(userId, password))) {
            throw new Error('passwordVerificationFailed');
        }
    }

    private async updateEosAccountMetadata(
        userId: string,
        updater: (native: Record<string, unknown>, account: Record<string, unknown>) => void,
    ): Promise<void> {
        const userObject = (await this.adapter.getForeignObjectAsync(userId)) as ioBroker.UserObject | null;
        if (!userObject) {
            throw new Error('userObjectUnavailableAfterPasswordChange');
        }
        const native = { ...((userObject.native || {}) as Record<string, unknown>) };
        const account = { ...((native.nexowattEosAccount || {}) as Record<string, unknown>) };
        native.nexowattEosAccount = account;
        updater(native, account);
        // Extend only the EOS metadata. Replacing the complete user object here could overwrite the
        // password hash which was just written by setPasswordAsync/changePassword.
        await this.adapter.extendForeignObjectAsync(userId, { native }, { user: EOS_PASSWORD_SERVICE_USER });
    }

    private async destroyEosRequestSessions(req: Request): Promise<void> {
        const token = this.readAccessTokenFromRequest(req);
        if (!token || typeof this.adapter.destroySession !== 'function') {
            return;
        }

        // Depending on the authentication path, the same session can be addressed by the raw
        // token or by the adapter-session prefix. Remove every supported representation so a
        // password change cannot leave the old authenticated browser session active.
        const sessionIds = new Set<string>([token, token.startsWith('a:') ? token : `a:${token}`]);
        await Promise.all(
            [...sessionIds].map(async id => {
                try {
                    await this.adapter.destroySession(id);
                } catch {
                    this.adapter.log.debug('Cannot destroy EOS first-login session');
                }
            }),
        );
    }

    private async saveEosFirstLoginPassword(req: Request, res: Response): Promise<void> {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        const access = await this.getEosRequestAccess(req);
        if (!access.userId) {
            res.status(403).json({ error: 'passwordSetupNotAllowed' });
            return;
        }
        if (!this.isEosSameOriginWrite(req) || req.headers['x-nexowatt-eos-first-login'] !== '1') {
            res.status(403).json({ error: 'invalidRequestOrigin' });
            return;
        }

        const operations = (this.credentialOperations ??= new EosCredentialOperations());
        if (!operations.acquire(access.userId, access.userId)) {
            res.status(429).json({ error: 'passwordOperationBusy' });
            return;
        }
        try {
            await this.completeEosPasswordSetup(req, res, { userId: access.userId, role: access.role });
        } finally {
            operations.release(access.userId);
        }
    }

    private async completeEosPasswordSetup(
        req: Request,
        res: Response,
        access: { userId: string; role: EosAccessRole },
    ): Promise<void> {
        const passwordState = await this.getEosFirstLoginPasswordState(access.userId, access.role);
        if (!passwordState.required) {
            res.status(200).json({ success: true, alreadyInitialized: true });
            return;
        }

        const body = (req.body || {}) as { password?: unknown; passwordRepeat?: unknown; currentPassword?: unknown };
        if (typeof body.currentPassword !== 'string' || !body.currentPassword || body.currentPassword.length > 128) {
            res.status(400).json({ error: 'currentPasswordRequired' });
            return;
        }
        if (typeof this.adapter.checkPasswordAsync !== 'function') {
            res.status(503).json({ error: 'passwordVerificationUnavailable' });
            return;
        }
        // A session issued before administrative reset cannot claim the new password without
        // proving possession of the current random temporary credential.
        if (!(await this.verifyEosPassword(access.userId, body.currentPassword))) {
            res.status(403).json({ error: 'currentPasswordInvalid' });
            return;
        }
        const validation = this.validateEosFirstLoginPassword(body.password, body.passwordRepeat, access.userId);
        if (!validation.valid) {
            res.status(400).json({
                error: validation.error,
                minLength: passwordState.minLength,
            });
            return;
        }

        if (body.currentPassword === validation.password) {
            res.status(400).json({ error: 'passwordUnchanged' });
            return;
        }
        const current = await this.getEosRequestAccess(req);
        if (current.userId !== access.userId || current.role !== access.role) {
            res.status(403).json({ error: 'passwordSetupNotAllowed' });
            return;
        }
        await this.setEosUserPassword(access.userId, validation.password);
        const now = new Date().toISOString();
        await this.updateEosAccountMetadata(access.userId, (native, account) => {
            account.passwordInitialized = true;
            account.passwordInitializedAt = Date.now();
            account.passwordInitializationVersion = 1;
            account.passwordInitializedBy = 'self';
            account.passwordSetupVersion = 1;
            account.passwordSetAt = now;
            account.firstLoginCompletedAt = now;
            account.forcePasswordChange = false;
            account.initialProvisioningPending = false;
            account.disabledForCredentialMigration = false;
            account.passwordlessFirstLoginAllowed = false;
            native.nexowattPasswordChangeRequired = false;
            native.eosPasswordChangeRequired = false;
            native.nexowattFirstLoginPending = false;
            native.eosFirstLoginRequired = false;
            native.nexowattInitialPasswordApplied = false;
            native.nexowattPasswordChangedAt = now;
        });
        await this.destroyEosRequestSessions(req);
        for (const cookie of ['access_token', 'refresh_token', 'connect.sid']) {
            res.clearCookie(cookie);
        }
        if ((await this.getEosFirstLoginPasswordState(access.userId, access.role)).required) {
            throw new Error('passwordSetupUnconfirmed');
        }

        this.adapter.log.info(`EOS first-login password initialized for ${access.userId}`);
        res.status(200).json({ success: true, role: access.role, logoutRequired: true, sessionInvalidated: true });
    }

    private denyEosAnonymousActivation(res: Response): void {
        // Old configuration flags and previously issued claims cannot reactivate this path.
        res.setHeader('Cache-Control', 'no-store');
        res.clearCookie('nexowatt_eos_first_login', { path: '/nexowatt/account' });
        res.status(410).json({ error: 'passwordlessActivationDisabled', eligible: false });
    }

    private getEosPasswordlessFirstLoginStatus(_req: Request, res: Response): Promise<void> {
        return Promise.resolve().then(() => this.denyEosAnonymousActivation(res));
    }

    private startEosPasswordlessFirstLogin(_req: Request, res: Response): Promise<void> {
        return Promise.resolve().then(() => this.denyEosAnonymousActivation(res));
    }

    private saveEosPasswordlessFirstLogin(_req: Request, res: Response): Promise<void> {
        return Promise.resolve().then(() => this.denyEosAnonymousActivation(res));
    }

    private async getEosManagedAccounts(actor: {
        userId: string;
        role: EosAccessRole;
    }): Promise<Record<string, unknown>[]> {
        const groups = await this.readEosAccessGroups();
        const managed = new Set([...this.getEosEndUserGroups(), ...this.getEosInstallerGroups()]);
        const ids = new Set<string>();
        for (const group of groups) {
            if (!managed.has(group._id)) {
                continue;
            }
            for (const member of group.common?.members ?? []) {
                if (typeof member !== 'string' || !/^system\.user\.[a-z0-9_.@-]{1,128}$/.test(member)) {
                    continue;
                }
                ids.add(member);
                if (ids.size > 512) {
                    throw new Error('accountListTooLarge');
                }
            }
        }
        const result: Record<string, unknown>[] = [];
        const accountText = (value: unknown): string | null =>
            typeof value === 'string' && value.length > 0 && value.length <= 160 ? value : null;
        for (const userId of [...ids].sort()) {
            const user = await this.adapter.getForeignObjectAsync(userId);
            if (user?.type !== 'user' || user._id !== userId) {
                continue;
            }
            const memberships = groups.filter(group => group.common?.members?.includes(user._id));
            const target = eosAccountTarget(this.settings, actor, user, memberships);
            if (!target) {
                continue;
            }
            const account = user.native?.nexowattEosAccount;
            const required = eosPasswordSetupRequired(user.native, target.role);
            result.push({
                id: userId,
                userName: userId.replace(/^system\.user\./, ''),
                displayName: this.getTranslatedName(user.common.name),
                ...target,
                enabled: user.common.enabled === true,
                firstLoginRequired: required,
                passwordInitialized: !required,
                passwordlessFirstLoginAllowed: false,
                passwordSetAt: accountText(account?.passwordSetAt) ?? accountText(account?.firstLoginCompletedAt),
                passwordResetAt: accountText(account?.passwordResetAt),
                passwordResetBy: accountText(account?.passwordResetBy),
            });
        }
        return result;
    }

    private async sendEosAccountManagement(req: Request, res: Response): Promise<void> {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        const access = await this.getEosRequestAccess(req);
        if (
            !access.userId ||
            (access.role !== 'admin' && access.role !== 'installer') ||
            (await this.getEosFirstLoginPasswordState(access.userId, access.role)).required
        ) {
            res.status(403).json({ error: 'permissionError' });
            return;
        }
        const accounts = await this.getEosManagedAccounts({ userId: access.userId, role: access.role });
        const current = await this.getEosRequestAccess(req);
        if (current.userId !== access.userId || current.role !== access.role) {
            res.status(403).json({ error: 'permissionError' });
            return;
        }
        res.status(200).json({
            role: access.role,
            canResetInstaller: access.role === 'admin',
            canResetEndUser: true,
            accounts,
        });
    }

    private async resetEosAccountPassword(req: Request, res: Response): Promise<void> {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        const access = await this.getEosRequestAccess(req);
        if (
            !access.userId ||
            (access.role !== 'admin' && access.role !== 'installer') ||
            (await this.getEosFirstLoginPasswordState(access.userId, access.role)).required
        ) {
            res.status(403).json({ error: 'permissionError' });
            return;
        }
        if (!this.isEosSameOriginWrite(req) || req.headers['x-nexowatt-eos-account-reset'] !== '1') {
            res.status(403).json({ error: 'invalidRequestOrigin' });
            return;
        }
        const body: unknown = req.body;
        if (
            !body ||
            typeof body !== 'object' ||
            Array.isArray(body) ||
            !('user' in body) ||
            Object.keys(body).length !== 1 ||
            typeof body.user !== 'string'
        ) {
            res.status(400).json({ error: 'invalidTarget' });
            return;
        }
        const targetUserId = this.normalizeEosUserId(body.user);
        if (
            !targetUserId ||
            body.user !== targetUserId ||
            targetUserId === 'system.user.admin' ||
            targetUserId === access.userId
        ) {
            res.status(400).json({ error: 'invalidTarget' });
            return;
        }
        const operations = (this.credentialOperations ??= new EosCredentialOperations());
        if (!operations.acquire(targetUserId, access.userId)) {
            res.status(429).json({ error: 'passwordOperationBusy' });
            return;
        }
        try {
            await this.issueEosStartPassword(req, res, { userId: access.userId, role: access.role }, targetUserId);
        } finally {
            operations.release(targetUserId);
        }
    }

    private async issueEosStartPassword(
        req: Request,
        res: Response,
        actor: { userId: string; role: EosAccessRole },
        targetUserId: string,
    ): Promise<void> {
        const readTarget = async (): Promise<(AccountTarget & { user: ioBroker.UserObject }) | null> => {
            const [user, groups] = await Promise.all([
                this.adapter.getForeignObjectAsync(targetUserId),
                this.readEosAccessGroups(),
            ]);
            if (user?.type !== 'user' || user._id !== targetUserId) {
                return null;
            }
            const memberships = groups.filter(group => group.common?.members?.includes(user._id));
            const target = eosAccountTarget(this.settings, actor, user, memberships);
            return target ? { ...target, user } : null;
        };
        const target = await readTarget();
        if (!target || !target.canReset) {
            res.status(target ? 409 : 403).json({ error: target ? 'accountDisabled' : 'permissionError' });
            return;
        }
        // Mark setup as mandatory BEFORE the credential can be used. Even a failed
        // controller write or a process interruption cannot grant access with a start password.
        const now = new Date().toISOString();
        await this.updateEosAccountMetadata(targetUserId, (native, account) => {
            account.passwordInitialized = false;
            account.passwordSetupVersion = 0;
            account.passwordInitializationVersion = 0;
            account.forcePasswordChange = true;
            account.passwordlessFirstLoginAllowed = false;
            account.passwordResetMode = 'unique-temporary-password';
            native.nexowattPasswordChangeRequired = true;
            native.eosPasswordChangeRequired = true;
            native.nexowattFirstLoginPending = true;
            native.eosFirstLoginRequired = true;
            native.nexowattInitialPasswordApplied = true;
            native.nexowattInitialPasswordVersion = 1;
            native.nexowattStableInitialCredentialVersion = 1;
        });
        const fresh = await readTarget();
        const current = await this.getEosRequestAccess(req);
        if (
            current.userId !== actor.userId ||
            current.role !== actor.role ||
            !fresh?.canReset ||
            fresh.role !== target.role ||
            fresh.migrationDisabled !== target.migrationDisabled ||
            fresh.user.native?.nexowattEosAccount?.forcePasswordChange !== true ||
            fresh.user.common.password !== target.user.common.password
        ) {
            res.status(409).json({ error: 'accountChanged' });
            return;
        }
        const temporaryPassword = `${randomBytes(24).toString('base64url')}!aA1`;
        const disabledHash = fresh.migrationDisabled ? (fresh.user.common.password ?? '') : undefined;
        await this.setEosUserPassword(targetUserId, temporaryPassword, disabledHash);
        await this.updateEosAccountMetadata(targetUserId, (_native, account) => {
            account.passwordResetAt = now;
            account.passwordResetBy = actor.userId;
            account.disabledForCredentialMigration = false;
            account.initialProvisioningPending = false;
            account.passwordSetAt = null;
            account.firstLoginCompletedAt = null;
        });
        const confirmed = await readTarget();
        const authorized = await this.getEosRequestAccess(req);
        if (
            !confirmed?.canReset ||
            confirmed.role !== target.role ||
            confirmed.user.common.enabled !== true ||
            confirmed.user.native?.nexowattEosAccount?.forcePasswordChange !== true ||
            authorized.userId !== actor.userId ||
            authorized.role !== actor.role
        ) {
            res.status(409).json({ error: 'accountChanged' });
            return;
        }
        this.adapter.log.info(`EOS start password issued for ${targetUserId} by ${actor.userId}`);
        res.status(200).json({
            success: true,
            user: targetUserId,
            role: target.role,
            firstLoginRequired: true,
            passwordlessFirstLoginAllowed: false,
            initialPasswordRequired: true,
            temporaryPassword,
        });
    }

    private async getEosHistoryInstances(): Promise<string[]> {
        try {
            const instances = await this.adapter.getObjectViewAsync('system', 'instance', {
                startkey: 'system.adapter.',
                endkey: 'system.adapter.香',
            });
            return (instances.rows || [])
                .map(row => row.value)
                .filter(instance => !!instance?.common?.getHistory)
                .map(instance => instance._id.replace(/^system\.adapter\./, ''))
                .sort();
        } catch (e) {
            this.adapter.log.debug(
                `Cannot read history instances for EOS basic settings: ${e instanceof Error ? e.message : 'unknown error'}`,
            );
            return [];
        }
    }

    private async sendEosBasicSettings(req: Request, res: Response): Promise<void> {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        const access = await this.getEosRequestAccess(req);
        if (access.role !== 'installer' && access.role !== 'admin') {
            res.status(403).json({ error: 'permissionError', role: access.role });
            return;
        }

        const systemConfig = (await this.adapter.getForeignObjectAsync(
            'system.config',
        )) as ioBroker.SystemConfigObject | null;
        const common = systemConfig?.common || ({} as ioBroker.SystemConfigCommon);
        const histories = await this.getEosHistoryInstances();
        res.status(200).json({
            role: access.role,
            editable: access.role === 'installer' || access.role === 'admin',
            settings: {
                siteName: common.siteName || '',
                language: common.language || 'de',
                tempUnit: common.tempUnit || '°C',
                currency: common.currency || '€',
                dateFormat: common.dateFormat || 'DD.MM.YYYY',
                isFloatComma: common.isFloatComma !== false,
                defaultHistory: common.defaultHistory || '',
                defaultLogLevel: common.defaultLogLevel || 'info',
                firstDayOfWeek: common.firstDayOfWeek || 'monday',
                country: common.country || '',
                city: common.city || '',
                latitude: Number(common.latitude || 0),
                longitude: Number(common.longitude || 0),
            },
            options: {
                languages: ['de', 'en', 'nl', 'fr', 'it', 'es', 'pl', 'pt', 'ru', 'uk', 'zh-cn'],
                tempUnits: ['°C', '°F'],
                dateFormats: ['DD.MM.YYYY', 'YYYY.MM.DD', 'MM/DD/YYYY'],
                firstDaysOfWeek: ['monday', 'sunday'],
                logLevels: ['debug', 'info', 'warn', 'error'],
                histories: ['', ...histories],
            },
            hiddenAdminAreas: [
                'repositories',
                'licenses',
                'certificates',
                'credentials',
                'letsEncrypt',
                'defaultAcl',
                'expertMode',
            ],
        });
    }

    private getNexoWattStableUpdateManager(): NexoWattStableUpdateManager {
        this.nexowattStableUpdateManager ||= new NexoWattStableUpdateManager(this.adapter);
        return this.nexowattStableUpdateManager;
    }

    private async sendNexoWattStableUpdateStatus(req: Request, res: Response): Promise<void> {
        const access = await this.getEosRequestAccess(req);
        if (access.role !== 'admin') {
            res.status(403).json({ error: 'permissionError' });
            return;
        }
        res.status(200).json(await this.getNexoWattStableUpdateManager().getStatus(false));
    }

    private async saveNexoWattStableUpdateSettings(req: Request, res: Response): Promise<void> {
        const access = await this.getEosRequestAccess(req);
        if (access.role !== 'admin') {
            res.status(403).json({ error: 'permissionError' });
            return;
        }
        if (req.headers['x-nexowatt-eos-auto-update'] !== '1' || !this.isEosSameOriginWrite(req)) {
            res.status(403).json({ error: 'invalidRequest' });
            return;
        }
        if (typeof req.body?.enabled !== 'boolean') {
            res.status(400).json({ error: 'invalidEnabledValue' });
            return;
        }
        res.status(200).json(await this.getNexoWattStableUpdateManager().setEnabled(req.body.enabled));
    }

    private isEosSameOriginWrite(req: Request): boolean {
        // Browser writes use the same canonical Host/Origin contract as login and sockets.
        if (this.unified.origin || req.headers.origin !== undefined) {
            return this.unified.originAllowed(req);
        }
        // Retain the explicit bearer-client contract; it never accepts ambient cookie authority.
        return isEosSameOriginRequest(req.headers, this.settings.secure === true ? 'https:' : 'http:');
    }

    private async saveEosBasicSettings(req: Request, res: Response): Promise<void> {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        const access = await this.getEosRequestAccess(req);
        if (access.role !== 'installer' && access.role !== 'admin') {
            res.status(403).json({ error: 'permissionError', role: access.role });
            return;
        }
        if (!this.isEosSameOriginWrite(req) || req.headers['x-nexowatt-eos-role-settings'] !== '1') {
            res.status(403).json({ error: 'invalidRequestOrigin' });
            return;
        }

        const input = ((req.body as { settings?: Record<string, unknown> } | undefined)?.settings ||
            req.body ||
            {}) as Record<string, unknown>;
        const systemConfig = (await this.adapter.getForeignObjectAsync(
            'system.config',
        )) as ioBroker.SystemConfigObject | null;
        if (!systemConfig?.common) {
            res.status(503).json({ error: 'systemConfigUnavailable' });
            return;
        }

        // Keep only fields explicitly changed by this request. A snapshot write
        // would roll back concurrent settings changed in another Admin session.
        const common: Record<string, unknown> = {};
        const previous = systemConfig.common as unknown as Record<string, unknown>;
        const setString = (key: string, maxLength: number, allowed?: string[]): void => {
            if (!(key in input)) {
                return;
            }
            const inputValue: unknown = input[key];
            if (typeof inputValue !== 'string' && typeof inputValue !== 'number' && typeof inputValue !== 'boolean') {
                return;
            }
            const value = String(inputValue).trim().slice(0, maxLength);
            if ((!allowed || allowed.includes(value)) && value !== previous[key]) {
                common[key] = value;
            }
        };
        const setCoordinate = (key: 'latitude' | 'longitude', min: number, max: number): void => {
            if (!(key in input)) {
                return;
            }
            const value = Number(input[key]);
            if (Number.isFinite(value) && value >= min && value <= max && value !== previous[key]) {
                common[key] = value;
            }
        };

        setString('siteName', 120);
        setString('language', 8, ['de', 'en', 'nl', 'fr', 'it', 'es', 'pl', 'pt', 'ru', 'uk', 'zh-cn']);
        setString('tempUnit', 3, ['°C', '°F']);
        setString('currency', 8);
        setString('dateFormat', 16, ['DD.MM.YYYY', 'YYYY.MM.DD', 'MM/DD/YYYY']);
        if ('isFloatComma' in input) {
            const value = input.isFloatComma === true || input.isFloatComma === 'true' || input.isFloatComma === 1;
            if (value !== previous.isFloatComma) {
                common.isFloatComma = value;
            }
        }
        const histories = await this.getEosHistoryInstances();
        setString('defaultHistory', 100, ['', ...histories]);
        setString('defaultLogLevel', 8, ['debug', 'info', 'warn', 'error']);
        setString('firstDayOfWeek', 8, ['monday', 'sunday']);
        setString('country', 3);
        setString('city', 120);
        setCoordinate('latitude', -90, 90);
        setCoordinate('longitude', -180, 180);

        // No expertMode, repositories, default ACLs, native data or other
        // security fields are part of this narrowly authorized settings patch.
        if (Object.keys(common).length) {
            await this.adapter.extendForeignObjectAsync('system.config', { common });
            this.adapter.log.info(`EOS installer basic settings updated by ${access.userId || 'unknown user'}`);
        }
        await this.sendEosBasicSettings(req, res);
    }

    private getEosReadonlySystemInfo(): Promise<{
        platform: string;
        ramMb: number;
        nodejs: string;
        npm: string;
        active: boolean;
    }> {
        return readSystemInfo();
    }

    private async sendEosReadonlySystemInfo(req: Request, res: Response): Promise<void> {
        const access = await this.getEosRequestAccess(req);
        const authenticated = !this.settings.auth || !!access.userId;
        if (!authenticated) {
            res.status(401).json({ error: 'authenticationRequired' });
            return;
        }
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.status(200).json(await this.getEosReadonlySystemInfo());
    }

    private async sendEosSecuritySession(req: Request, res: Response): Promise<void> {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        res.setHeader('Content-Type', 'application/json; charset=utf-8');

        const { userId, groups, groupNames, adminGroups, role } = await this.getEosRequestAccess(req);
        const passwordSetup = await this.getEosFirstLoginPasswordState(userId, role);
        const isAdministrator = role === 'admin' && groups.includes('system.group.administrator');
        const isEosAdminGroup = role === 'admin';
        const isInstaller = role === 'installer';
        const isEndUser = role === 'enduser';

        const authenticated = !this.settings.auth || !!userId;
        res.status(200).json({
            authenticated,
            user: userId,
            groups,
            groupNames,
            adminGroups,
            installerGroups: this.getEosInstallerGroups(),
            endUserGroups: this.getEosEndUserGroups(),
            role,
            isAdministrator,
            isEosAdminGroup,
            isInstaller,
            isEndUser,
            isAdmin: isEosAdminGroup,
            mustChangePassword: passwordSetup.required,
            passwordSetup: { ...passwordSetup, userName: userId?.replace(/^system\.user\./, '') || '' },
            capabilities: this.getEosRoleCapabilities(role),
            hideLegacyAdminForNonAdmins:
                this.settings.eosHideLegacyAdminForNonAdmins !== false &&
                this.settings.eosHideLegacyAdminFromNonAdmins !== false,
            hideLegacyAdminFromNonAdmins:
                this.settings.eosHideLegacyAdminForNonAdmins !== false &&
                this.settings.eosHideLegacyAdminFromNonAdmins !== false,
            hideLegacyBackupFromNonAdmins: this.settings.eosHideLegacyBackupFromNonAdmins !== false,
            restrictProtectedAdapterControls: this.settings.eosRestrictProtectedAdapterControls !== false,
            legacyAdminAdapter: 'admin',
            legacyAdminInstance: 'admin.0',
            legacyBackupAdapter: LEGACY_BACKUP_ADAPTER_NAME,
            customerBackupAdapters: [...CUSTOMER_BACKUP_ADAPTER_NAMES],
            protectedAdapters: this.getEosProtectedAdapterNames(),
        });
    }

    resetIndexHtml(): void {
        this.indexHTML = '';
    }

    private extractAccessToken(req: Request): string | null {
        const cookies = req.headers.cookie?.split(';').find(c => c.trim().startsWith('access_token='));
        let tokenCookie = cookies?.split('=')[1] || null;
        if (!tokenCookie && req.headers.authorization?.startsWith('Bearer ')) {
            tokenCookie = req.headers.authorization.split(' ')[1];
        }
        return tokenCookie || null;
    }

    private async getSessionUser(req: Request): Promise<string | null> {
        return this.readEosCurrentUser(req);
    }

    private async getGroupsForUser(userId: string | null): Promise<string[]> {
        if (!userId) {
            return [];
        }
        try {
            const groups = await this.adapter.getForeignObjectsAsync('system.group.*', 'group');
            return Object.values(groups || {})
                .filter(
                    group =>
                        Array.isArray(group?.common?.members) && group.common.members.some(member => member === userId),
                )
                .map(group => group._id)
                .filter(id => !!id);
        } catch (e) {
            this.adapter.log.debug(
                `Cannot read groups for NexoWatt security context: ${e instanceof Error ? e.message : 'unknown error'}`,
            );
            return [];
        }
    }

    private async getNexowattSecurityContext(req: Request): Promise<Record<string, unknown>> {
        const user = await this.getSessionUser(req);
        const groups = await this.getGroupsForUser(user);
        const adminOnlyGroups = this.getEosSecurityAdminGroups();
        const isAdminGroup = adminOnlyGroups.some(group => groups.includes(group));
        const hideLegacyAdmin = this.adapter.config.eosHideLegacyAdminForNonAdmins !== false && !isAdminGroup;
        return {
            user,
            groups,
            adminOnlyGroups,
            isAdminGroup,
            hideLegacyAdmin,
            hideLegacyBackup: this.adapter.config.eosHideLegacyBackupFromNonAdmins !== false && !isAdminGroup,
            legacyBackupAdapter: LEGACY_BACKUP_ADAPTER_NAME,
            customerBackupAdapters: [...CUSTOMER_BACKUP_ADAPTER_NAMES],
            protectedAdapters: this.getEosProtectedAdapterNames(),
        };
    }

    private eosAuthenticatedRouteGuard() {
        return (req: Request, res: Response, next: NextFunction): void => {
            void (async () => {
                const access = await this.getEosRequestAccess(req);
                if (!access.userId) {
                    res.status(401).json({ error: 'authenticationRequired' });
                    return;
                }
                if ((await this.getEosFirstLoginPasswordState(access.userId, access.role)).required) {
                    res.status(403).json({ error: 'passwordChangeRequired' });
                    return;
                }
                res.locals.eosAuthenticatedUser = access.userId;
                next();
            })().catch(() => res.status(503).json({ error: 'securityContextUnavailable' }));
        };
    }

    private eosTechnicalRouteGuard(adminOnly: boolean, write = false) {
        return (req: Request, res: Response, next: NextFunction): void => {
            void (async () => {
                const access = await this.getEosRequestAccess(req);
                if (!access.userId || (access.role !== 'admin' && (adminOnly || access.role !== 'installer'))) {
                    res.status(403).json({ error: 'permissionError' });
                    return;
                }
                if ((await this.getEosFirstLoginPasswordState(access.userId, access.role)).required) {
                    res.status(403).json({ error: 'passwordChangeRequired' });
                    return;
                }
                if (write && !this.isEosSameOriginWrite(req)) {
                    res.status(403).json({ error: 'invalidRequestOrigin' });
                    return;
                }
                next();
            })().catch(() => res.status(503).json({ error: 'securityContextUnavailable' }));
        };
    }

    private getSafeLoginOrigin(req: Request): string | null {
        return safeEosLoginPrefix(req.url);
    }

    /** Root UI and system console share one listener and one revocable identity. */
    private isUnifiedRequest(req: Request): boolean {
        if (this.systemRequests.has(req)) {
            return false;
        }
        const path = req.path || req.url.split('?')[0];
        return (
            !/^\/(?:nexowatt|oauth|oauth2_callbacks|eos|adapter|files|login|proxy)(?:\/|$)/.test(path) &&
            !['/auth', '/version', '/session', '/logout', '/favicon.ico', '/_socket/info.js'].includes(path)
        );
    }

    private logListenerReady(address: { host: string; port: number }): boolean {
        if (this.closed || this.startupFailed || this.server.server?.listening !== true) {
            return false;
        }
        const prefix = this.settings.secure ? 'EOS_HTTPS_READY: https' : 'EOS_HTTP_READY: http';
        this.adapter.log.info(
            `${prefix} server listening on ${address.host}:${address.port}; login and system console available`,
        );
        return true;
    }

    private async mountUnifiedRuntime(): Promise<void> {
        const app = this.server.app;
        if (!app) {
            throw new Error('EOS_HTTP_UNAVAILABLE');
        }
        const kiosk = new EosKiosk({
            namespace: this.adapter.namespace,
            secure: this.settings.secure === true,
            read: id => this.adapter.getForeignObjectAsync(id),
            write: (id, value) => this.adapter.setForeignObjectAsync(id, value as ioBroker.Object),
            ready: async userId => {
                const license = this.adapter.eosLicenseService?.statusView();
                if (!license?.valid || license.coreEnabled !== true) {
                    return false;
                }
                const user = await this.adapter.getForeignObjectAsync(userId);
                if (user?.type !== 'user' || user.common.enabled === false) {
                    return false;
                }
                return !(await this.getEosFirstLoginPasswordState(userId, 'admin')).required;
            },
            revoke: enabling => {
                if (enabling) {
                    this.adapter.eosSessionSecurity?.revoke();
                }
                this.adapter.eosHostedRuntime?.revokeSessions?.();
            },
        });
        await kiosk.initialize();
        this.unified.kiosk = kiosk;
        app.use((req: Request, res: Response, next: NextFunction): void => {
            if (this.unified.requestAllowed(req)) {
                kiosk.bootstrap(req, res);
            }
            next();
        });
        // The existing sign-in screen belongs to the recovery host. A paused or
        // unavailable UI/EMS child must not prevent a fresh administrator login.
        // Fixed public assets only; no directory mount or separate auth system.
        registerIosWebClip(app, {
            baseDir: this.baseDir,
            externalOrigin: this.unified.origin,
            allow: req => this.unified.requestAllowed(req),
            installationId: async () => {
                const id: unknown = (await this.adapter.getForeignObjectAsync('system.meta.uuid'))?.native?.uuid;
                return typeof id === 'string' && /^[a-zA-Z0-9-]{1,128}$/.test(id)
                    ? `${id}/${this.adapter.namespace}`
                    : '';
            },
        });
        const loginAssets: Record<string, string> = {
            '/login.html': 'login.html',
            '/static/login.html': 'login.html',
            '/static/login.css': 'login.css',
            '/static/runtime-base.js': 'runtime-base.js',
            '/static/pwa.js': 'pwa.js',
            '/static/login.js': 'login.js',
            '/static/nexowatt-eos-logo.png': 'nexowatt-eos-logo.png',
            '/manifest.webmanifest': 'manifest.webmanifest',
            ...Object.fromEntries(EOS_TOUCH_ICON_ROUTES.map(route => [route, 'assets/icons/nexowatt-180.png'])),
            '/sw.js': 'sw.js',
        };
        for (const name of [
            'nexowatt-32.png',
            'nexowatt-180.png',
            'nexowatt-192.png',
            'nexowatt-192-maskable.png',
            'nexowatt-256.png',
            'nexowatt-384.png',
            'nexowatt-512.png',
            'nexowatt-512-maskable.png',
            'nexowatt-1024.png',
        ]) {
            loginAssets[`/assets/icons/${name}`] = `assets/icons/${name}`;
        }
        for (const [route, filename] of Object.entries(loginAssets)) {
            app.get(route, (req: Request, res: Response): void => {
                // iOS may fetch conventional touch-icon paths outside the page
                // session. Keep these fixed public images in the parent host,
                // including while the UI child is paused. Conditional image
                // requests may reuse their bytes; HTML and scripts stay fresh.
                const publicImage = filename.endsWith('.png');
                res.setHeader('Cache-Control', publicImage ? 'public, max-age=0, must-revalidate' : 'no-store');
                res.setHeader('X-Content-Type-Options', 'nosniff');
                res.setHeader('X-Frame-Options', 'SAMEORIGIN');
                res.setHeader('Referrer-Policy', 'no-referrer');
                res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
                res.setHeader('Content-Security-Policy', "base-uri 'self'; object-src 'none'; frame-ancestors 'self'");
                if (!this.unified.requestAllowed(req)) {
                    res.setHeader('Cache-Control', 'no-store');
                    res.status(403).json({ error: 'AUTH_ORIGIN' });
                    return;
                }
                if (publicImage) {
                    res.type('image/png');
                }
                res.sendFile(join(this.baseDir, 'ui', 'www', filename), { cacheControl: false }, error => {
                    if (error && !res.headersSent) {
                        res.setHeader('Cache-Control', 'no-store');
                        res.status(404).json({ error: 'EOS_LOGIN_ASSET_UNAVAILABLE' });
                    }
                });
            });
        }
        const kioskAdmin = async (req: Request): Promise<boolean> => {
            if (!this.unified.requestAllowed(req)) {
                return false;
            }
            const access = await this.unified.status(req);
            return access.authenticated && !access.kiosk && access.role === 'admin' && !access.mustChangePassword;
        };
        app.get('/api/eos/kiosk', (req: Request, res: Response): void => {
            res.setHeader('Cache-Control', 'no-store');
            void kioskAdmin(req).then(
                allowed => {
                    if (!allowed) {
                        res.status(403).json({ error: 'KIOSK_ADMIN_REQUIRED' });
                    } else {
                        res.json(kiosk.view());
                    }
                },
                () => res.status(503).json({ error: 'KIOSK_UNAVAILABLE' }),
            );
        });
        app.put(
            '/api/eos/kiosk',
            bodyParser.json({ limit: '2kb', strict: true }),
            (req: Request, res: Response): void => {
                res.setHeader('Cache-Control', 'no-store');
                void (async (): Promise<void> => {
                    if (!(await kioskAdmin(req)) || !this.unified.csrfAllowed(req)) {
                        res.status(403).json({ error: 'KIOSK_ADMIN_REQUIRED' });
                        return;
                    }
                    const access = await this.unified.status(req);
                    const result = await kiosk.save(
                        req.body,
                        String(access.userId || ''),
                        async () => (await kioskAdmin(req)) && this.unified.csrfAllowed(req),
                    );
                    // The setting lives in the parent, so revoking UI requests does not
                    // interrupt this response; enabling also revokes the old admin login.
                    if (result.reauthenticate) {
                        res.clearCookie('access_token', { path: '/' });
                        res.clearCookie('refresh_token', { path: '/' });
                    }
                    res.json(result);
                })().catch(error => {
                    const code = error instanceof Error ? error.message : '';
                    res.status(
                        code === 'KIOSK_CONFLICT'
                            ? 409
                            : code === 'KIOSK_REQUEST'
                              ? 400
                              : code === 'KIOSK_AUTH'
                                ? 403
                                : 503,
                    ).json({ error: /^KIOSK_[A-Z_]+$/.test(code) ? code : 'KIOSK_UNAVAILABLE' });
                });
            },
        );
        // One small public script observes genuine interaction on every EOS page.
        // Authentication and expiry remain server-enforced when JavaScript is absent.
        app.get('/eos-session-idle.js', (_req: Request, res: Response): void => {
            res.setHeader('Cache-Control', 'no-store');
            res.setHeader('X-Content-Type-Options', 'nosniff');
            res.sendFile(join(this.baseDir, 'ui', 'www', 'eos-session-idle.js'));
        });
        app.get('/api/auth/idle', (req: Request, res: Response): void => {
            res.setHeader('Cache-Control', 'no-store');
            if (!this.unified.requestAllowed(req)) {
                res.status(403).json({ error: 'AUTH_ORIGIN' });
                return;
            }
            void this.unified.idle(req).then(
                value => res.json(value),
                () => res.status(503).json({ error: 'AUTH_UNAVAILABLE' }),
            );
        });
        app.post(
            ['/api/auth/activity', '/api/auth/expire'],
            bodyParser.json({ limit: '1kb', strict: true }),
            (req: Request, res: Response): void => {
                const task =
                    req.path === '/api/auth/activity' ? this.unified.activity(req, res) : this.unified.expire(req, res);
                void task.catch(() => res.status(503).json({ error: 'AUTH_UNAVAILABLE' }));
            },
        );
        const tlsManager = new EosTlsManager(
            join(getAbsoluteInstanceDataDir(this.adapter), 'tls'),
            this.settings.eosMdnsHostname || 'nexowatt',
        );
        this.tlsManager = tlsManager;
        try {
            await tlsManager.initialize();
        } catch {
            tlsManager.markUnavailable();
            this.adapter.log.warn(
                'EOS_TLS_STORAGE_UNAVAILABLE: Existing HTTPS configuration is retained; check private certificate storage.',
            );
        }
        registerEosTlsRoutes({
            app,
            manager: tlsManager,
            baseDir: this.baseDir,
            authorize: (req: Request) => this.unified.status(req),
            csrfAllowed: (req: Request) => this.unified.csrfAllowed(req),
            requestAllowed: (req: Request) => this.unified.requestAllowed(req),
        });
        app.use((req: Request, res: Response, next: NextFunction): void => {
            if (!this.systemRequests.has(req)) {
                next();
                return;
            }
            void this.unified.status(req).then(
                status => {
                    if (!status.authenticated) {
                        res.redirect('/login.html');
                        return;
                    }
                    if (!status.mustChangePassword && status.role !== 'admin' && status.role !== 'installer') {
                        res.status(403).json({ error: 'EOS_TECHNICAL_ROLE_REQUIRED' });
                        return;
                    }
                    // First-password screen uses the already authenticated restricted HTTP flow.
                    next();
                },
                () => res.status(503).json({ error: 'AUTH_UNAVAILABLE' }),
            );
        });
        app.get(
            ['/api/auth/status', '/api/strict-auth/status', '/api/installer/status'],
            (req: Request, res: Response) => {
                res.setHeader('Cache-Control', 'no-store');
                void this.unified.status(req).then(
                    value => res.json(value),
                    () => res.status(503).json({ error: 'AUTH_UNAVAILABLE' }),
                );
            },
        );
        app.get('/license.html', (_req: Request, res: Response) => res.redirect('/nexowatt/license'));
        try {
            this.eosSystemUpdates = new EosSystemUpdates({
                permitted: async () => {
                    if (!(await this.eosCustomerUpdates?.permitsSystemMaintenance())) {
                        return false;
                    }
                    const phase = this.adapter.eosMigration?.status().phase;
                    return (
                        !this.closed &&
                        !!this.moduleHost &&
                        !this.moduleHost.mutation &&
                        !this.moduleHost.configurationSavePromise &&
                        this.runtimeControl?.view('ems')?.busy !== true &&
                        (!phase || ['DISABLED', 'NOT_NEEDED', 'COMMITTED'].includes(phase))
                    );
                },
                log: event => {
                    if (['SUBMITTED', 'SUCCESS', 'INDEX_SUBMITTED', 'INDEX_SUCCESS'].includes(event)) {
                        this.adapter.log.info(`EOS_SYSTEM_UPDATE_${event}`);
                    } else {
                        this.adapter.log.warn(`EOS_SYSTEM_UPDATE_${event}`);
                    }
                },
            });
            this.eosCustomerUpdates = new EosCustomerUpdates({
                systemUpdateBusy: () => this.eosSystemUpdates?.busy === true,
                namespace: this.adapter.namespace,
                currentVersion: this.adapter.version ?? '',
                nodeVersion: process.versions.node,
                packageDir: resolve(this.baseDir),
                controllerDir: resolve(controllerDir),
                dataDir: resolve(getAbsoluteInstanceDataDir(this.adapter)),
                encryptSnapshot: value => this.adapter.encrypt(value),
                decryptSnapshot: value => this.adapter.decrypt(value),
                readConfigurationSnapshot: () =>
                    readEosUpdateConfiguration({
                        namespace: this.adapter.namespace,
                        getForeignObjectAsync: id => this.adapter.getForeignObjectAsync(id),
                        getForeignStateAsync: id => this.adapter.getForeignStateAsync(id),
                        getForeignStatesAsync: pattern => this.adapter.getForeignStatesAsync(pattern),
                        decrypt: value => this.adapter.decrypt(value),
                        isBusy: () => {
                            const phase = this.adapter.eosMigration?.status().phase;
                            return (
                                this.closed ||
                                !this.moduleHost ||
                                this.moduleHost.mutation ||
                                this.runtimeControl?.view('ems')?.busy === true ||
                                !!this.moduleHost.configurationSavePromise ||
                                (!!phase &&
                                    ![
                                        'DISABLED',
                                        'NOT_NEEDED',
                                        'COMMITTED',
                                        'LICENSE_REQUIRED',
                                        'BLOCKED',
                                        'ROLLBACK_REQUIRED',
                                    ].includes(phase))
                            );
                        },
                    }),
                readHostInstances: async () => {
                    const own = await this.adapter.getForeignObjectAsync(`system.adapter.${this.adapter.namespace}`);
                    if (own?.type !== 'instance' || typeof own.common.host !== 'string' || !own.common.host) {
                        throw new Error('UPDATE_HOST_INVALID');
                    }
                    const view = await this.adapter.getObjectViewAsync('system', 'instance', {
                        startkey: 'system.adapter.eos-admin.',
                        endkey: 'system.adapter.eos-admin.\u9999',
                    });
                    if (view.rows.length > 128) {
                        throw new Error('UPDATE_HOST_INVALID');
                    }
                    return view.rows
                        .filter(row => row.value?.common?.host === own.common.host)
                        .map(row => {
                            if (
                                !/^system\.adapter\.eos-admin\.\d{1,6}$/.test(row.id) ||
                                typeof row.value.common.enabled !== 'boolean'
                            ) {
                                throw new Error('UPDATE_HOST_INVALID');
                            }
                            return {
                                namespace: row.id.slice('system.adapter.'.length),
                                enabled: row.value.common.enabled,
                            };
                        });
                },
            });
        } catch {
            this.adapter.log.warn('EOS_UPDATE_INITIALIZATION_FAILED: Update service unavailable; EOS continues.');
        }
        const unavailableUpdate = (): Promise<never> => Promise.reject(new Error('UPDATE_UNAVAILABLE'));
        registerEosCustomerUpdateRoutes(app, {
            system: this.eosSystemUpdates,
            service: this.eosCustomerUpdates ?? {
                status: unavailableUpdate,
                check: unavailableUpdate,
                prepare: unavailableUpdate,
                start: unavailableUpdate,
            },
            requestAllowed: req => this.unified.requestAllowed(req),
            csrfAllowed: req => this.unified.csrfAllowed(req),
            access: req => this.unified.status(req),
        });
        app.get('/api/license/info', (req: Request, res: Response) => {
            void this.getEosRequestAccess(req).then(
                access => {
                    if (!access.userId) {
                        res.status(401).json({ error: 'authenticationRequired' });
                        return;
                    }
                    const status = this.adapter.eosLicenseService?.statusView();
                    res.setHeader('Cache-Control', 'no-store');
                    res.json({ ...status, uuid: access.role === 'admin' ? status?.uuid : undefined });
                },
                () => res.status(503).json({ error: 'LICENSE_UNAVAILABLE' }),
            );
        });
        app.post('/api/license/save', (_req: Request, res: Response): void => {
            res.status(409).json({ error: 'USE_CENTRAL_ACTIVATION', url: '/nexowatt/license' });
        });
        // Build the authenticated recovery shell even after a failed handover.
        // Operational starts are separately fenced after listener setup; runtime.start()
        // only mounts the shell and cannot arm hardware operation by itself.
        const moduleHost = new EosModuleHost(this.adapter, {
            baseDir: this.baseDir,
            dataDir: join(getAbsoluteInstanceDataDir(this.adapter), 'modules'),
            processEnabled: id => this.runtimeControl?.isEnabled(id) === true,
            standbyRequested: id => this.runtimeControl?.standbyRequested(id) === true,
            eosDataDir: getAbsoluteInstanceDataDir(this.adapter),
            installationDir: join(controllerDir, '..', '..'),
        });
        this.adapter.eosModuleHost = moduleHost;
        this.moduleHost = moduleHost;

        const runtime = createEosSplitRuntime(
            this.adapter,
            {
                deviceEmsPlan: async (input: {
                    config: unknown;
                    devices: DeviceEmsInventory[];
                    allowedApps?: string[];
                }) => {
                    const config = projectDeviceEmsConfig(input.config);
                    const targets = await resolveDeviceEmsTargets({
                        owner: this.adapter,
                        references: getDeviceEmsReferences(config),
                        devices: input.devices,
                        canRun: () =>
                            this.adapter.eosOwnership?.canWrite('devices') === true &&
                            this.adapter.eosOwnership.canWrite('ems'),
                    });
                    return planDeviceEms({
                        ...input,
                        namespace: moduleHost.namespace('devices'),
                        config,
                        ...targets,
                        limits: this.adapter.eosLicenseService?.statusView().limits || {},
                    });
                },
                deviceEmsConfigChanged: () => moduleHost.requestDeviceEms(),
                resolveDeviceProfileReferences: async (config: unknown) =>
                    resolveDeviceEmsTargets({
                        owner: this.adapter,
                        references: getDeviceEmsReferences(projectDeviceEmsConfig(config)),
                        devices: [],
                        canRun: () =>
                            !this.closed &&
                            this.adapter.eosOwnership?.canWrite('devices') === true &&
                            this.adapter.eosOwnership.canWrite('ems'),
                    }),
                resolveAccess: (req: Request) => this.unified.status(req),
                getLicense: () => this.adapter.eosLicenseService?.statusView(),
                // Read-only readiness evidence: a blocked handover is not an endlessly
                // starting UI. The hosted API validates and role-filters this snapshot.
                getRuntimeReadiness: () => {
                    const migration = this.adapter.eosMigration?.status();
                    return {
                        // Source existence for UI discovery is configuration,
                        // not the last published alive state of a deleted adapter.
                        hostedOcppNamespace: moduleHost.namespace('ocpp'),
                        migration: {
                            phase: migration?.phase || 'NOT_AVAILABLE',
                            code: migration?.code || '',
                            allowsStartup: this.adapter.eosMigration?.allowsStartup('ems') === true,
                        },
                        ownership: this.adapter.eosOwnership?.status('ems'),
                    };
                },
                originAllowed: (req: Request) => this.unified.requestAllowed(req),
                machineRequestAllowed: (req: Request) => this.unified.machineRequestAllowed(req),
                canWrite: () =>
                    this.runtimeControl?.isEnabled('ems') === true &&
                    this.adapter.eosOwnership?.canWrite('ems') === true,
                isListening: () => !this.closed && !this.startupFailed && this.server.server?.listening === true,
                hostedModuleFeedback: (message: { command: string; message?: unknown }) =>
                    moduleHost.receiveBridge(message),
            },
            { baseDir: this.baseDir },
        );
        this.adapter.eosHostedRuntime = runtime;
        moduleHost.bindDeviceEms(
            devices =>
                runtime.reconcileDeviceEms
                    ? runtime.reconcileDeviceEms(devices)
                    : Promise.reject(new Error('EOS_EMS_RUNTIME_PENDING')),
            change =>
                runtime.reserveDeviceProfileChange
                    ? runtime.reserveDeviceProfileChange(change)
                    : Promise.reject(
                          Object.assign(new Error('EOS_DEVICES_PROFILE_CHECK_UNAVAILABLE'), {
                              code: 'EOS_DEVICES_PROFILE_CHECK_UNAVAILABLE',
                          }),
                      ),
        );
        moduleHost.bindBridge(message =>
            runtime.onHostedEebusMessage
                ? runtime.onHostedEebusMessage(message)
                : Promise.reject(new Error('EOS_MODULE_BRIDGE_UNAVAILABLE')),
        );
        const runtimeControl = new EosRuntimeControl({ owner: this.adapter, host: moduleHost, runtime });
        this.runtimeControl = runtimeControl;
        this.adapter.eosRuntimeControl = runtimeControl;
        const beforeUpdate = await this.eosCustomerUpdates?.priorRuntimeIntent().catch(() => {
            this.adapter.log.warn('EOS_UPDATE_SNAPSHOT_UNAVAILABLE: Using the locally persisted process switches.');
            return null;
        });
        await runtimeControl.initialize(beforeUpdate);
        this.supervisorNotifications?.close();
        this.supervisorNotifications = startSupervisorNotifications(
            this.adapter,
            moduleHost,
            () => this.adapter.eosHostedRuntime?.status?.(),
            runtimeControl,
        );
        registerEosModuleRoutes({
            app,
            host: moduleHost,
            baseDir: this.baseDir,
            jsonParser: bodyParser.json({ limit: '512kb', strict: true }),
            authorize: (req: Request) => this.unified.status(req),
            csrfAllowed: (req: Request) => this.unified.csrfAllowed(req),
            requestAllowed: (req: Request) => this.unified.requestAllowed(req),
            runtimeControl,
            runtimeStatus: () => this.adapter.eosHostedRuntime?.status?.(),
        });
        if (runtimeControl.isEnabled('ui')) {
            void runtime.start().catch(() => {
                this.adapter.log.warn('EOS_UI_PROCESS_START_FAILED: Inspect the process status.');
            });
        } else {
            await runtime.pause();
        }
        if (runtimeControl.isEnabled('ems')) {
            void runtime.startEms().catch(() => {
                this.adapter.log.warn('EOS_EMS_PROCESS_START_FAILED: Inspect the process status.');
            });
        } else {
            await runtime.pauseEms();
        }
        app.use((req: Request, res: Response, next: NextFunction): void => {
            if (!this.isUnifiedRequest(req)) {
                next();
                return;
            }
            // The UI applies per-route permission/CSRF checks; this prerequisite cannot be bypassed by direct APIs.
            void this.unified.status(req).then(
                status => {
                    const path = req.path || req.url.split('?')[0];
                    // Settings require an account. A generic login recognizes the kiosk
                    // session and redirects the browser straight back to the locked page.
                    if (
                        status.kioskEnabled &&
                        !status.authenticated &&
                        req.method === 'GET' &&
                        ['/settings', '/settings/', '/settings.html', '/settings.html/'].includes(path) &&
                        req.accepts(['json', 'html']) === 'html' &&
                        this.unified.requestAllowed(req)
                    ) {
                        res.setHeader('Cache-Control', 'no-store');
                        res.redirect(303, '/login.html?admin=1&returnTo=%2Fsettings.html');
                        return;
                    }
                    if (status.kiosk === true) {
                        if (!kioskRouteAllowed(req) || !this.unified.requestAllowed(req)) {
                            res.status(403).json({ error: 'KIOSK_ROUTE_FORBIDDEN' });
                            return;
                        }
                        if (!['GET', 'HEAD'].includes(req.method)) {
                            if (!this.unified.csrfAllowed(req)) {
                                res.status(403).json({ error: 'AUTH_CSRF' });
                                return;
                            }
                            if (path === '/api/set') {
                                bodyParser.json({ limit: '4kb', strict: true })(req, res, error => {
                                    if (error || !kioskSetAllowed(req.body)) {
                                        res.status(error ? 400 : 403).json({ error: 'KIOSK_CONTROL_FORBIDDEN' });
                                        return;
                                    }
                                    // Child resolves the same parent request again after body parsing.
                                    runtime.handle(req, res, next);
                                });
                                return;
                            }
                        }
                    }
                    const bootstrapAsset =
                        [
                            '/login.html',
                            '/login.js',
                            '/login.css',
                            '/runtime-base.js',
                            '/nexowatt-eos-logo.png',
                            '/manifest.webmanifest',
                            ...EOS_TOUCH_ICON_ROUTES,
                            '/sw.js',
                        ].includes(path) ||
                        /^\/(?:fonts|icons|assets\/icons)\//.test(path) ||
                        /^\/static\/[^?]*\.(?:js|css|png|svg|ico|woff2?|ttf)$/.test(path);
                    if (status.authenticated && status.mustChangePassword && !bootstrapAsset) {
                        if (path.startsWith('/api/') || path === '/events') {
                            res.status(403).json({ error: 'PASSWORD_CHANGE_REQUIRED', url: status.nextUrl });
                        } else {
                            res.redirect(status.nextUrl);
                        }
                        return;
                    }
                    if (status.authenticated && status.activationRequired && !bootstrapAsset) {
                        if (status.role === 'admin' && !path.startsWith('/api/') && path !== '/events') {
                            res.redirect('/nexowatt/license');
                        } else {
                            res.status(402).json({ error: 'LICENSE_REQUIRED', url: '/nexowatt/license' });
                        }
                        return;
                    }
                    if (path === '/events') {
                        void this.unified.bindStream(req, res).then(
                            allowed => {
                                if (allowed) {
                                    runtime.handle(req, res, next);
                                } else {
                                    res.status(401).json({ error: 'AUTH_IDLE_EXPIRED' });
                                }
                            },
                            () => res.status(503).json({ error: 'AUTH_UNAVAILABLE' }),
                        );
                        return;
                    }
                    runtime.handle(req, res, next);
                },
                () => res.status(503).json({ error: 'AUTH_UNAVAILABLE' }),
            );
        });
    }

    /**
     * Initialize the server
     */
    async #init(): Promise<void> {
        // Configuration errors belong to the same controlled startup path as TLS and bind errors.
        this.unified = new UnifiedSessions(this.adapter, {
            externalOrigin: this.settings.eosExternalOrigin,
            secure: this.settings.secure === true,
            resolveAccess: (req: Request) => this.getEosRequestAccess(req),
            firstLogin: (user: string, role: EosAccessRole) => this.getEosFirstLoginPasswordState(user, role),
            getLicense: () => this.adapter.eosLicenseService?.statusView(),
        });
        if (!this.adapter.eosSessionSecurity || !this.adapter.eosLicenseService) {
            throw new Error(
                'EOS_AUTH_SERVICES_REQUIRED: Session and license security must be initialized before HTTP startup',
            );
        }
        const bind = safeWebBind(this.settings);
        if (bind !== this.settings.bind && !this.settings.secure) {
            this.adapter.log.warn(
                'Plain HTTP is restricted to loopback. Configure TLS before network access; use a local console or SSH tunnel for setup.',
            );
        }
        this.settings = { ...this.settings, bind, auth: true };
        const listenAddress = eosListenAddress(this.settings);
        if (this.settings.port) {
            const eosCookies = createEosCookieNamespace(this.adapter.namespace);
            this.server.app = express();
            this.server.app.use(eosCookies.middleware);
            if (!this.unified.origin) {
                this.server.app.use(loopbackHttpGuard(this.settings.secure));
            }
            this.server.app.use((req: Request, res: Response, next: NextFunction): void => {
                if (!transportAllowed(req, this.unified.origin, this.settings.secure === true)) {
                    res.status(403).json({ error: 'EOS_ORIGIN_HOST' });
                    return;
                }
                if (req.url === '/system') {
                    res.redirect(308, '/system/');
                    return;
                }
                next();
            });
            // Upstream also accepts query credentials. Reject them before any OAuth or body processing.
            this.server.app.use((req: Request, res: Response, next: NextFunction): void => {
                if (hasEosUrlCredentials(req.query)) {
                    res.setHeader('Cache-Control', 'no-store');
                    res.status(400).json({ error: 'credentialsInUrlForbidden' });
                    return;
                }
                next();
            });
            // Streaming proxy responses must not be buffered or recompressed by Admin.
            this.server.app.use(
                compression({
                    filter: (req, res) => !this.instanceProxy.matches(req.url) && compression.filter(req, res),
                }),
            );

            this.settings.ttl = Math.round(Number(this.settings.ttl)) || 3_600;
            this.settings.refreshTokenTtlDays = Math.max(
                1,
                Math.min(30, Math.round(Number(this.settings.refreshTokenTtlDays)) || 7),
            );
            this.settings.accessAllowedConfigs ||= [];
            this.settings.accessAllowedTabs ||= [];

            this.server.app.disable('x-powered-by');

            // Strip the configured sub-path, so that `ip:8081/admin/x`, `ip:8081/x` and a reverse proxy that
            // does not remove the prefix itself all end on the same routes.
            // Only a real prefix may be removed: `/adapter/admin/admin.svg` contains "/admin/" too.
            if (this.publicPath !== '/') {
                // '/admin/' => '/admin'
                const prefix = this.publicPath.substring(0, this.publicPath.length - 1);
                this.server.app.use((req: Request, _res: Response, next: NextFunction): void => {
                    if (req.url === prefix || req.url.startsWith(`${prefix}/`) || req.url.startsWith(`${prefix}?`)) {
                        this.systemRequests.add(req);
                    }
                    if (req.url === prefix) {
                        req.url = '/';
                    } else if (req.url.startsWith(`${prefix}/`)) {
                        req.url = req.url.substring(prefix.length);
                    } else if (req.url.startsWith(`${prefix}?`)) {
                        req.url = `/${req.url.substring(prefix.length)}`;
                    }
                    next();
                });
            }

            // In front of every route below: an Express middleware only ever sees a request that the
            // routes registered before it passed on, and the OAuth2 routes answer without calling
            // next(). Registered further down, this would leave `/oauth/token` - the one endpoint a
            // cross-origin client has to reach before it owns a token - without a single CORS header,
            // and the browser rejects the answer with `No Access-Control-Allow-Origin header is present`.
            //
            // `*` rather than the reflected origin, and no `Access-Control-Allow-Credentials`: these
            // endpoints authenticate through the request body and the `Authorization` header, never
            // through the `access_token` cookie. Reflecting the origin *and* allowing credentials is
            // what would hand every website a logged-in admin session.
            this.server.app.use((req: Request, res: Response, next: NextFunction): void => {
                if (!CORS_ENABLED_PATHS.includes(req.url.split('?')[0])) {
                    next();
                    return;
                }

                res.header('Access-Control-Allow-Origin', '*');
                res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
                res.header('Access-Control-Allow-Headers', 'Authorization, Content-Type');
                res.header('Access-Control-Max-Age', '86400');

                if (req.method === 'OPTIONS') {
                    // The routes below answer GET and POST only, so nobody would answer the preflight.
                    res.status(204).end();
                } else {
                    next();
                }
            });

            // enable use of i-frames together with HTTPS
            this.server.app.get('/*any', (_req: Request, res: Response, next: NextFunction): void => {
                res.header('X-Frame-Options', 'SAMEORIGIN');
                next(); // http://expressjs.com/guide.html#passing-route control
            });

            // ONLY for DEBUG
            /*server.app.use((req: Request, res: Response, next: NextFunction): void => {
                res.header('Access-Control-Allow-Origin', '*');
                res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
                next();
            });*/

            void this.getNexoWattStableUpdateManager()
                .start()
                .catch(error =>
                    this.adapter.log.warn(
                        `[NexoWatt stable updates] Startup reconciliation failed: ${error instanceof Error ? error.message : 'unknown error'}`,
                    ),
                );

            this.server.app.get('/version', (_req: Request, res: Response): void => {
                res.status(200).send(this.adapter.version);
            });

            // v36: Repair stale/broken URLs generated by older EOS hard-logout builds.
            this.server.app.use((req: Request, res: Response, next: NextFunction): void => {
                const requested = String(req.originalUrl || req.url || '');
                if (
                    /(?:%2f|%252f)(?:%23|%2523)|\/login\/|\/logout\/|hard=1/i.test(requested) &&
                    /index\.html|login|hard=1|origin=|%23|%2523/i.test(requested)
                ) {
                    res.redirect(this.loginPage);
                    return;
                }
                next();
            });

            // replace socket.io
            this.server.app.use((req: Request, res: Response, next: NextFunction): void => {
                const url = req.url.split('?')[0];
                // return favicon always
                if (url === '/auth') {
                    // User can ask server if authentication enabled
                    res.setHeader('Content-Type', 'application/json');
                    res.json({ auth: this.settings.auth });
                } else if (url === '/favicon.ico') {
                    res.set('Content-Type', 'image/x-icon');
                    if (this.systemConfig.native?.vendor.ico) {
                        // convert base64 to ico
                        const text = this.systemConfig.native.vendor.ico.split(',')[1];
                        res.send(Buffer.from(text, 'base64'));
                        return;
                    }

                    res.send(readFileSync(join(this.wwwDir, 'favicon.ico')));
                    return;
                } else if (socketIoFile !== false && url.includes('socket.io.js')) {
                    if (socketIoFile) {
                        res.contentType('text/javascript');
                        res.status(200).send(socketIoFile);
                        return;
                    }
                    socketIoFile = readFileSync(join(this.wwwDir, 'lib', 'js', 'socket.io.js'), {
                        encoding: 'utf-8',
                    });
                    if (socketIoFile) {
                        res.contentType('text/javascript');
                        res.status(200).send(socketIoFile);
                        return;
                    }
                    socketIoFile = false;
                    res.status(404).send(this.get404Page());
                    return;
                }
                next();
            });

            this.server.app.get(/.*\/_socket\/info\.js/, (_req: Request, res: Response): void => {
                res.set('Content-Type', 'application/javascript');
                res.status(200).send(this.getInfoJs());
            });

            if (this.settings.auth) {
                AdapterStore = commonTools.session(session, this.settings.ttl);
                this.store = new AdapterStore({ adapter: this.adapter });

                this.server.app.use(cookieParser());
                // License imports must pass authentication, Origin and rate limits
                // before their small dedicated JSON parser consumes any body.
                const genericUrlencoded = bodyParser.urlencoded({ extended: true });
                const genericJson = bodyParser.json();
                const isLicensePath = (req: Request): boolean => /^\/nexowatt\/license(?:\/|$)/i.test(req.path);
                this.server.app.use((req: Request, res: Response, next: NextFunction): void => {
                    if (
                        isLicensePath(req) ||
                        this.instanceProxy.matches(req.url) ||
                        (this.isUnifiedRequest(req) &&
                            !/^\/api\/(?:auth|strict-auth|installer)\/(?:login|logout)$/.test(req.path))
                    ) {
                        next();
                        return;
                    }
                    genericUrlencoded(req, res, next);
                });
                this.server.app.use((req: Request, res: Response, next: NextFunction): void => {
                    if (
                        isLicensePath(req) ||
                        this.instanceProxy.matches(req.url) ||
                        (this.isUnifiedRequest(req) &&
                            !/^\/api\/(?:auth|strict-auth|installer)\/(?:login|logout)$/.test(req.path))
                    ) {
                        next();
                        return;
                    }
                    genericJson(req, res, next);
                });
                this.server.app.use(this.instanceProxy.hideAuthorization);

                // Hardened local profile: do not allow SSO to perform remote account side effects.
                this.server.app.all(['/sso', '/sso-callback', '/sso-token'], (_req: Request, res: Response): void => {
                    res.status(403).json({ error: 'ssoUnavailableInLocalSecurityProfile' });
                });
                // Reuse the existing OAuth issuer; no browser-readable tokens or duplicate login database.
                this.server.app.post(
                    ['/api/auth/login', '/api/strict-auth/login', '/api/installer/login'],
                    (req: Request, res: Response, next: NextFunction) => this.unified.prepareLogin(req, res, next),
                );
                this.server.app.post(
                    ['/api/auth/logout', '/api/strict-auth/logout', '/api/installer/logout'],
                    (req: Request, res: Response) => {
                        void this.unified
                            .logout(req, res)
                            .catch(() => res.status(503).json({ error: 'AUTH_UNAVAILABLE' }));
                    },
                );
                // Bind upstream OAuth issuance and reads to the revocable EOS credential snapshot.
                this.oauth2Model = createOAuth2Server(this.adapter, {
                    app: this.server.app,
                    oidc: this.getOidcConfig(),
                    // Only a one-time code goes into the URL after a single sign-on, not the tokens
                    ssoHandoff: 'code',
                    authorizationCode: false,
                    dynamicClientRegistration: false,
                    secure: this.settings.secure || !!this.unified.origin,
                    accessLifetime: this.settings.ttl,
                    refreshLifetime: this.settings.refreshTokenTtlDays * 24 * 60 * 60,
                    noBasicAuth: this.settings.noBasicAuth,
                    loginPage: (req: Request): string => {
                        const isDev = req.url.includes('?dev');
                        const origin = this.getSafeLoginOrigin(req);

                        if (isDev) {
                            return 'http://127.0.0.1:3000/index.html?login';
                        }

                        return origin ? `${origin}/index.html?login` : this.loginPage;
                    },
                });
                this.adapter.eosSessionSecurity.bindOAuthModel(this.oauth2Model);
                await this.mountUnifiedRuntime();
                this.server.app.get('/session', (req: Request, res: Response): void => {
                    let accessToken = req.headers.cookie
                        ?.split(';')
                        .find(cookie => cookie.trim().startsWith('access_token='))
                        ?.split('=')[1];
                    if (!accessToken && req.headers.authorization?.startsWith('Bearer ')) {
                        accessToken = req.headers.authorization.slice('Bearer '.length);
                    }
                    if (accessToken) {
                        const tokenId = accessToken.startsWith('a:') ? accessToken : `a:${accessToken}`;
                        this.adapter.getSession(tokenId, token => {
                            res.json({
                                expireInSec:
                                    token?.user && typeof token.aExp === 'number' && token.aExp > Date.now()
                                        ? Math.round((token.aExp - Date.now()) / 1000)
                                        : 0,
                            });
                        });
                        return;
                    }
                    res.json({ error: 'Cannot find session' });
                });

                this.server.app.get(
                    /.*\/nexowatt\/security\/(?:context|session)$/,
                    (req: Request, res: Response): void => {
                        void this.sendEosSecuritySession(req, res).catch(e => {
                            this.adapter.log.warn(
                                `Cannot create NexoWatt security context: ${e instanceof Error ? e.message : 'unknown error'}`,
                            );
                            res.status(503).json({
                                error: 'EOS security context temporarily unavailable',
                                transient: true,
                                authenticated: false,
                                user: null,
                                groups: [],
                                groupNames: [],
                                adminGroups: ['system.group.administrator'],
                                installerGroups: this.getEosInstallerGroups(),
                                endUserGroups: this.getEosEndUserGroups(),
                                role: 'unknown',
                                isAdministrator: false,
                                isEosAdminGroup: false,
                                isInstaller: false,
                                isEndUser: false,
                                isAdmin: false,
                                mustChangePassword: false,
                                passwordSetup: {
                                    required: false,
                                    initialized: false,
                                    minLength: this.getEosFirstLoginPasswordMinLength(),
                                    version: 1,
                                    userName: '',
                                },
                                capabilities: {},
                                hideLegacyAdminForNonAdmins: true,
                                hideLegacyAdminFromNonAdmins: true,
                                restrictProtectedAdapterControls: true,
                                protectedAdapters: this.getEosProtectedAdapterNames(),
                            });
                        });
                    },
                );

                this.server.app.get('/logout', (req: Request, res: Response): void => {
                    const isDev = req.url.includes('?dev');
                    const origin = this.getSafeLoginOrigin(req);

                    // v36: normal logout; remove known auth cookies before redirecting.
                    for (const cookieName of [
                        'access_token',
                        'refresh_token',
                        'connect.sid',
                        'io',
                        'ioBroker.sid',
                        'eos-admin.sid',
                    ]) {
                        res.clearCookie(cookieName, { path: '/' });
                    }
                    const sessionReq = req as Request & {
                        session?: { destroy?: (callback?: (err?: Error) => void) => void };
                    };
                    sessionReq.session?.destroy?.(() => undefined);

                    if (isDev) {
                        res.redirect('http://127.0.0.1:3000/index.html?login');
                    } else {
                        res.redirect(origin ? `${origin}/index.html?login` : this.loginPage);
                    }
                });

                // Retired anonymous activation endpoints always return 410. Legacy flags/cookies
                // cannot grant an account; ordinary credential-based first login remains separate.
                this.server.app.post('/nexowatt/account/passwordless-status', (req: Request, res: Response): void => {
                    void this.getEosPasswordlessFirstLoginStatus(req, res).catch(e => {
                        this.adapter.log.debug(
                            `Cannot read EOS passwordless activation status: ${e instanceof Error ? e.message : 'unknown error'}`,
                        );
                        res.status(200).json({ success: true, eligible: false });
                    });
                });
                this.server.app.post('/nexowatt/account/passwordless-claim', (req: Request, res: Response): void => {
                    void this.startEosPasswordlessFirstLogin(req, res).catch(e => {
                        this.adapter.log.warn(
                            `Cannot start EOS passwordless activation: ${e instanceof Error ? e.message : 'unknown error'}`,
                        );
                        res.status(500).json({ error: 'claimUnavailable' });
                    });
                });
                this.server.app.post('/nexowatt/account/passwordless-password', (req: Request, res: Response): void => {
                    void this.saveEosPasswordlessFirstLogin(req, res).catch(e => {
                        this.adapter.log.warn(
                            `Cannot complete EOS passwordless activation: ${e instanceof Error ? e.message : 'unknown error'}`,
                        );
                        res.status(500).json({ error: 'passwordSetupFailed' });
                    });
                });

                // route middleware to make sure a user is logged in
                this.server.app.use((req: Request, res: Response, next: NextFunction): void => {
                    // return favicon always
                    if (req.url === '/favicon.ico') {
                        res.set('Content-Type', 'image/x-icon');
                        if (this.systemConfig.native?.vendor.ico) {
                            // convert base64 to ico
                            const text = this.systemConfig.native.vendor.ico.split(',')[1];
                            res.send(Buffer.from(text, 'base64'));
                            return;
                        }
                        res.send(readFileSync(join(this.wwwDir, 'favicon.ico')));
                        return;
                    }
                    if (/admin\.\d+\/login-bg\.png(\?.*)?$/.test(req.originalUrl)) {
                        // Read the names of files for gong
                        this.adapter.readFile(this.adapter.namespace, 'login-bg.png', null, (err, file): void => {
                            if (!err && file) {
                                res.set('Content-Type', 'image/png');
                                res.status(200).send(file);
                            } else {
                                res.status(404).send(this.get404Page());
                            }
                        });
                        return;
                    }
                    if ((req.isAuthenticated && !req.isAuthenticated()) || (!req.isAuthenticated && !req.user)) {
                        const pathName = req.url.split('?')[0];
                        if (
                            pathName.startsWith('/login/') ||
                            // OAuth callbacks arrive cross-site without Strict session cookies.
                            // The receiving adapter must validate the OAuth state it issued.
                            pathName.startsWith('/oauth2_callbacks/')
                        ) {
                            return next();
                        }
                        // protect all paths except
                        this.unprotectedFiles ||= readdirSync(this.wwwDir).map(file => {
                            const stat = lstatSync(join(this.wwwDir, file));
                            return { name: file, isDir: stat.isDirectory() };
                        });
                        if (
                            pathName &&
                            pathName !== '/' &&
                            !this.unprotectedFiles.find(file =>
                                file.isDir ? pathName.startsWith(`/${file.name}/`) : `/${file.name}` === pathName,
                            )
                        ) {
                            res.redirect(
                                `${this.loginPage}&href=${encodeURIComponent(this.publicPath + req.url.replace(/^\//, ''))}`,
                            );
                        } else {
                            next();
                            return;
                        }
                    } else {
                        next();
                        return;
                    }
                });
            } else {
                this.server.app.get('/logout', (_req: Request, res: Response): void => res.redirect(this.publicPath));
            }

            this.server.app.get(
                '/nexowatt/updates/status',
                this.eosTechnicalRouteGuard(true),
                (req: Request, res: Response): void => {
                    void this.sendNexoWattStableUpdateStatus(req, res).catch(() =>
                        res.status(500).json({ error: 'updateStatusFailed' }),
                    );
                },
            );
            this.server.app.post(
                '/nexowatt/updates/settings',
                this.eosTechnicalRouteGuard(true, true),
                (req: Request, res: Response): void => {
                    void this.saveNexoWattStableUpdateSettings(req, res).catch(() =>
                        res.status(500).json({ error: 'updateSettingsFailed' }),
                    );
                },
            );

            registerLicenseRoutes(this.server.app, {
                service: this.adapter.eosLicenseService,
                secure: this.settings.secure === true || !!this.unified.origin,
                publicOrigin: this.unified.origin,
                authorize: async (req: Request): Promise<boolean> => {
                    if (!this.settings.auth) {
                        return false;
                    }
                    const access = await this.getEosRequestAccess(req);
                    return (
                        !!access.userId &&
                        access.role === 'admin' &&
                        !(await this.getEosFirstLoginPasswordState(access.userId, access.role)).required
                    );
                },
                jsonParser: bodyParser.json({ limit: '20kb', strict: true }),
                trustJsonParser: bodyParser.json({ limit: '40kb', strict: true }),
                pagePath: join(__dirname, '../../public/nexowatt-license.html'),
                scriptPath: join(__dirname, '../../public/nexowatt-license.js'),
            });

            const sendSecuritySession = (req: Request, res: Response): void => {
                void this.sendEosSecuritySession(req, res).catch(e => {
                    this.adapter.log.warn(
                        `Cannot read EOS security session: ${e instanceof Error ? e.message : 'unknown error'}`,
                    );
                    res.status(503).json({
                        error: 'EOS security context temporarily unavailable',
                        transient: true,
                        authenticated: false,
                        user: null,
                        role: 'unknown',
                        mustChangePassword: false,
                    });
                });
            };
            this.server.app.get('/eos/security/status', sendSecuritySession);
            this.server.app.get('/nexowatt/security/session', sendSecuritySession);
            this.server.app.get('/nexowatt/security/context', sendSecuritySession);
            this.server.app.get('/nexowatt/readonly/system-info', (req: Request, res: Response): void => {
                void this.sendEosReadonlySystemInfo(req, res).catch(e => {
                    this.adapter.log.warn(
                        `Cannot read EOS readonly system info: ${e instanceof Error ? e.message : 'unknown error'}`,
                    );
                    res.status(500).json({ error: 'readonlySystemInfoFailed' });
                });
            });
            this.server.app.get('/nexowatt/role-settings/basic', (req: Request, res: Response): void => {
                void this.sendEosBasicSettings(req, res).catch(e => {
                    this.adapter.log.warn(
                        `Cannot read EOS basic settings: ${e instanceof Error ? e.message : 'unknown error'}`,
                    );
                    res.status(500).json({ error: 'basicSettingsReadFailed' });
                });
            });
            this.server.app.post(
                '/nexowatt/role-settings/basic',
                this.eosTechnicalRouteGuard(false, true),
                (req: Request, res: Response): void => {
                    void this.saveEosBasicSettings(req, res).catch(e => {
                        this.adapter.log.warn(
                            `Cannot save EOS basic settings: ${e instanceof Error ? e.message : 'unknown error'}`,
                        );
                        res.status(500).json({ error: 'basicSettingsSaveFailed' });
                    });
                },
            );
            this.server.app.post('/nexowatt/account/first-password', (req: Request, res: Response): void => {
                void this.saveEosFirstLoginPassword(req, res).catch(() => {
                    this.adapter.log.warn('Cannot initialize EOS first-login password');
                    res.status(500).json({ error: 'passwordSetupFailed' });
                });
            });
            this.server.app.get(
                '/nexowatt/account/manage',
                this.eosTechnicalRouteGuard(false),
                (req: Request, res: Response): void => {
                    void this.sendEosAccountManagement(req, res).catch(() => {
                        this.adapter.log.warn('Cannot read EOS account management');
                        res.status(500).json({ error: 'accountManagementFailed' });
                    });
                },
            );
            this.server.app.post(
                '/nexowatt/account/reset',
                this.eosTechnicalRouteGuard(false, true),
                (req: Request, res: Response): void => {
                    void this.resetEosAccountPassword(req, res).catch(() => {
                        this.adapter.log.warn('Cannot reset EOS account');
                        res.status(500).json({ error: 'accountResetFailed' });
                    });
                },
            );
            // Both the Admin session and first-password boundary apply before proxy forwarding.
            this.server.app.use((req: Request, res: Response, next: NextFunction): void => {
                if (this.instanceProxy.matches(req.url)) {
                    this.eosAuthenticatedRouteGuard()(req, res, next);
                } else {
                    next();
                }
            });
            this.server.app.use(this.instanceProxy.handleRequest);

            this.server.app.get('/iobroker_check.html', (_req: Request, res: Response): void => {
                res.status(200).send('ioBroker');
            });

            this.server.app.get(
                '/validate_config/*any',
                this.eosTechnicalRouteGuard(true),
                async (req: Request, res: Response): Promise<void> => {
                    const adapterName = req.url.split('?')[0].split('/').pop() || '';

                    await this.validateJsonConfig(adapterName.toLowerCase(), 'config');

                    res.status(200).send('validated');
                },
            );

            // Called by the admin UI as a JSON tab (`common.adminTab.link`) is opened
            this.server.app.get(
                '/validate_tab/*any',
                this.eosTechnicalRouteGuard(true),
                async (req: Request, res: Response): Promise<void> => {
                    const adapterName = req.url.split('?')[0].split('/').pop() || '';

                    await this.validateJsonConfig(adapterName.toLowerCase(), 'tab');

                    res.status(200).send('validated');
                },
            );

            // send log files
            this.server.app.get(
                '/log/*any',
                this.eosTechnicalRouteGuard(false),
                async (req: Request, res: Response): Promise<void> => {
                    let parts = decodeURIComponent(req.url).split('/');
                    if (parts.length === 5) {
                        // remove first "/"
                        parts.shift();
                        // remove "log"
                        parts.shift();
                        const [host, transport] = parts;
                        parts = parts.splice(2);
                        const fileName = parts.join('/');
                        if (fileName.includes('..')) {
                            res.status(404).send(
                                this.get404Page('File %s not found. Do not use relative paths!', fileName),
                            );
                            return;
                        }

                        this.adapter.sendToHost(
                            `system.host.${host}`,
                            'getLogFile',
                            { filename: fileName, transport },
                            result => {
                                void this.sendRemoteLog(fileName, result, res).catch(() => {
                                    if (!res.headersSent) {
                                        res.status(502).json({ error: 'invalidLogResponse' });
                                    } else {
                                        res.destroy();
                                    }
                                });
                            },
                        );
                    } else {
                        parts = parts.splice(2);
                        const transport = parts.shift();
                        let fileName = parts.join('/');
                        const config = this.adapter.systemConfig;

                        // detect file log
                        if (transport && config?.log?.transport) {
                            if (transport in config.log.transport && config.log.transport[transport].type === 'file') {
                                let logFolder;
                                if (config.log.transport[transport].filename) {
                                    parts = config.log.transport[transport].filename.replace(/\\/g, '/').split('/');
                                    parts.pop();
                                    logFolder = normalize(parts.join('/'));
                                } else {
                                    logFolder = join(process.cwd(), 'log');
                                }

                                if (logFolder[0] !== '/' && logFolder[0] !== '\\' && !logFolder.match(/^[a-zA-Z]:/)) {
                                    const _logFolder = normalize(
                                        join(`${this.baseDir}/../../`, logFolder).replace(/\\/g, '/'),
                                    ).replace(/\\/g, '/');
                                    if (!existsSync(_logFolder)) {
                                        logFolder = normalize(
                                            join(`${this.baseDir}/../`, logFolder).replace(/\\/g, '/'),
                                        ).replace(/\\/g, '/');
                                    } else {
                                        logFolder = _logFolder;
                                    }
                                }

                                fileName = normalize(join(logFolder, fileName).replace(/\\/g, '/')).replace(/\\/g, '/');

                                if (
                                    existsSync(fileName) &&
                                    (() => {
                                        const rel = relative(realpathSync(logFolder), realpathSync(fileName));
                                        return (
                                            !!rel &&
                                            rel !== '..' &&
                                            !rel.startsWith(`..${process.platform === 'win32' ? '\\' : '/'}`) &&
                                            !isAbsolute(rel)
                                        );
                                    })()
                                ) {
                                    const stat = lstatSync(fileName);
                                    // if a file is an archive
                                    if (fileName.toLowerCase().endsWith('.gz')) {
                                        // try to not process to big files
                                        if (stat.size > 1024 * 1024 /* || !existsSync('/dev/null')*/) {
                                            res.header('Content-Type', 'application/gzip');
                                            res.sendFile(fileName);
                                        } else {
                                            try {
                                                await this.unzipFile(fileName, readFileSync(fileName), res);
                                            } catch {
                                                res.header('Content-Type', 'application/gzip');
                                                res.sendFile(fileName);
                                                this.adapter.log.warn(
                                                    'Compressed log preview unavailable; original gzip returned.',
                                                );
                                            }
                                        }
                                    } else if (stat.size > 2 * 1024 * 1024) {
                                        res.header('Content-Type', 'text/plain');
                                        res.sendFile(fileName);
                                    } else {
                                        res.header('Content-Type', 'text/html');
                                        res.send(this.decorateLogFile(fileName));
                                    }

                                    return;
                                }
                            }
                        }

                        res.status(404).send(this.get404Page('File %s not found', fileName));
                    }
                },
            );

            if (this.settings.tmpPathAllow && this.settings.tmpPath) {
                this.server.app.use(
                    '/tmp/',
                    this.eosTechnicalRouteGuard(true),
                    express.static(this.settings.tmpPath, { maxAge: 0 }),
                );
                this.server.app.post(
                    '/upload',
                    this.eosTechnicalRouteGuard(true, true),
                    createUploadMiddleware(fileUpload, this.adapter.log),
                    (req: Request, res: Response): void => {
                        if (!req.files) {
                            res.status(400).send('No files were uploaded.');
                            return;
                        }

                        // The name of the input field (i.e. "sampleFile") is used to retrieve the uploaded file
                        let myFile: fileUpload.UploadedFile | undefined;
                        // take the first non-empty file
                        for (const file of Object.values(req.files)) {
                            if (file) {
                                myFile = file as fileUpload.UploadedFile;
                                break;
                            }
                        }

                        if (myFile) {
                            if (myFile.truncated || myFile.size > EOS_UPLOAD_MAX_BYTES) {
                                res.header('Content-Type', 'text/plain');
                                res.status(413).send('File is too big. (Max 200MB)');
                                return;
                            }
                            void storeRestoreUpload(
                                req,
                                myFile.tempFilePath,
                                join(this.settings.tmpPath, 'restore.iob'),
                            )
                                .then(() => {
                                    if (req.aborted || res.destroyed || res.writableEnded) {
                                        return;
                                    }
                                    res.header('Content-Type', 'text/plain');
                                    res.status(200).send('File uploaded!');
                                })
                                .catch(() => {
                                    if (!req.aborted && !res.destroyed && !res.writableEnded) {
                                        res.status(500).json({ error: 'uploadStoreFailed' });
                                    }
                                });
                        } else {
                            res.header('Content-Type', 'text/plain');
                            res.status(500).send('File not uploaded');
                        }
                    },
                );
            }

            // Endpoint to upload adapter .tgz files for installation
            this.server.app.post(
                '/upload-adapter',
                this.eosTechnicalRouteGuard(true, true),
                createUploadMiddleware(fileUpload, this.adapter.log),
                (req: Request, res: Response): void => {
                    if (!req.files) {
                        res.status(400).json({ error: 'No files were uploaded.' });
                        return;
                    }

                    let myFile: fileUpload.UploadedFile | undefined;
                    for (const file of Object.values(req.files)) {
                        if (file) {
                            myFile = file as fileUpload.UploadedFile;
                            break;
                        }
                    }

                    if (!myFile) {
                        res.status(400).json({ error: 'File not uploaded' });
                        return;
                    }

                    if (myFile.truncated || myFile.size > EOS_UPLOAD_MAX_BYTES) {
                        res.status(413).json({ error: 'File is too big. (Max 200MB)' });
                        return;
                    }

                    const originalName = myFile.name || 'adapter.tgz';
                    if (!originalName.toLowerCase().endsWith('.tgz')) {
                        res.status(400).json({ error: 'Only .tgz files are allowed' });
                        return;
                    }

                    // Sanitize filename to prevent path traversal
                    const sanitizedName = `eos-${randomBytes(16).toString('hex')}.tgz`;
                    const targetPath = join(getUploadDirectory(req), sanitizedName);

                    myFile.mv(targetPath, err => {
                        if (req.aborted || res.destroyed || res.writableEnded) {
                            return;
                        }
                        if (err) {
                            res.status(500).json({
                                error: 'uploadStoreFailed',
                            });
                        } else {
                            try {
                                chmodSync(targetPath, 0o600);
                            } catch {
                                res.status(500).json({ error: 'uploadPermissionsFailed' });
                                return;
                            }
                            retainUpload(req);
                            res.json({ filePath: targetPath, fileName: sanitizedName });
                        }
                    });
                },
            );

            if (!existsSync(this.wwwDir)) {
                this.server.app.use('/', (_req: Request, res: Response): void => {
                    res.header('Content-Type', 'text/plain');
                    res.status(404).send(
                        'This adapter cannot be installed directly from GitHub.<br>You must install it from npm.<br>Write for that <i>"npm install iobroker.eos-admin"</i> in according directory.',
                    );
                });
            } else {
                this.server.app.get('/empty.html', (_req: Request, res: Response): void => {
                    res.status(200).send('');
                });

                // Stability release: entrypoints and module-federation manifests must always
                // revalidate. Hashed leaf assets remain cacheable through express.static.
                this.server.app.use((req: Request, res: Response, next: NextFunction): void => {
                    const pathName = req.path || req.url.split('?')[0];
                    if (
                        pathName === '/' ||
                        pathName === '/index.html' ||
                        pathName === '/mf-manifest.json' ||
                        /^\/remoteEntry(?:-v\d+)?\.js$/.test(pathName) ||
                        /^\/assets\/hostInit-[^/]+\.js$/.test(pathName)
                    ) {
                        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
                        res.setHeader('Pragma', 'no-cache');
                        res.setHeader('Expires', '0');
                    }
                    next();
                });

                this.server.app.get('/index.html', async (_req: Request, res: Response): Promise<void> => {
                    this.indexHTML ||= await this.prepareIndex('/index.html');
                    res.header('Content-Type', 'text/html');
                    res.header('Cache-Control', 'no-cache');
                    res.status(200).send(this.indexHTML);
                });

                this.server.app.get('/', async (_req: Request, res: Response): Promise<void> => {
                    this.indexHTML ||= await this.prepareIndex('/index.html');
                    res.header('Content-Type', 'text/html');
                    res.header('Cache-Control', 'no-cache');
                    res.status(200).send(this.indexHTML);
                });

                this.server.app.use(
                    '/',
                    express.static(this.wwwDir, {
                        setHeaders: (res, filePath): void => {
                            res.setHeader('Cache-Control', getCacheControl(filePath));
                        },
                    }),
                );
            }

            // reverse proxy with url rewrite for couchdb attachments in <adapter-name>.admin
            this.server.app.use('/adapter/', this.eosAuthenticatedRouteGuard(), (req: Request, res: Response): void => {
                // Example: /example/?0&attr=1
                let url: string;
                try {
                    url = decodeURIComponent(req.url);
                } catch {
                    // ignore
                    url = req.url;
                }

                // sanitize url

                // add index.html
                url = url.replace(/\/($|\?|#)/, '/index.html$1');

                // Read config files for admin from /adapters/admin/admin/...
                if (url.startsWith(`/${this.adapter.name}/`)) {
                    url = url.replace(`/${this.adapter.name}/`, this.dirName);
                    // important: Linux does not normalize "\" but readFile accepts it as '/'
                    url = normalize(url.replace(/\?.*/, '').replace(/\\/g, '/')).replace(/\\/g, '/');

                    if (url.startsWith(this.dirName)) {
                        try {
                            if (existsSync(url)) {
                                res.contentType(getMimeType(url) || 'text/javascript');
                                createReadStream(url).pipe(res);
                            } else {
                                res.status(404).send(this.get404Page('File not found'));
                            }
                        } catch (e) {
                            res.status(404).send(this.get404Page('File not found: %s', JSON.stringify(e)));
                        }
                    } else {
                        res.status(404).send(this.get404Page('File %s not found', url));
                    }
                    return;
                }

                const parts = url.split('/');
                // Skip first /
                parts.shift();
                // Get ID
                const adapterName = parts.shift();
                const id = `${adapterName}.admin`;
                url = parts.join('/');
                const pos = url.indexOf('?');
                let _instance = 0;
                if (pos !== -1) {
                    _instance = parseInt(url.substring(pos + 1), 10) || 0;
                    url = url.substring(0, pos);
                }

                if (this.settings.accessLimit) {
                    if (url === 'index.html' || url === 'index_m.html') {
                        const anyConfig = this.settings.accessAllowedConfigs.includes(`${adapterName}.${_instance}`);
                        if (!anyConfig) {
                            res.contentType('text/html');
                            res.status(403).send('You are not allowed to access this page');
                            return;
                        }
                    }
                    if (url === 'tab.html' || url === 'tab_m.html') {
                        const anyTabs = this.settings.accessAllowedTabs.includes(`${adapterName}.${_instance}`);
                        if (!anyTabs) {
                            res.contentType('text/html');
                            res.status(403).send('You are not allowed to access this page');
                            return;
                        }
                    }
                }

                // this.adapter.readFile is sanitized
                this.adapter.readFile(
                    id,
                    url,
                    { user: res.locals.eosAuthenticatedUser },
                    (err, buffer, mimeType): void => {
                        if (!buffer || err) {
                            res.contentType('text/html');
                            res.status(404).send(this.get404Page('File %s not found', url));
                        } else {
                            if (mimeType) {
                                res.contentType(mimeType);
                            } else {
                                try {
                                    const _mimeType = getMimeType(url);
                                    res.contentType(_mimeType || 'text/javascript');
                                } catch {
                                    res.contentType('text/javascript');
                                }
                            }
                            res.set('Cache-Control', getCacheControl(url));
                            res.send(this.withInfoJs(url, buffer));
                        }
                    },
                );
            });

            // File reads have their own identity boundary; public asset suffixes never authorize DB files.
            this.server.app.use(
                '/files/',
                this.eosAuthenticatedRouteGuard(),
                async (req: Request, res: Response): Promise<void> => {
                    try {
                        const { namespace, filePath } = parseDbFileRequest(req.url);
                        if (!namespace) {
                            throw new Error('Invalid file namespace');
                        }
                        if (this.settings.accessLimit) {
                            const instance = Number((req.url.split('?')[1] || '').match(/^\d+/)?.[0] || 0);
                            const accessId = /\.\d+$/.test(namespace) ? namespace : `${namespace}.${instance}`;
                            const configDenied =
                                ['index.html', 'index_m.html'].includes(filePath) &&
                                !this.settings.accessAllowedConfigs.includes(accessId);
                            const tabDenied =
                                ['tab.html', 'tab_m.html'].includes(filePath) &&
                                !this.settings.accessAllowedTabs.includes(accessId);
                            if (configDenied || tabDenied) {
                                res.status(403).json({ error: 'permissionError' });
                                return;
                            }
                        }
                        await serveDbFile({
                            adapter: this.adapter,
                            req,
                            res,
                            namespace,
                            filePath,
                            user: res.locals.eosAuthenticatedUser,
                        });
                    } catch {
                        if (!res.headersSent) {
                            res.status(400).json({ error: 'invalidFileRequest' });
                        } else {
                            res.destroy();
                        }
                    }
                },
            );

            // handler for oauth2 redirects
            this.server.app.use(
                '/oauth2_callbacks/',
                this.eosTechnicalRouteGuard(false),
                (req: Request, res: Response): void => {
                    res.setHeader('Cache-Control', 'no-store');
                    res.setHeader('X-Content-Type-Options', 'nosniff');
                    res.setHeader('Referrer-Policy', 'no-referrer');
                    res.setHeader(
                        'Content-Security-Policy',
                        "default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
                    );
                    // extract instance from "http://localhost:8081/oauth2_callbacks/netatmo.0/?state=ABC&code=CDE"
                    const [_instance, params] = req.url.split('?');
                    const instance = _instance.replace(/^\//, '').replace(/\/$/, ''); // remove last and first "/" in "/netatmo.0/"
                    if (!/^[a-z0-9][a-z0-9_-]*\.\d+$/i.test(instance)) {
                        res.status(400).json({ error: 'invalidCallbackTarget' });
                        return;
                    }
                    const query: Record<string, string | boolean | number> = {};
                    (params || '').split('&').forEach(param => {
                        if (!param) {
                            return;
                        }
                        const [key, value] = param.split('=');
                        query[key] = value === undefined ? true : value;
                        if (Number.isFinite(query[key])) {
                            query[key] = parseFloat(query[key] as string);
                        } else if (query[key] === 'true') {
                            query[key] = true;
                        } else if (query[key] === 'false') {
                            query[key] = false;
                        }
                    });

                    query.timeout = Math.max(100, Math.min(5_000, Number(query.timeout) || 5_000));

                    let timeout: ioBroker.Timeout | undefined = this.adapter.setTimeout((): void => {
                        if (timeout) {
                            timeout = undefined;
                            let text = readFileSync(`${this.baseDir}/public/oauthError.html`).toString('utf8');
                            text = text.replace(
                                '%LANGUAGE%',
                                ['en', 'de', 'es', 'fr', 'it', 'pl', 'nl', 'pt', 'ru', 'zh-CN'].includes(
                                    this.systemLanguage,
                                )
                                    ? this.systemLanguage
                                    : 'en',
                            );
                            text = text.replace('%ERROR%', 'TIMEOUT');
                            res.setHeader('Content-Type', 'text/html');
                            res.status(408).send(text);
                        }
                    }, query.timeout || 5_000);

                    this.adapter.sendTo(instance, 'oauth2Callback', query, result => {
                        const _result = result as { error?: string; result?: string };
                        if (timeout) {
                            this.adapter.clearTimeout(timeout);
                            timeout = undefined;
                            if (_result?.error) {
                                let text = readFileSync(`${this.baseDir}/public/oauthError.html`).toString('utf8');
                                text = text.replace(
                                    '%LANGUAGE%',
                                    ['en', 'de', 'es', 'fr', 'it', 'pl', 'nl', 'pt', 'ru', 'zh-CN'].includes(
                                        this.systemLanguage,
                                    )
                                        ? this.systemLanguage
                                        : 'en',
                                );
                                text = text.replace('%ERROR%', () => escapeHtml(String(_result.error).slice(0, 4096)));
                                res.setHeader('Content-Type', 'text/html');
                                res.status(500).send(text);
                            } else {
                                let text = readFileSync(`${this.baseDir}/public/oauthSuccess.html`).toString('utf8');
                                text = text.replace(
                                    '%LANGUAGE%',
                                    ['en', 'de', 'es', 'fr', 'it', 'pl', 'nl', 'pt', 'ru', 'zh-CN'].includes(
                                        this.systemLanguage,
                                    )
                                        ? this.systemLanguage
                                        : 'en',
                                );
                                text = text.replace('%MESSAGE%', () =>
                                    escapeHtml(String(_result?.result || '').slice(0, 4096)),
                                );
                                res.setHeader('Content-Type', 'text/html');
                                res.status(200).send(text);
                            }
                        }
                    });
                },
            );

            if (this.closed) {
                return;
            }
            const initialized = await createEosServer(this.server.app, this.adapter, this.settings, this.tlsManager);
            if (this.closed) {
                initialized.close(() => undefined);
                return;
            }
            this.server.server = Object.assign(initialized, { __server: this.server });

            // Node's deadline protects incomplete headers/body in addition to the per-upload deadline.
            this.server.server.headersTimeout = 15000;
            this.server.server.requestTimeout = 60000;
            this.server.server.maxHeadersCount = 100;
            this.server.server.__server = this.server;
            this.server.server.prependListener('upgrade', (req, socket) => {
                const pathname = String(req.url || '').split('?')[0];
                const allowedPath = [
                    '/',
                    '/system/',
                    '/system/socket.io',
                    '/system/socket.io/',
                    '/socket.io',
                    '/socket.io/',
                ].includes(pathname);
                if (!allowedPath || !unifiedSameOrigin(req, this.unified.origin, this.settings.secure === true)) {
                    socket.destroy();
                }
            });
            this.instanceProxy.attach(this.server.server);
            // Remain outside the proxy's upgrade dispatcher: it consumes its
            // own upgrades before the server's ordinary event listeners run.
            this.detachCookieNamespace = eosCookies.attach(this.server.server);
        } else {
            throw new Error('EOS_LISTEN_PORT_INVALID: Configure one TCP port from 1 to 65535');
        }

        const systemConfig = await this.adapter.getForeignObjectAsync('system.config');
        this.systemConfig = systemConfig || {};
        this.systemConfig.native ||= {};
        this.systemConfig.native.vendor ||= {};
        this.systemConfig.native.vendor.admin ||= {};
        this.systemConfig.native.vendor.admin.login ||= {};

        const uuidObj = await this.adapter.getForeignObjectAsync('system.meta.uuid');
        if (uuidObj?.native) {
            uuid = uuidObj.native.uuid;
        }

        if (this.server.server && !this.closed) {
            // keep a local reference, so the callbacks below do not have to re-check `this.server.server`
            const server = this.server.server;
            if (!this.settings.disableMcp) {
                this.adapter.log.warn(
                    'External MCP is disabled by the EOS security profile until its authentication and authorization boundary is verified.',
                );
            }

            // 404 handler. Registered only here, after the MCP routes: Express tries the routes in the order
            // they were added, and a catch-all in front of them made `/mcp` unreachable.
            this.server.app?.use((req: Request, res: Response): void => {
                res.status(404).send(this.get404Page('File %s not found', req.url));
            });

            // No port probing: a proxy and the published address must keep targeting this exact listener.
            await listenEosServer(server, this.settings);
            if (this.closed) {
                server.close(() => undefined);
                return;
            }
            server.on('error', error => this.adapter.log.error(`EOS web listener error: ${error.message}`));
            // Install socket authentication only after successful bind. A failed callback closes the listener.
            await this.onReady(server, this.store, this.adapter);
            if (this.closed) {
                return;
            }
            await this.adapter.setState('info.connection', true, true);
            if (this.closed) {
                return;
            }
            if (!this.logListenerReady(listenAddress)) {
                return;
            }
            this.adapter.log.info(
                this.unified.origin
                    ? `EOS public address: ${this.unified.origin}`
                    : `EOS configured port: ${listenAddress.port}; use a reachable host address with ${this.settings.secure ? 'HTTPS' : 'local HTTP'}.`,
            );
            this.adapter.eosDiscovery = createEosDiscovery({
                adapter: this.adapter,
                enabled:
                    this.settings.secure === true &&
                    this.settings.auth === true &&
                    this.settings.eosMdnsEnabled !== false,
                hostname: this.settings.eosMdnsHostname || 'nexowatt',
                port: listenAddress.port,
                bind: listenAddress.host,
            });
            this.discovery = this.adapter.eosDiscovery;
            this.adapter.eosDiscovery.start();
            this.startEosOperationalServices();
        }
    }

    /** Called after authenticated listener readiness. Each physical owner keeps its own startup fence. */
    private startEosOperationalServices(): void {
        const migration = this.adapter.eosMigration;
        void this.adapter.eosModuleHost?.start().catch(() => {
            this.adapter.log.warn('EOS_MODULE_START_UNAVAILABLE: HTTPS remains available.');
        });
        // Arm the EMS even in standby. Its parent lease and the worker's fresh
        // license/ownership check protect the actual controller initialization.
        void this.adapter.eosHostedRuntime?.startOperational().catch(() => {
            if (!this.closed) {
                this.adapter.log.error(
                    'EOS_EMS_OPERATIONAL_START_FAILED: HTTPS remains available; inspect the runtime startup status.',
                );
            }
        });
        void migration?.verifyRuntime().catch(() => {
            this.adapter.log.warn(
                'EOS_MIGRATION_VERIFY_UNAVAILABLE: Inspect migration status; HTTPS remains available.',
            );
        });
    }
}
