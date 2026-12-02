// @ts-check
'use strict';

(() => {
    const MIRA_LOGIN = 'ovumMiraLoginV1';

    /** @param {unknown} id @returns {'hsm' | 'wpm' | undefined} */
    function miraModuleForTemplateId(id) {
        if (id === 'heat.ovum.mira.hsm') return 'hsm';
        if (id === 'heat.ovum.mira.wpm') return 'wpm';
        return undefined;
    }

    /** @param {unknown} value @returns {value is Record<string, unknown>} */
    function record(value) {
        return value !== null && typeof value === 'object' && !Array.isArray(value);
    }

    /** Additional compatible meter profiles may declare only read-only FC03 measurements.
     * The two login words are never exposed. The driver also enforces this on every request.
     * @param {unknown} dp */
    function validMeterPoint(dp) {
        if (!record(dp) || dp.rw !== 'ro' || !record(dp.source) || dp.source.kind !== 'modbus' || dp.source.write !== undefined) return false;
        const read = dp.source.read;
        if (!record(read) || read.fc !== 3 || typeof read.address !== 'number' || typeof read.length !== 'number') return false;
        const { address, length } = read;
        return Number.isInteger(address) && address >= 0 && Number.isInteger(length) && length >= 1 && length <= 125 &&
            address + length <= 65536 && (address >= 103 || address + length <= 101);
    }

    /**
     * Select only implemented authentication methods of bundled device profiles.
     * The method owns its wire protocol. Device configuration supplies the credential.
     * @param {import('../contracts').DeviceTemplate} template
     * @returns {typeof MIRA_LOGIN | undefined}
     */
    function modbusAuthentication(template) {
        const hints = template.driverHints;
        const method = hints?.modbus?.authentication;
        const builtIn = miraModuleForTemplateId(template.id);
        if (method === undefined && builtIn === undefined && hints?.ovumMira === undefined) return undefined;
        const declared = hints?.ovumMira?.module;
        if (method === MIRA_LOGIN && Array.isArray(template.protocols) && template.protocols.length > 0 &&
            template.protocols.every(p => p === 'modbusTcp' || p === 'modbusRtu')) {
            if (builtIn && declared === builtIn) return MIRA_LOGIN;
            if (!builtIn && declared === 'wpm' && template.category === 'HEAT' && Array.isArray(template.datapoints) &&
                template.datapoints.length > 0 && template.datapoints.every(validMeterPoint)) return MIRA_LOGIN;
        }
        throw Object.assign(new Error('EOS_DEVICES_TEMPLATE_AUTHENTICATION'), { code: 'EOS_DEVICES_TEMPLATE_AUTHENTICATION' });
    }

    const api = Object.freeze({ MIRA_LOGIN, miraModuleForTemplateId, modbusAuthentication });
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else Object.defineProperty(globalThis, 'EosModbusAuthentication', { value: api });
})();
